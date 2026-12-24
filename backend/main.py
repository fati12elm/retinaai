"""Stateless RetinaAI API. Only archived resources can be requested by id."""
import asyncio
import base64
import io
import json
from contextlib import asynccontextmanager
from functools import lru_cache
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool

from src.data import CONFIG, DIR, ROOT, SAMPLES, TASKS, metrics, report
from src.engine import HASHES, cam, decode, explain, predict, prepare
from src.preflight import main as check

LIMIT = 15 * 1024**2
DEMOS = {p.name[:12]: p for p in SAMPLES}
FIGURES = {f"{n}-{int(p.name[:2])}": p for n in range(5, 10)
           for p in (DIR[n] / "figures").glob("*.png")}
ATLAS = report(8, "all_test_gradcam_results")


@asynccontextmanager
async def lifespan(app):
    await run_in_threadpool(check)
    app.state.slots = asyncio.Semaphore(2)
    yield


app = FastAPI(title="RetinaAI", lifespan=lifespan, docs_url=None, redoc_url=None)


@app.middleware("http")
async def headers(request, call_next):
    try:
        response = await call_next(request)
    except Exception:
        response = JSONResponse({"detail": "unavailable"}, status_code=500)
    response.headers.update({"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
                             "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY",
                             "Cross-Origin-Resource-Policy": "same-origin"})
    return response


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/models")
def models():
    return {"architecture": "ResNet50", "device": "CPU", "precision": "FP32",
            "threshold": CONFIG["binary"]["threshold"], "multiclass": "argmax",
            "preprocessing": "RAW", "external_512_verified": False,
            "hashes": HASHES, "demos": list(DEMOS), "sizes": CONFIG["dataset_sizes"]}


@app.get("/api/demos/{code}")
def demo(code: str, view: Literal["input", "heatmap", "overlay"] = "input"):
    if code not in DEMOS:
        raise HTTPException(404)
    return FileResponse(DEMOS[code].with_name(f"{code}_{view}.png"))


@app.get("/api/figures/{key}")
def figure(key: str):
    if key not in FIGURES:
        raise HTTPException(404)
    return FileResponse(FIGURES[key])


@app.get("/api/atlas")
def atlas():
    return rows(ATLAS[["task", "id_code", "diagnosis", "target_class"]])


@app.get("/api/atlas/{index}/{kind}")
def case(index: int, kind: Literal["image", "colored_heatmap", "overlay"]):
    if not 0 <= index < len(ATLAS):
        raise HTTPException(404)
    return FileResponse(DIR[8] / ATLAS.iloc[index][kind + "_path"])


class Output(BaseModel):
    size: tuple[int, int]
    source: str
    raw: str
    labels: tuple[int, int]
    scores: list[list[float]]
    milliseconds: float
    maps: list[str | None]


def data_uri(arr):
    buffer = io.BytesIO()
    Image.fromarray(arr).save(buffer, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")


def infer(data, code, extension, with_maps):
    try:
        rgb = decode(data, extension)
    except ValueError:
        raise HTTPException(422, "invalid") from None
    preview, tensor = prepare(rgb, archived=bool(code))
    scores, labels, elapsed = predict(tensor)
    maps = []
    if with_maps:
        for task, label in zip(TASKS, labels):
            result = explain(task, tensor, label)
            if result["is_degenerate"]:
                maps.append(None)
            else:
                heat, _ = cam.make_gradcam_overlay(preview, result["heatmap"])
                maps.append(data_uri(heat))
    return Output(size=rgb.size, source=code or "external", raw=data_uri(preview),
                  labels=labels, scores=[a.tolist() for a in scores],
                  milliseconds=elapsed * 1000, maps=maps)


@app.post("/api/{operation}", response_model=Output)
async def analyze(request: Request, operation: Literal["predict", "gradcam"],
                  demo: str | None = None, ext: Literal["png", "jpg", "jpeg"] | None = None):
    if request.app.state.slots.locked():
        raise HTTPException(429, "busy")
    async with request.app.state.slots:
        if demo is not None:
            if demo not in DEMOS or ext or request.headers.get("content-length", "0") != "0":
                raise HTTPException(422, "invalid")
            data = DEMOS[demo].read_bytes()
        else:
            if not ext or request.headers.get("content-type") != ("image/png" if ext == "png" else "image/jpeg"):
                raise HTTPException(415, "invalid")
            if int(request.headers.get("content-length", "0")) > LIMIT:
                raise HTTPException(413, "invalid")
            body = bytearray()
            async for chunk in request.stream():
                if len(body) + len(chunk) > LIMIT:
                    raise HTTPException(413, "invalid")
                body.extend(chunk)
            data = bytes(body)
        return await run_in_threadpool(infer, data, demo, ext, operation == "gradcam")


def rows(df):
    return json.loads(df.to_json(orient="records", double_precision=15))


@app.get("/api/performance")
@lru_cache
def performance():
    return {
        "metrics": {task: metrics(task) for task in TASKS},
        "matrices": {task: report(7, task + "_test_confusion_matrix").iloc[:, 1:].values.tolist() for task in TASKS},
        "classes": rows(report(7, "multiclass_test_classification_report").iloc[:5]),
        "binary": rows(report(7, "binary_test_performance_by_stage")),
        "ordinal": rows(report(7, "multiclass_test_ordinal_distribution")),
        "validation": rows(report(7, "validation_test_comparison")),
        "ci": rows(report(7, "bootstrap_confidence_intervals")),
    }


@app.get("/api/comparison")
@lru_cache
def comparison():
    sizes = {f["file"]: f["size_bytes"] for f in json.loads((DIR[5] / "artifact_manifest.json").read_text())}
    df = report(5, "models_comparison")
    df["size"] = [sizes[p] / 2**20 for p in df.checkpoint]
    cols = ["rank", "accuracy", "balanced_accuracy", "qwk", "f1_macro", "mae"]
    return {"models": rows(df[["model", *cols, "total_parameters", "size", "duration_minutes"]]),
            "variants": rows(report(6, "final_comparison")[["configuration", *cols]]),
            "history": rows(report(5, "all_training_histories"))}


@app.get("/api/robustness")
@lru_cache
def robustness():
    stability = report(9, "prediction_stability").drop(columns="scenario_label")
    return {"metrics": rows(report(9, "robustness_metrics").merge(stability, on=["task", "scenario"])),
            "scenarios": rows(report(9, "robustness_scenarios")),
            "stages": rows(report(9, "robustness_performance_by_stage")),
            "ci": rows(report(9, "paired_bootstrap_confidence_intervals"))}


dist = ROOT / "frontend/dist"
if (dist / "index.html").is_file():
    app.mount("/", StaticFiles(directory=dist, html=True))
