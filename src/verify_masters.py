"""Contrôle hors application. Aucun résultat officiel n'est remplacé."""
import hashlib
import importlib

import numpy as np
import pandas as pd
from PIL import Image

from src.data import ROOT, DIR, TASKS
from src.engine import pipeline, prepare, predict

BASE = ROOT / "artifacts/02_test_masters512"
load_rgb = importlib.import_module(pipeline + "preprocessing").load_rgb


def verify(base=BASE):
    base = base.resolve()
    records = pd.read_csv(base / "manifest.csv", dtype=str).set_index("id_code")
    refs = [pd.read_csv(DIR[7] / "predictions" / f"{t}_test_predictions.csv",
                        dtype={"id_code": str, "group_id": str}).set_index("id_code") for t in TASKS]
    if not records.index.is_unique or len(records) != 527 or records.group_id.nunique() != 525 or records.path.nunique() != 527:
        raise ValueError("527 images et 525 groupes attendus.")
    for ref in refs:
        if not records.group_id.sort_index().equals(ref.group_id.sort_index()):
            raise ValueError("Identifiants ou groupes différents du test officiel.")
    paths = {}
    for code, row in records.iterrows():
        path = (base / row.path).resolve()
        if not path.is_relative_to(base) or path.stat().st_size > 15 * 1024**2:
            raise ValueError(f"Chemin ou taille invalide pour {code}")
        with path.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != row.sha256.lower():
                raise ValueError(f"Empreinte incorrecte pour {code}")
        with Image.open(path) as im:
            if im.size != (512, 512) or im.format not in ("PNG", "JPEG"):
                raise ValueError(f"Master incorrect pour {code}")
            im.verify()
        paths[code] = path
    errors = [0, 0]
    maxima = [0., 0.]
    for code, path in paths.items():
        _, x = prepare(Image.fromarray(load_rgb(path)), archived=True)
        scores, labels, _ = predict(x)
        for i, ref in enumerate(refs):
            row = ref.loc[code]
            target = ([1 - row.probability_rd, row.probability_rd] if i == 0
                      else [row[f"prob_{j}"] for j in range(5)])
            maxima[i] = max(maxima[i], float(np.max(np.abs(scores[i] - target))))
            if labels[i] != row.predicted_label:
                print(code, i, "local", scores[i], "07", target)
            errors[i] += int(labels[i] != row.predicted_label)
    for i, task in enumerate(TASKS.values()):
        print(f"{task} • {errors[i]} décisions divergentes sur 527 • écart maximal des scores {maxima[i]:.8g}")
    return sum(errors)


if __name__ == "__main__":
    if not (BASE / "manifest.csv").is_file():
        raise SystemExit(f"Manifeste absent • {BASE / 'manifest.csv'}")
    raise SystemExit(int(verify() > 0))
