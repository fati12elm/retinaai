from pathlib import Path
import streamlit as st
from src.i18n import items, t

st.set_page_config(page_title="RetinaAI · Intelligent Retinal Image Analysis", layout="wide",
                   page_icon=":material/visibility:")
assets = Path(__file__).resolve().parent / "assets"
st.sidebar.selectbox("Français / English", ["Français", "English"], key="language",
                     label_visibility="collapsed")
css = (assets / "theme.css").read_text().replace("CHOOSE_IMAGE", t("choose"))
st.markdown(f"<style>{css}</style>", unsafe_allow_html=True)

try:
    from src.analysis import analyse, gradcam
    from src.data import SAMPLES, metrics
    from src.results import comparison, performance, robustness
    from src.ui import cards, fmt, go, link
except Exception:
    st.error(t("error"))
    st.stop()


def home():
    a, b = st.columns([1.8, 1], vertical_alignment="center")
    with a:
        st.markdown('<div class="eyebrow">RETINAAI &nbsp; / &nbsp; INTELLIGENT RETINAL IMAGE ANALYSIS</div>', unsafe_allow_html=True)
        st.title(t("home"))
        st.write(t("hero"))
        link(1, t("start"), "arrow_forward")
    b.image(str(SAMPLES[1]), caption="APTOS 2019 · 0f882877bf13", width="stretch")
    with st.expander(t("cohort")):
        cards(list(zip(items("stats"), ["3 662", "3 504", "2 452", "525 / 527"])))
    st.subheader(t("test"))
    binary, multi = metrics("binary"), metrics("multiclass")
    cards(list(zip(items("kpis"), [fmt(binary["accuracy"]), fmt(binary["roc_auc"], True),
                                   fmt(multi["accuracy"]), fmt(multi["qwk"], True)])))
    for i, col in enumerate(st.columns(3)):
        col.markdown(f'<div class="feature"><span>0{i+1}</span><strong>{items("steps")[i]}</strong>{items("features")[i]}</div>', unsafe_allow_html=True)


def about():
    for i, name in enumerate(items("about")):
        with st.container(border=True):
            st.subheader(name)
            st.write(t(f"p{i}"))
            if i == 2:
                st.warning(t("provisional"))


pages = [home, analyse, gradcam, comparison, performance, robustness, about]
icons = ["home", "image_search", "layers", "compare_arrows", "monitoring", "tune", "info"]
page = st.session_state.setdefault("page", 0)
with st.sidebar:
    logo = (assets / "retina.svg").read_text()
    st.markdown(f'<div class="brand">{logo}RetinaAI</div><div class="tag">Intelligent Retinal Image Analysis</div>', unsafe_allow_html=True)
    for i, name in enumerate(items("pages")):
        if i in (0, 3):
            st.caption(t("workspace" if i == 0 else "evidence").upper())
        st.button(name, icon=f":material/{icons[i]}:", on_click=go, args=(i,),
                  type="primary" if page == i else "secondary", width="stretch", key=f"nav{i}")
    st.divider()
    st.caption("ResNet50   ·   CPU FP32")
if page:
    st.title(items("pages")[page])
st.markdown(f'<div class="notice">{t("notice")}</div>', unsafe_allow_html=True)
try:
    pages[page]()
except Exception:
    st.error(t("error"))
