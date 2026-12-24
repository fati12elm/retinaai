import base64
import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from backend.main import app
from src.data import SAMPLES, TASKS, metrics, report
from src.engine import HASHES


@pytest.fixture(scope="module")
def api():
    with TestClient(app) as client:
        yield client


def test_resources(api):
    assert api.get("/api/health").json() == {"status": "ok"}
    models = api.get("/api/models").json()
    assert models["threshold"] == .5 and models["hashes"] == HASHES
    assert len(models["demos"]) == 10
    for code in models["demos"]:
        for view in ["input", "overlay", "heatmap"]:
            r = api.get(f"/api/demos/{code}?view={view}")
            assert r.status_code == 200 and r.headers["content-type"] == "image/png"
    assert api.get("/api/demos/secret").status_code == 404
    assert len(api.get("/api/atlas").json()) == 70
    assert api.get("/api/atlas/70/image").status_code == 404
    assert api.get("/api/atlas/1/image").status_code == 200
    assert api.get("/api/figures/7-1").status_code == 200


def test_reference(api):
    code = SAMPLES[1].name[:12]
    data = api.post("/api/gradcam", params={"demo": code}).json()
    assert data["size"] == [224, 224]
    assert data["milliseconds"] > 0
    for i, task in enumerate(TASKS):
        ref = report(8, f"common_{task}_gradcam_results").set_index("id_code").loc[code]
        assert data["labels"][i] == ref.fp32_prediction
        assert data["scores"][i][data["labels"][i]] == pytest.approx(ref.fp32_target_probability, abs=1e-5)
        with Image.open(io.BytesIO(base64.b64decode(data["maps"][i].split(",")[1]))) as img:
            assert img.size == (224, 224)
            assert img.getextrema()[0][1] > img.getextrema()[0][0]


@pytest.mark.parametrize("ext,mime", [("png", "image/png"), ("jpg", "image/jpeg")])
def test_in_memory(api, ext, mime):
    buf = io.BytesIO()
    with Image.open(SAMPLES[1]) as img:
        img.save(buf, format="PNG" if ext == "png" else "JPEG")
    r = api.post("/api/predict?ext=" + ext, content=buf.getvalue(), headers={"content-type": mime})
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-store"
    data = r.json()
    assert data["maps"] == [] and data["source"] == "external"
    assert data["labels"][0] == int(data["scores"][0][1] >= .5)
    assert data["labels"][1] == data["scores"][1].index(max(data["scores"][1]))
    assert api.get("/api/predict").status_code in (404, 405)


def test_file_rejections(api):
    def send(data):
        return api.post("/api/gradcam?ext=png", content=data, headers={"content-type": "image/png"})
    assert send(b"").status_code == 422
    assert send(b"PRIVATE_NAME").json() == {"detail": "invalid"}
    assert send(bytes(15 * 1024**2 + 1)).status_code == 413
    assert api.post("/api/gradcam?demo=unknown").status_code == 422
    assert api.post("/api/predict?ext=jpg", content=SAMPLES[1].read_bytes(),
                    headers={"content-type": "image/jpeg"}).status_code == 422
    assert api.post("/api/gradcam?ext=png", content=b"test").status_code == 415


def test_charts(api):
    scores = api.get("/api/performance").json()
    assert scores["metrics"] == {key: metrics(key) for key in TASKS}
    assert scores["matrices"]["binary"] == [[270, 3], [14, 240]]
    assert len(scores["ci"]) == 15
    comparison = api.get("/api/comparison").json()
    assert comparison["models"][0]["model"] == "ResNet50"
    assert comparison["variants"][0]["configuration"] == "raw_balanced"
    robust = api.get("/api/robustness").json()
    assert len(robust["stages"]) == 110 and len(robust["ci"]) == 90
    assert sum(r["images"] for r in robust["metrics"]) == 11594
