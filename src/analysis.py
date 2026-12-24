import plotly.express as px
import streamlit as st

from src.data import DIR, SAMPLES, TASKS, report
from src.engine import cam, decode, explain, predict, prepare
from src.exports import scan, download, png, summary
from src.i18n import CATALOG, language, labels, t
from src.ui import COLORS, fmt, gallery, link, plot

state = st.session_state


def clear():
    for key in ("case", "result", "maps"):
        state.pop(key, None)
    state.version = state.get("version", 0) + 1


def preview():
    rgb, image, _, sample, size = state.case
    if not sample:
        st.warning(t("provisional"))
    st.caption(f'{t("checked")} · {size[0]} × {size[1]} px · RGB')
    a, b = st.columns(2)
    with a:
        scan(rgb, t("sample") + " · " + sample if sample else t("original"))
    with b:
        scan(image, "RAW · 224 × 224")


def analyse():
    if "case" not in state:
        st.write(t("private"))
        st.info(t("provisional"))
        v = state.get("version", 0)
        a, b = st.columns(2)
        with a.container(border=True):
            st.subheader(t("upload"))
            file = st.file_uploader(t("limits"), type=["png", "jpeg", "jpg"], key=f"file{v}")
        with b.container(border=True):
            st.subheader(t("demo"))
            sample = st.selectbox(t("sample"), SAMPLES, format_func=lambda p: p.name[:12],
                                  index=1, key=f"sample{v}")
            demo = st.button(t("use"), icon=":material/photo_library:")
        if not file and not demo:
            return
        try:
            with st.spinner(t("check")):
                rgb = decode(sample.read_bytes()) if demo else decode(file.getvalue(), file.name.rsplit(".", 1)[-1])
                size = rgb.size
                image, x = prepare(rgb, demo)
        except ValueError:
            st.error(t("invalid"))
            return
        rgb.thumbnail((640, 640))
        state.case = (rgb, image, x, sample.name[:12] if demo else "", size)
        st.rerun()
    st.button(t("reset"), on_click=clear, icon=":material/restart_alt:")
    preview()
    if "result" not in state and st.button(t("run"), type="primary", icon=":material/play_arrow:"):
        with st.spinner(t("wait")):
            state.result = predict(state.case[2])
    if "result" not in state:
        return
    scores, y, elapsed = state.result
    if bool(y[0]) != bool(y[1]):
        st.warning(t("discord"))
    else:
        st.success(t("agree"))
    st.caption(f'{t("scores")} · {elapsed*1000:.1f} ms')
    for i, (col, task) in enumerate(zip(st.columns(2), TASKS)):
        with col:
            names = labels(task)
            st.metric(t(task), names[y[i]], fmt(scores[i][y[i]]), delta_arrow="off", border=True)
            fig = px.bar(x=names, y=scores[i], text=[fmt(z) for z in scores[i]],
                         labels={"x": "", "y": "Score"}, color_discrete_sequence=[COLORS[i]])
            plot(fig.update_traces(textposition="outside", cliponaxis=False))
    link(2, t("inspect"), "layers")
    download("RetinaAI.txt", summary(state.result, state.case[3]), t("summary"))


def gradcam():
    st.write(t("cam"))
    st.info(t("caution"))
    if "result" not in state:
        link(1, t("start"), "image_search")
    else:
        preview()
        choice = st.radio(t("view"), ["compare", *TASKS], format_func=CATALOG[language()].get, horizontal=True)
        alpha = st.slider(t("opacity"), 0, 100, 40)
        scores, y, _ = state.result
        maps = state.setdefault("maps", {})
        for i, task in enumerate(TASKS):
            if choice not in ("compare", task):
                continue
            st.subheader(f"{t(task)} · {labels(task)[y[i]]} · {fmt(scores[i][y[i]])}")
            if task not in maps:
                with st.spinner(t("gradient")):
                    maps[task] = explain(task, state.case[2], y[i])
            result = maps[task]
            if result["is_degenerate"]:
                st.warning(t("flat"))
                continue
            images = cam.make_gradcam_overlay(state.case[1], result["heatmap"], alpha / 100)
            for col, image, kind in zip(st.columns(2), images, ["heat", "overlay"]):
                with col:
                    scan(image, t(kind))
                    download(f"RetinaAI-{task}-{kind}.png", png(image), t("save") + " · " + t(kind))
    st.subheader(t("atlas"))
    data = report(8, "all_test_gradcam_results")
    st.caption(t("cases"))
    names = CATALOG[language()]
    idx = st.selectbox(t("case"), range(len(data)), format_func=lambda k:
                       f"{k+1:02} · {names[data.at[k, 'task']]} · {data.at[k, 'id_code']}")
    row = data.loc[idx]
    st.write(f"{t('truth')} · {labels('multiclass')[int(row.diagnosis)]}   /   "
             f"{t('target')} · {labels(row.task)[int(row.target_class)]}")
    for col, path, kind in zip(st.columns(3), [row.image_path, row.colored_heatmap_path, row.overlay_path],
                               ["input", "heat", "overlay"]):
        col.image(str(DIR[8] / path), width="stretch", caption=t(kind))
    gallery(8, 0)
