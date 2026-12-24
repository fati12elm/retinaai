"""Private, read-only audit. Never imported by either serving path."""
import argparse
import csv
import hashlib
import json
import platform
import re

import cv2
import httpx
import numpy as np
import torch
from fastapi.testclient import TestClient
from PIL import Image

from backend.main import app, data_uri
from src.engine import TASKS, cam, decode, explain, make_master, predict, prepare
from src.verify_masters import BASE, DIR, load_rgb

ORIGINALS = BASE.parent / "02_original_validation"
SOURCE = "90e3efbd95517c59fc0f053c4a77cf28abd42902ba0e773cc7b66d95802b917d"


def check(ok, message):
    if not ok:
        raise ValueError(message)


def checked_bytes(path, digest):
    check(not path.is_symlink() and path.is_file(), str(path))
    data = path.read_bytes()
    check(hashlib.sha256(data).hexdigest() == digest, f"SHA256 {path.name}")
    return data


def records(path, count):
    with path.open(encoding="utf-8") as stream:
        rows = list(csv.DictReader(stream))
    result = {r["id_code"]: r for r in rows}
    check(len(result) == len(rows) == count and all(
        re.fullmatch("[0-9a-f]{12}", key) for key in result), path.name)
    return result


def manifests():
    checked_bytes(ORIGINALS / "manifest.csv", "1827043c52e82136c3fba79e8daa28be45fe6149045d945f3398fcc895b73be1")
    summary = json.loads((ORIGINALS / "validation_summary.json").read_text())
    check(summary == dict(dataset="APTOS 2019", total_test_images=527, identical_masters=527,
                          different_masters=0, reproduction_rate=1., opencv_version="4.14.0",
                          source_manifest_sha256=SOURCE, exported_originals=16,
                          retraining=False, checkpoints_modified=False), "summary")
    master = records(BASE / "manifest.csv", 527)
    report = records(ORIGINALS / "master512_validation.csv", 527)
    check(master.keys() == report.keys() and len({m["group_id"] for m in master.values()}) == 525, "groups")
    for code, r in report.items():
        check(r["diagnosis"] == master[code]["diagnosis"] and r["pixel_identical"] == "True"
              and float(r["max_pixel_difference"]) == float(r["mean_pixel_difference"]) == 0, code)
    source = records(BASE / "source_test_manifest.csv", 527)
    check(source.keys() == master.keys(), "source ids")
    rows = records(ORIGINALS / "manifest.csv", 16)
    check({r["diagnosis"] for r in rows.values()} == set("01234"), "classes")
    for code, row in rows.items():
        m = master[code]
        check(source[code]["split"] == "test" and all(source[code][k] == m[k]
              for k in ("diagnosis", "group_id")), code)
        row["rgb_sha256"] = source[code]["sha256"]
        check(all(row[k] == m[k] for k in ("diagnosis", "group_id"))
              and row["master_sha256"] == m["sha256"] and row["path"] == f"originals/{code}.png"
              and m["path"] == f"images/{code}.png", code)
    return rows


def audit_one(client, refs, code, row):
    src = ORIGINALS / row["path"]
    path = BASE / "images" / (code + ".png")
    data = checked_bytes(src, row["original_sha256"])
    checked_bytes(path, row["master_sha256"])
    rgb = decode(data, "png")
    # Notebook 01 fingerprint includes the size string before raw RGB bytes.
    digest = hashlib.sha256(str(rgb.size).encode())
    digest.update(rgb.tobytes())
    check(digest.hexdigest() == row["rgb_sha256"], f"RGB SHA256 {code}")
    archived = load_rgb(path)
    delta = cv2.absdiff(np.asarray(make_master(rgb)), archived)
    preview, x = prepare(rgb)
    ref_preview, y = prepare(Image.fromarray(archived), archived=True)
    scores, labels, _ = predict(x)
    expected, decisions, _ = predict(y)
    response = client.post("/api/gradcam?ext=png", content=data, headers={"content-type": "image/png"})
    response.raise_for_status()
    out = response.json()
    result = dict(id_code=code, diagnosis=row["diagnosis"], decode_equal=np.array_equal(rgb, load_rgb(src)),
                  changed=int(np.count_nonzero(delta)), maximum=int(delta.max()), mean=float(delta.mean()),
                  preview_equal=np.array_equal(preview, ref_preview), tensor_max=float((x-y).abs().max()),
                  api=out["source"] == "external" and out["size"] == list(rgb.size)
                  and out["labels"] == labels and out["raw"] == data_uri(preview))
    for i, task in enumerate(TASKS):
        ref = refs[i][code]
        check(all(row[k] == ref[k] for k in ("diagnosis", "group_id")), code)
        p = float(ref["probability_rd"]) if i == 0 else None
        official = [1-p, p] if i == 0 else [float(ref[f"prob_{j}"]) for j in range(5)]
        a, b = explain(task, x, labels[i]), explain(task, y, decisions[i])
        heat = a["heatmap"]
        check(np.isfinite(heat).all() and np.isfinite(b["heatmap"]).all(), code)
        png = None if a["is_degenerate"] else data_uri(cam.make_gradcam_overlay(preview, heat)[0])
        result["api"] &= out["maps"][i] == png and out["scores"][i] == scores[i].tolist()
        result[task] = dict(label=labels[i], master=decisions[i], kaggle=int(ref["predicted_label"]),
                            score_max=float(abs(scores[i]-expected[i]).max()),
                            kaggle_max=float(abs(scores[i]-official).max()),
                            heat_max=float(abs(heat-b["heatmap"]).max()),
                            flat=bool(a["is_degenerate"]), scores=scores[i].tolist(), reference=official)
    return result


def verify(live=False):
    refs = [records(DIR[7] / "predictions" / f"{t}_test_predictions.csv", 527) for t in TASKS]
    connection = (httpx.Client(base_url="http://127.0.0.1:8000", trust_env=False, timeout=30)
                  if live else TestClient(app))
    with connection as client:
        return [audit_one(client, refs, c, r) for c, r in manifests().items()]


if __name__ == "__main__":
    print(platform.system(), platform.machine(), cv2.__version__, torch.__version__)
    parser = argparse.ArgumentParser()
    parser.add_argument("--live", action="store_true", help="Use local Uvicorn on 127.0.0.1:8000")
    rows = verify(parser.parse_args().live)
    for r in rows:
        print(json.dumps(r, allow_nan=False))
    for k in ("decode_equal", "preview_equal", "api"):
        print(k, sum(r[k] for r in rows))
    for k in ("maximum", "tensor_max"):
        print(k, "identical", sum(r[k] == 0 for r in rows), "max", max(r[k] for r in rows))
    print("mean", sum(r["mean"] for r in rows)/len(rows))
    failed = any(r["maximum"] or r["tensor_max"] or not r["api"] or not r["decode_equal"]
                 or not r["preview_equal"] for r in rows)
    for task in TASKS:
        cases = [r[task] for r in rows]
        for k in ("master", "kaggle"):
            print(task, k, "decisions", sum(t["label"] == t[k] for t in cases))
        for k in ("score_max", "heat_max", "kaggle_max"):
            print(task, k, max(t[k] for t in cases))
        failed |= any(t["label"] != t["master"] or t["label"] != t["kaggle"]
                      or t["score_max"] or t["heat_max"] for t in cases)
    raise SystemExit(int(failed))
