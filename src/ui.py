from src.i18n import items, t, language, CATALOG
import streamlit as st

from src.data import DIR

COLORS = ["#08776D", "#31579c"]


def fmt(v, decimal=False):
    if language() == "en":
        return f"{v:.4f}" if decimal else f"{v:.2%}"
    return (f"{v:.4f}" if decimal else f"{v:.2%}".replace("%", " %")).replace(".", ",")


def cards(items):
    for col, (name, value) in zip(st.columns(len(items)), items):
        col.metric(name, value, border=True)


def table(df):
    names = {**CATALOG[language()], "test": t("test_col")}
    st.dataframe(df.replace(names).rename(columns=names).round(4), hide_index=True,
                 width="stretch", height="content" if len(df) <= 12 else 380)


def gallery(n, start=1):
    titles = items(f"fig{n}")
    label = st.selectbox(t("figure"), titles, key=f"fig{n}")
    number = titles.index(label) + start
    path = next((DIR[n] / "figures").glob(f"{number:02}_*.png"))
    st.image(str(path), caption=label, width="stretch")


def plot(fig, percent=True):
    fig.update_layout(margin=dict(t=12, b=10, l=5, r=15), height=340,
                      legend=dict(orientation="h", y=1.04, title=None),
                      separators=", " if language() == "fr" else ".,", hovermode="closest")
    if percent:
        fig.update_yaxes(tickformat=".0%", range=[0, 1.08])
    st.plotly_chart(fig, width="stretch", config={"displayModeBar": False})


def go(page):
    st.session_state.page = page


def link(page, label, icon):
    st.button(label, icon=f":material/{icon}:", on_click=go, args=(page,), type="primary")
