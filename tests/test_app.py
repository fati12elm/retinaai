import hashlib
import io
import json

import numpy as np
import pytest
import torch
from PIL import Image
from streamlit.testing.v1 import AppTest

from src.data import DIR, ROOT, SAMPLES, TASKS, report, metrics
from src.engine import HASHES, cam, model, decode, make_master, predict, prepare, explain


@pytest.mark.parametrize("n", range(5, 10))
def test_manifest(n):
    data = json.loads((DIR[n] / "artifact_manifest.json").read_text())
    for f in data if isinstance(data, list) else data["files"]:
        with (DIR[n] / f.get("path", f.get("file"))).open("rb") as stream:
            assert hashlib.file_digest(stream, "sha256").hexdigest() == f["sha256"]


@pytest.mark.parametrize("task", TASKS)
def test_model(task):
    net = model(task)
    assert net.fc.out_features == (2 if task == "binary" else 5)
    assert net is model(task) and not net.training
    assert all(not p.requires_grad and p.device.type == "cpu" and p.dtype == torch.float32 for p in net.parameters())
    with (DIR[7] / f"models/resnet50_{task}_best.pt").open("rb") as stream:
        assert hashlib.file_digest(stream, "sha256").hexdigest() == HASHES[task]
    csv = report(7, task + "_test_metrics")
    for row in csv.itertuples():
        assert metrics(task)[row.metric] == pytest.approx(row.value)


def test_input():
    im = Image.new("RGB", (200, 100), "red")
    assert make_master(im).size == (512, 512)
    preview, x = prepare(im)
    assert x.shape == (3, 224, 224) and not preview[0].any()
    np.testing.assert_allclose(x[:, 112, 112], (np.array([1, 0, 0]) - [.485,.456,.406]) / [.229,.224,.225], rtol=1e-6)


@pytest.mark.parametrize("data", [b"", b"texte", SAMPLES[0].read_bytes()[:500], bytes(15*1024**2+1)])
def test_bad_file(data):
    with pytest.raises(ValueError):
        decode(data)


@pytest.mark.parametrize("fmt,size", [("GIF", 80), ("JPEG", 10), ("PNG", 8200)])
def test_limits(fmt, size):
    buf = io.BytesIO()
    im = Image.new("RGB", (size, 100))
    im.putpixel((1, 1), (255, 255, 255))
    im.save(buf, fmt)
    with pytest.raises(ValueError):
        decode(buf.getvalue())


@pytest.mark.parametrize("sample", SAMPLES, ids=lambda p: p.stem)
def test_archived(sample):
    _, x = prepare(decode(sample.read_bytes()), True)
    scores, y, seconds = predict(x)
    assert seconds > 0
    for i, task in enumerate(TASKS):
        row = report(8, f"common_{task}_gradcam_results").set_index("id_code").loc[sample.name[:12]]
        assert scores[i].sum() == pytest.approx(1) and min(scores[i]) >= 0
        assert y[i] == row.fp32_prediction
        assert scores[i][y[i]] == pytest.approx(row.fp32_target_probability, abs=1e-5)
        result = explain(task, x, y[i])
        assert not result["is_degenerate"] and np.ptp(result["heatmap"]) > 0
        assert result["heatmap"].shape == (224, 224)
        assert not model(task).layer4[-1]._forward_hooks


def test_degenerate():
    net = torch.nn.Sequential(torch.nn.Conv2d(3, 2, 1), torch.nn.AdaptiveAvgPool2d(1), torch.nn.Flatten())
    r = cam.GradCAM(net, net[0])(torch.zeros(3, 224, 224))
    assert r["is_degenerate"] and not r["heatmap"].any()
    with pytest.raises(ValueError):
        cam.make_gradcam_overlay(np.zeros((2,2,3)), np.array([[np.nan]]))


def check(at):
    assert not at.exception and not at.error, (at.exception, at.error)


