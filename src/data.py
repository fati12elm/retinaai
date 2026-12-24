import json
from pathlib import Path

import pandas as pd

from src.integrity import verify_runtime

verify_runtime()

ROOT = Path(__file__).resolve().parents[1]
DIR = {int(p.name[:2]): p for p in (ROOT / "artifacts").glob("0[4-9]_*")}
CONFIG = json.loads((DIR[7] / "final_models.json").read_text())
TASKS = {"binary": "Binaire", "multiclass": "Multiclasses"}
LABELS = {"binary": ["Normal", "RD présente"],
          "multiclass": ["Normal", "Léger", "Modéré", "Sévère", "Proliférant"]}
SAMPLES = sorted((DIR[8] / "heatmaps/common_binary").glob("*_input.png"))


def report(n, name):
    return pd.read_csv(DIR[n] / "reports" / (name + ".csv"))


def metrics(task):
    return CONFIG[task]["test_metrics"]
