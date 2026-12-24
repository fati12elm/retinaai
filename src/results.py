import json
import plotly.express as px
import streamlit as st

from src.data import DIR, TASKS, metrics, report
from src.i18n import CATALOG, items, labels, language, t
from src.ui import COLORS, cards, fmt, gallery, plot, table


def comparison():
    st.caption(t("validation_set"))
    df = report(5, "models_comparison")
    manifest = json.loads((DIR[5] / "artifact_manifest.json").read_text())
    sizes = {f["file"]: f["size_bytes"] for f in manifest}
    df["size"] = [sizes[p] / 2**20 for p in df.checkpoint]
    cols = ["accuracy", "balanced_accuracy", "f1_macro", "mae"]
    measure = st.radio(t("metric"), ["qwk", *cols], format_func=CATALOG[language()].get, horizontal=True)
    plot(px.bar(df, x="model", y=measure, text_auto=".4f", labels=CATALOG[language()],
                color_discrete_sequence=COLORS), False)
    table(df[["rank", "model", "qwk", *cols, "total_parameters", "size", "duration_minutes"]])
    st.write(t("why"))
    st.subheader(t("curve"))
    history = report(5, "all_training_histories")
    field = "val_" + measure
    plot(px.line(history, x="epoch", y=field, color="model", markers=True,
                 labels={"model": t("model"), "epoch": t("epoch"), field: t(measure)},
                 color_discrete_sequence=COLORS + ["#a45410", "#80479b"]), False)
    gallery(5)
    st.subheader(t("preprocess"))
    table(report(6, "final_comparison")[["rank", "configuration", "qwk", *cols]])
    st.write(t("why_raw"))
    gallery(6)


def intervals(n, scenarios=None):
    df = report(n, "bootstrap_confidence_intervals" if n == 7 else "paired_bootstrap_confidence_intervals")
    cols = ["task", "metric", "estimate", "ci_lower", "ci_upper"]
    if n == 9:
        cols.insert(1, "scenario_label")
        metric = st.selectbox(t("metric"), df.metric.unique(), format_func=CATALOG[language()].get)
        df["scenario_label"] = df.scenario.map(scenarios)
        df = df[df.metric == metric]
    table(df[cols])


def performance():
    st.caption(t("test"))
    for task in TASKS:
        st.subheader(t(task))
        values = [(t(k), fmt(v, k in ("roc_auc", "average_precision", "mae", "qwk")))
                  for k, v in metrics(task).items() if k not in ("loss", "threshold")]
        cards(values[:4])
        cards(values[4:])
    st.subheader(t("confusion"))
    task = st.radio(t("task"), list(TASKS), format_func=CATALOG[language()].get, horizontal=True)
    matrix = report(7, task + "_test_confusion_matrix").iloc[:, 1:].to_numpy()
    fig = px.imshow(matrix, x=labels(task), y=labels(task), text_auto=True, aspect="auto",
                    labels={"x": t("prediction"), "y": t("actual"), "color": t("count")},
                    color_continuous_scale=["#eef8f8", "#14B8A6", "#103B4A"])
    plot(fig, False)
    df = report(7, "binary_test_performance_by_stage")
    errors = df.incorrect.tolist()
    st.write(t("err").format(errors[0], sum(errors[1:]), errors[1], errors[2]))
    stages = report(7, "multiclass_test_classification_report").iloc[:5].copy()
    stages.columns = ["stage", "precision", "recall", "F1", "support"]
    stages["stage"] = labels("multiclass")
    stages["success"] = df.success_rate
    table(stages)
    st.caption(t("stage_detail"))
    table(report(7, "multiclass_test_ordinal_distribution"))
    gallery(7)
    st.subheader(t("generalization"))
    table(report(7, "validation_test_comparison"))
    st.subheader(t("ci"))
    intervals(7)


def robustness():
    st.write(t("rob_intro"))
    df = report(9, "robustness_metrics")
    ci = report(9, "paired_bootstrap_confidence_intervals")
    cards(list(zip(items("rob_kpi"), [f"{x:,}".replace(",", " ") for x in
                                      (df.images.sum(), len(df), len(ci), ci.valid_replicates.max())])))
    scenarios = dict(zip(report(9, "robustness_scenarios").name, items("scenario_names"), strict=True))
    names = list(scenarios.values())
    selected = st.multiselect(t("scenarios"), names, default=names)
    df["scenario_label"] = df.scenario.map(scenarios)
    part = df[df.scenario_label.isin(selected)]
    if selected:
        plot(px.line(part.replace({k: t(k) for k in TASKS}), x="scenario_label", y="accuracy",
                     color="task", markers=True, labels=CATALOG[language()], color_discrete_sequence=COLORS))
        stability = report(9, "prediction_stability").drop(columns="scenario_label")
        combined = part.merge(stability, on=["task", "scenario"])
        table(combined[["task", "scenario_label", "accuracy", "delta_accuracy", "flip_rate",
                        "new_errors", "corrected_errors"]])
    else:
        st.info(t("empty"))
    st.caption(t("rate"))
    worst = df[df.scenario == "blur_strong"]
    st.warning(t("blur") + " · " + " / ".join(
        f"{t(row.task)} {fmt(row.accuracy)}" for row in worst.itertuples()))
    if selected:
        st.subheader(t("by_stage"))
        task = st.radio(t("task"), list(TASKS), format_func=CATALOG[language()].get,
                        horizontal=True, key="heatmap_task")
        stages = report(9, "robustness_performance_by_stage")
        grid = stages[stages.task == task].pivot(index="scenario", columns="diagnosis", values="accuracy")
        grid = grid.loc[[key for key, name in scenarios.items() if name in selected]]
        plot(px.imshow(grid.to_numpy(), x=labels("multiclass"), y=[scenarios[k] for k in grid.index],
                       labels={"x": t("stage"), "y": t("scenario_label"), "color": t("accuracy")},
                       color_continuous_scale=["#f1f5f9", "#14B8A6", "#103B4A"],
                       text_auto=".0%", zmin=0, zmax=1, aspect="auto"), False)
    gallery(9)
    st.subheader(t("pair"))
    st.write(t("limits_rob"))
    intervals(9, scenarios)
