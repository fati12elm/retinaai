import base64
import io
import re

import pytest
from PIL import Image
from streamlit.testing.v1 import AppTest

from src.data import ROOT, SAMPLES
from src.engine import decode, model, HASHES
from src.i18n import CATALOG

FORBIDDEN = re.compile(r"\b(?:emsi|pfa|notebook|jury|soutenance|étudiante|encadrant|professeur|academic|académique)\b", re.I)


def app():
    return AppTest.from_file(str(ROOT / "app.py"), default_timeout=45).run()


def click(at, text):
    next(b for b in at.button if b.label == text).click().run()
    assert not at.exception and not at.error


def files(at):
    outputs = {}
    for block in at.markdown:
        match = re.search(r'base64,([^"]+)" download="([^"]+)"', block.value)
        if match:
            outputs[match[2]] = base64.b64decode(match[1], validate=True)
    return outputs


@pytest.mark.parametrize("lang", ["fr", "en"])
def test_public_views(lang):
    at = app()
    catalog = CATALOG[lang]
    at.selectbox(key="language").select("English" if lang == "en" else "Français").run()
    for i, title in enumerate(catalog["pages"].split(";")):
        at.button(key=f"nav{i}").click().run()
        assert not at.exception and not at.error
        assert at.title[0].value == (title if i else catalog["home"])
        visible = "\n".join([w.value for w in [*at.markdown, *at.caption, *at.warning, *at.info,
                                              *at.subheader, *at.title]] + [b.label for b in at.button])
        assert not FORBIDDEN.search(visible)
        assert catalog["notice"] in visible
        if i == 4:
            assert at.metric[0].value == ("96.77%" if lang == "en" else "96,77 %")
            assert at.metric[-2].value == ("0.8913" if lang == "en" else "0,8913")
            at.radio[0].set_value("multiclass").run()
            assert len(at.get("plotly_chart")) == 1 and not at.error


def test_exports_and_isolation():
    a, b = app(), app()
    a.button(key="nav1").click().run()
    a.file_uploader[0].upload("private-name.png", SAMPLES[0].read_bytes(), "image/png").run()
    click(a, "Lancer l’analyse")
    text = files(a)["RetinaAI.txt"].decode()
    assert "provisoire" in text and "private-name" not in text and "diagnostic médical" in text
    b.selectbox(key="language").select("English").run()
    b.button(key="nav2").click().run()
    assert not files(b) and all(k not in b.session_state for k in ["result", "case", "maps"])
    a.selectbox(key="language").select("English").run()
    assert "not a medical diagnosis" in files(a)["RetinaAI.txt"].decode()
    click(a, "Explore activations")
    images = files(a)
    assert len(images) == 4
    for data in images.values():
        with Image.open(io.BytesIO(data)) as pic:
            assert pic.size == (224, 224) and pic.format == "PNG" and not pic.info
            pic.verify()
    a.slider[0].set_value(80).run()
    assert files(a)["RetinaAI-binary-overlay.png"] != images["RetinaAI-binary-overlay.png"]
    a.button(key="nav1").click().run()
    click(a, "Reset")
    assert not files(a) and "case" not in a.session_state and not files(b)


def test_file_guards():
    data = SAMPLES[0].read_bytes()
    for payload, ext in [(data, "jpeg"), (data + b"trailer", "png"), (data, "gif")]:
        with pytest.raises(ValueError):
            decode(payload, ext)
    at = app()
    at.selectbox(key="language").select("English").run()
    at.button(key="nav1").click().run()
    at.file_uploader[0].upload("private.jpeg", data, "image/jpeg").run()
    assert at.error[0].value == CATALOG["en"]["invalid"]


def test_hash_refusal(monkeypatch):
    model.cache_clear()
    monkeypatch.setitem(HASHES, "binary", "0"*64)
    with pytest.raises(ValueError, match="Empreinte"):
        model("binary")


def test_research_controls():
    at = app()
    at.selectbox(key="language").select("English").run()
    at.button(key="nav3").click().run()
    for metric in ["accuracy", "balanced_accuracy", "f1_macro", "mae", "qwk"]:
        at.radio[0].set_value(metric).run()
        assert not at.error and len(at.get("plotly_chart")) == 2
    at.button(key="nav5").click().run()
    at.multiselect[0].set_value(["Baseline", "Blur σ=3"]).run()
    at.radio(key="heatmap_task").set_value("multiclass").run()
    assert not at.error and len(at.get("plotly_chart")) == 2
    assert len(at.dataframe[0].value) == 4
    at.multiselect[0].set_value([]).run()
    assert not at.error and at.info[0].value == CATALOG["en"]["empty"]


def test_reject_modified_resource(monkeypatch, tmp_path):
    from src import integrity
    (tmp_path / "src").mkdir()
    (tmp_path / "src/runtime.sha256").write_text("0"*64 + " data.csv\n")
    (tmp_path / "data.csv").write_text("invalid")
    monkeypatch.setattr(integrity, "BASE", tmp_path)
    with pytest.raises(ValueError):
        integrity.verify_runtime()


def test_metadata_and_logs(caplog):
    from PIL.PngImagePlugin import PngInfo
    from src.exports import png
    meta = PngInfo()
    marker = "demo-user-private-001"
    meta.add_text("Comment", marker)
    buf = io.BytesIO()
    with Image.open(SAMPLES[0]) as im:
        im.save(buf, format="PNG", pnginfo=meta)
    image = decode(buf.getvalue(), "png")
    assert not image.info and marker.encode() not in png(image)
    at = app()
    at.button(key="nav1").click().run()
    at.file_uploader[0].upload(marker + ".png", buf.getvalue(), "image/png").run()
    click(at, "Lancer l’analyse")
    assert marker not in caplog.text and marker.encode() not in files(at)["RetinaAI.txt"]


def test_apng():
    buf = io.BytesIO()
    images = [decode(p.read_bytes()) for p in SAMPLES[:2]]
    images[0].save(buf, format="PNG", save_all=True, append_images=images[1:])
    with pytest.raises(ValueError):
        decode(buf.getvalue(), "png")


def test_attribution_reference():
    import numpy as np
    from src.data import DIR, TASKS
    from src.engine import prepare, explain, predict
    for sample in SAMPLES:
        _, x = prepare(decode(sample.read_bytes()), archived=True)
        _, y, _ = predict(x)
        for task, target in zip(TASKS, y):
            path = DIR[8] / "heatmaps" / f"common_{task}" / f"{sample.name[:12]}_heatmap.npy"
            reference = np.load(path, allow_pickle=False)
            np.testing.assert_allclose(explain(task, x, target)["heatmap"], reference,
                                       rtol=0, atol=1e-4)
