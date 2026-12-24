import json
from pathlib import Path

import streamlit as st

CATALOG = {p.stem: json.loads(p.read_text(encoding="utf8"))
           for p in (Path(__file__).resolve().parents[1] / "locales").glob("*.json")}


def language():
    return "en" if st.session_state.get("language") == "English" else "fr"


def t(key):
    return CATALOG[language()][key]


def items(key):
    return t(key).split(";")


def labels(task):
    return items("labels_" + task)