def test_pages():
    at = AppTest.from_file(str(ROOT / "app.py"), default_timeout=30).run()
    check(at)
    assert at.metric[4].value == "96,77 %"
    for i in range(1, 7):
        at.button(key=f"nav{i}").click().run()
        check(at)
        assert at.title
        if i == 1:
            for label in ("Utiliser cet exemple", "Lancer l’analyse"):
                next(b for b in at.button if b.label == label).click().run()
                check(at)
            assert len(at.get("plotly_chart")) == 2
        if i == 2:
            at.slider[0].set_value(65).run()
            check(at)
            assert len(at.session_state["maps"]) == 2
        if i == 4:
            assert at.metric[0].value == "96,77 %" and len(at.dataframe) == 4
        if i == 5:
            at.multiselect[0].set_value(["Référence", "Flou σ=3"]).run()
            check(at)
            assert len(at.dataframe[0].value) == 4
        for box in list(at.selectbox):
            if box.key and box.key.startswith("fig"):
                at.selectbox(key=box.key).select(box.options[-1]).run()
                check(at)
    at.button(key="nav1").click().run()
    next(b for b in at.button if b.label == "Réinitialiser").click().run()
    assert "case" not in at.session_state and "maps" not in at.session_state


@pytest.mark.parametrize("fmt", ["PNG", "JPEG", "invalide"])
def test_upload(fmt):
    at = AppTest.from_file(str(ROOT / "app.py"), default_timeout=30).run()
    at.button(key="nav1").click().run()
    buf = io.BytesIO()
    if fmt != "invalide":
        decode(SAMPLES[0].read_bytes()).save(buf, fmt)
    ext = "jpg" if fmt == "JPEG" else "png"
    at.file_uploader[0].upload("test." + ext, buf.getvalue() or b"corrompu", "image/" + ext).run()
    if fmt == "invalide":
        assert at.error and "case" not in at.session_state
        return
    check(at)
    next(b for b in at.button if b.label == "Lancer l’analyse").click().run()
    check(at)
    assert len(at.metric) == 2


def test_figures():
    at = AppTest.from_file(str(ROOT / "app.py"), default_timeout=30).run()
    count = 0
    for i in range(2, 6):
        at.button(key=f"nav{i}").click().run()
        for box in list(at.selectbox):
            if box.key and box.key.startswith("fig"):
                for option in box.options:
                    at.selectbox(key=box.key).select(option).run()
                    check(at)
                    count += 1
    assert count == 37


def test_master_guard(tmp_path):
    from src.verify_masters import verify
    (tmp_path / "manifest.csv").write_text("id_code,group_id,path,sha256\n")
    with pytest.raises(ValueError, match="527"):
        verify(tmp_path)


def test_source_consistency():
    df = report(9, "robustness_metrics")
    assert len(df) == 22 and df.images.sum() == 11594
    assert len(report(9, "paired_bootstrap_confidence_intervals")) == 90
    for task in TASKS:
        clean = df[(df.task == task) & (df.scenario == "clean")].iloc[0]
        assert clean.accuracy == pytest.approx(metrics(task)["accuracy"])
        matrix = report(7, task + "_test_confusion_matrix").iloc[:, 1:].to_numpy()
        assert matrix.sum() == 527 and matrix.trace()/527 == pytest.approx(clean.accuracy)
    atlas = report(8, "all_test_gradcam_results")
    assert len(atlas) == 70 and atlas.id_code.nunique() == 57
    for name in ("image_path", "colored_heatmap_path", "overlay_path"):
        assert all((DIR[8] / path).is_file() for path in atlas[name])


def test_disagreement(monkeypatch):
    import src.analysis as analysis
    monkeypatch.setattr(analysis, "predict", lambda x: (
        [np.array([.6, .4]), np.array([0., 1., 0., 0., 0.])], [0, 1], .01))
    at = AppTest.from_file(str(ROOT / "app.py"), default_timeout=30).run()
    for name in ("Analyser un fond d’œil", "Utiliser cet exemple", "Lancer l’analyse"):
        next(b for b in at.button if b.label == name).click().run()
        check(at)
    assert "Discordance" in at.warning[0].value
