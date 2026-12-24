import { useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  Cell,
  Legend,
} from "recharts";
import { useReducedMotion } from "motion/react";
import {
  Award,
  BookOpen,
  Cpu,
  ScanEye,
  ShieldCheck,
  Layers,
  Info,
} from "lucide-react";
import { Gallery, Header, Kpis, Loading, Segments } from "./common";
import { tasks, useAPI, type Row, type PerformanceData } from "./api";
import { useText } from "./i18n";

const metrics = ["qwk", "accuracy", "balanced_accuracy", "f1_macro", "mae"];
const palette = ["#328764", "#ed9251", "#7492ce", "#ba77a3"];
function Table({ rows, keys }: { rows: Row[]; keys: string[] }) {
  const { t, num } = useText();
  return (
    <div className="tableWrap" tabIndex={0}>
      <table>
        <thead>
          <tr>
            {keys.map((k) => (
              <th key={k}>{t(k)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {keys.map((k) => (
                <td key={k}>
                  {typeof r[k] === "number"
                    ? Number.isInteger(r[k])
                      ? r[k]
                      : num(r[k])
                    : t(String(r[k] ?? "—"))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Graph({
  rows,
  keys,
  axis,
  bar = false,
  highlight,
}: {
  rows: Row[];
  keys: string[];
  axis: string;
  bar?: boolean;
  highlight?: string;
}) {
  const reduced = useReducedMotion(),
    { t, num } = useText();
  const content = (
    <>
      <CartesianGrid
        vertical={false}
        stroke="var(--border)"
        strokeDasharray="3 5"
      />
      <XAxis
        dataKey={axis}
        tickLine={false}
        axisLine={false}
        tick={{ fontSize: 11, fill: "var(--muted)" }}
      />
      <YAxis
        width={48}
        tickLine={false}
        axisLine={false}
        tick={{ fontSize: 11, fill: "var(--muted)" }}
      />
      <Tooltip
        formatter={(v) => num(Number(v))}
        contentStyle={{
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: 15,
        }}
        cursor={{ fill: "var(--border)", opacity: 0.3 }}
      />
      {keys.length > 1 && <Legend />}
    </>
  );
  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height="100%">
        {bar ? (
          <BarChart data={rows}>
            {content}
            <Bar
              dataKey={keys[0]}
              name={t(keys[0])}
              radius={[8, 8, 0, 0]}
              isAnimationActive={!reduced}
              animationDuration={450}
            >
              {rows.map((r, i) => (
                <Cell
                  key={i}
                  fill={r[axis] === highlight ? "#83DDB0" : "var(--ink)"}
                />
              ))}
            </Bar>
          </BarChart>
        ) : (
          <LineChart data={rows}>
            {content}
            {keys.map((key, i) => (
              <Line
                key={key}
                name={t(key)}
                dataKey={key}
                stroke={palette[i]}
                strokeWidth={2.6}
                isAnimationActive={!reduced}
                animationDuration={450}
                dot={{ r: 3 }}
              />
            ))}
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
function Panel({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="card panel">
      <div className="line">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
function Heat({
  data,
  cols,
  labels,
  percent = false,
}: {
  data: number[][];
  cols: string[];
  labels: string[];
  percent?: boolean;
}) {
  const { pct } = useText(),
    max = percent ? 1 : Math.max(...data.flat());
  return (
    <div className="tableWrap heat" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th />
            {cols.map((x) => (
              <th key={x}>{x}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={labels[i]}>
              <th>{labels[i]}</th>
              {row.map((x, j) => (
                <td
                  title={
                    labels[i] + " · " + cols[j] + " · " + (percent ? pct(x) : x)
                  }
                  key={j}
                  style={{
                    background:
                      "rgba(131,221,176," + (0.07 + (0.93 * x) / max) + ")",
                    color: x / max > 0.55 ? "#101312" : undefined,
                  }}
                >
                  {percent ? pct(x, 1) : x}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Comparison() {
  const { t, list } = useText(),
    res = useAPI<{ models: Row[]; variants: Row[]; history: Row[] }>(
      "comparison",
    );
  const [metric, set] = useState("qwk");
  if (!res.data) return <Loading {...res} />;
  const { models, history, variants } = res.data;
  const rank = (a: Row[]) =>
    [...a].sort(
      (x, y) =>
        (metric === "mae" ? 1 : -1) * (Number(y[metric]) - Number(x[metric])),
    );
  const curves = [...new Set(history.map((v) => v.epoch))].map((epoch) =>
    Object.fromEntries([
      ["epoch", epoch],
      ...history
        .filter((v) => v.epoch === epoch)
        .map((v) => [v.model, v["val_" + metric]]),
    ]),
  );
  return (
    <>
      <Header title={list("nav")[3]} desc={t("validation_set")}>
        <select
          aria-label={t("metric")}
          value={metric}
          onChange={(e) => set(e.target.value)}
        >
          {metrics.map((k) => (
            <option key={k} value={k}>
              {t(k)}
            </option>
          ))}
        </select>
      </Header>
      <div className="duo">
        <Panel
          title={t(metric)}
          action={
            <span className="chip">
              <Award />
              {t("selected")} · ResNet50
            </span>
          }
        >
          <Graph
            rows={rank(models)}
            keys={[metric]}
            axis="model"
            bar
            highlight="ResNet50"
          />
        </Panel>
        <Panel title={t("curve")}>
          <Graph
            rows={curves}
            keys={models.map((v) => String(v.model))}
            axis="epoch"
          />
        </Panel>
      </div>
      <Panel title={t("ranking")}>
        <p>{t("why")}</p>
        <Table
          rows={rank(models)}
          keys={[
            "model",
            ...metrics,
            "total_parameters",
            "size",
            "duration_minutes",
          ]}
        />
      </Panel>
      <Gallery group={5} />
      <Panel title={t("preprocess")}>
        <p>{t("why_raw")}</p>
        <Table rows={rank(variants)} keys={["configuration", ...metrics]} />
      </Panel>
      <Gallery group={6} />
    </>
  );
}
function Performance() {
  const { t, list, num, pct } = useText(),
    res = useAPI<PerformanceData>("performance"),
    [i, set] = useState(0);
  if (!res.data) return <Loading {...res} />;
  const d = res.data,
    task = tasks[i],
    names = list("labels_" + task),
    mistakes = d.binary.map((x) => +x.incorrect);
  return (
    <>
      <Header title={list("nav")[4]} desc={t("test")} />
      <p>{t("testAbout")}</p>
      <Kpis data={d} />
      <Segments active={i} change={set} names={tasks.map(t)} />
      <div className="duo">
        <Panel title={t("indicators") + " · " + t(task)}>
          <dl>
            {Object.entries(d.metrics[task]).map(([k, x]) => (
              <div key={k}>
                <dt>{t(k)}</dt>
                <dd>
                  {[
                    "threshold",
                    "loss",
                    "roc_auc",
                    "average_precision",
                    "qwk",
                    "mae",
                  ].includes(k)
                    ? num(x)
                    : pct(x)}
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
        <Panel title={t("confusion")}>
          <small>
            {t("actual")} ↓ · {t("prediction")} →
          </small>
          <Heat cols={names} labels={names} data={d.matrices[task]} />
        </Panel>
      </div>
      {i === 0 ? (
        <Panel title={t("chart")}>
          <p>
            {t("err")
              .replace("{0}", String(mistakes[0]))
              .replace("{1}", String(mistakes.slice(1).reduce((a, b) => a + b)))
              .replace("{2}", String(mistakes[1]))
              .replace("{3}", String(mistakes[2]))}
          </p>
          <a href="/api/figures/7-1" target="_blank" rel="noreferrer">
            <img src="/api/figures/7-1" alt={t("chart")} />
          </a>
        </Panel>
      ) : (
        <Panel title={t("ordinal")}>
          <Table rows={d.ordinal} keys={["distance", "count", "percentage"]} />
        </Panel>
      )}
      <Panel title={t("by_stage")}>
        <p>{t("stage_detail")}</p>
        <Table
          rows={d.classes.map((row, j) => ({
            ...row,
            stage: list("labels_multiclass")[j],
            success: d.binary[j].success_rate,
            f1_score: row["f1-score"],
          }))}
          keys={[
            "stage",
            "support",
            "precision",
            "recall",
            "f1_score",
            "success",
          ]}
        />
      </Panel>
      <div className="duo">
        <Panel title={t("ci")}>
          <Table
            rows={d.ci.filter((r) => r.task === task)}
            keys={["metric", "estimate", "ci_lower", "ci_upper"]}
          />
        </Panel>
        <Panel title={t("generalization")}>
          <Table
            rows={d.validation
              .filter((r) => r.task === task)
              .map((r) => ({ ...r, test_col: r.test }))}
            keys={["metric", "validation", "test_col", "test_minus_validation"]}
          />
        </Panel>
      </div>
      <Gallery group={7} />
    </>
  );
}
function Robustness() {
  const { t, list, pct } = useText(),
    res = useAPI<{
      metrics: Row[];
      scenarios: Row[];
      stages: Row[];
      ci: Row[];
    }>("robustness");
  const [scenario, set] = useState("blur_strong"),
    [i, change] = useState(1);
  if (!res.data) return <Loading {...res} />;
  const { metrics: ms, scenarios, stages, ci } = res.data,
    names = list("scenario_names"),
    task = tasks[i];
  const value = (k: string, s: string) =>
    Number(ms.find((r) => r.task === k && r.scenario === s)!.accuracy);
  const series = scenarios.map(({ name }, j) => ({
    scenario: names[j],
    binary: value("binary", String(name)),
    multiclass: value("multiclass", String(name)),
  }));
  const grid = scenarios.map(({ name }) =>
    stages
      .filter((r) => r.task === task && r.scenario === name)
      .sort((a, b) => +a.diagnosis - +b.diagnosis)
      .map((r) => +r.accuracy),
  );
  return (
    <>
      <Header title={list("nav")[5]} desc={t("rob_intro")}>
        <select
          aria-label={t("scenario_label")}
          value={scenario}
          onChange={(e) => set(e.target.value)}
        >
          {scenarios.map(({ name }, j) => (
            <option key={name} value={name}>
              {names[j]}
            </option>
          ))}
        </select>
      </Header>
      <div className="duo">
        {tasks.map((k) => (
          <article className="card stat" key={k}>
            <span>
              {t(k)} · {t("accuracy")}
            </span>
            <strong>{pct(value(k, scenario))}</strong>
            <p>
              {t("clean")} · {pct(value(k, "clean"))} / Δ{" "}
              {pct(value(k, scenario) - value(k, "clean"))}
            </p>
          </article>
        ))}
      </div>
      <Panel title={t("exposure")}>
        <Graph rows={series} keys={tasks} axis="scenario" />
        <p className="warning">
          {t("blur")} ·{" "}
          {tasks
            .map((k) => t(k) + " " + pct(value(k, "blur_strong")))
            .join(" / ")}
        </p>
      </Panel>
      <Panel title={t("stability")}>
        <Table
          rows={ms.filter((r) => r.scenario === scenario)}
          keys={[
            "task",
            "accuracy",
            "delta_accuracy",
            "flip_rate",
            "new_errors",
            "corrected_errors",
          ]}
        />
        <p>{t("rate")}</p>
      </Panel>
      <Panel
        title={t("by_stage")}
        action={<Segments active={i} change={change} names={tasks.map(t)} />}
      >
        <Heat
          cols={list("labels_multiclass")}
          labels={names}
          data={grid}
          percent
        />
      </Panel>
      {scenario !== "clean" && (
        <Panel title={t("pair")}>
          <Table
            rows={ci.filter((r) => r.scenario === scenario)}
            keys={["task", "metric", "estimate", "ci_lower", "ci_upper"]}
          />
        </Panel>
      )}
      <p>{t("limits_rob")}</p>
      <Gallery group={9} />
    </>
  );
}
function About() {
  const { list, t } = useText();
  return (
    <>
      <Header
        title={t("aboutTitle")}
        desc="Intelligent Retinal Image Analysis"
      />
      <div className="duo">
        {[Cpu, BookOpen, Layers, ScanEye, ShieldCheck, Info].map((Icon, i) => (
          <article
            key={i}
            className={"card feature " + (i === 0 ? "darkPanel" : "")}
          >
            <Icon />
            <h2>{list("about")[i]}</h2>
            <p>{t("p" + i)}</p>
            {i === 2 && <p className="warning">{t("provisional")}</p>}
          </article>
        ))}
      </div>
    </>
  );
}
export default function Research({ page }: { page: number }) {
  return page === 3 ? (
    <Comparison />
  ) : page === 4 ? (
    <Performance />
  ) : page === 5 ? (
    <Robustness />
  ) : (
    <About />
  );
}
