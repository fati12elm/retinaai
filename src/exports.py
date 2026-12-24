"""Session-only previews and downloads without shared media URLs."""
import base64
from html import escape
from io import BytesIO

from PIL import Image
import streamlit as st

from src.data import TASKS
from src.i18n import labels, t


def png(image):
    stream = BytesIO()
    picture = image if isinstance(image, Image.Image) else Image.fromarray(image)
    picture.save(stream, format="PNG")
    return stream.getvalue()


def url(data, mime):
    return f"data:{mime};base64," + base64.b64encode(data).decode("ascii")


def scan(image, caption):
    src = url(png(image), "image/png")
    text = escape(caption)
    st.markdown(f'<div class="scan"><img src="{src}" alt="{text}">{text}</div>',
                unsafe_allow_html=True)


def download(name, data, caption):
    mime = "image/png" if name.endswith(".png") else "text/plain;charset=utf-8"
    st.markdown(f'<a class="export" href="{url(data, mime)}" download="{escape(name)}">{escape(caption)}</a>',
                unsafe_allow_html=True)


def summary(result, archived):
    scores, y, elapsed = result
    lines = ["RetinaAI · ResNet50 · CPU FP32", t("notice"),
             t("sample") if archived else t("provisional"),
             t("scores") + f" · {elapsed * 1000:.1f} ms",
             t("discord" if bool(y[0]) != bool(y[1]) else "agree")]
    for i, task in enumerate(TASKS):
        names = labels(task)
        lines.extend(["", t(task) + " · " + names[y[i]]])
        lines.extend(f"{name}   {value:.4%}" for name, value in zip(names, scores[i]))
    return "\n".join(lines).encode("utf-8")
