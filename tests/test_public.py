"""No artifacts, secrets or project dependencies required."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_locales():
    fr, en = [json.loads((ROOT / f"locales/{lang}.json").read_text()) for lang in ("fr", "en")]
    assert fr.keys() == en.keys()
    for k in fr:
        assert fr[k] and en[k] and fr[k].count(";") == en[k].count(";")
        assert re.findall(r"{\d+}", fr[k]) == re.findall(r"{\d+}", en[k])
    assert len(fr["pages"].split(";")) == 7


def test_public_copy():
    for name in ["app.py", "src/analysis.py", "src/results.py", "locales/en.json", "locales/fr.json"]:
        assert not re.search(r"\b(EMSI|PFA|notebook|jury|soutenance|academic|académique)\b",
                             (ROOT / name).read_text(), re.I)


def test_container_boundary():
    rules = (ROOT / ".dockerignore").read_text().splitlines()
    assert rules[0] == "**" and not any("artifacts" in rule for rule in rules)
    assert "USER 10001:10001" in (ROOT / "Dockerfile").read_text()
