import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ScanEye,
  Activity,
  Timer,
  Download,
  RotateCcw,
  Upload,
  Layers,
  Info,
  ImageIcon,
  Cpu,
  History,
  ChartColumn,
} from "lucide-react";
import { useText } from "./i18n";
import { Button, Header, Segments, Link, Gallery, Loading } from "./common";
import { Viewer } from "./Viewer";
import { summary, type Session } from "./session";
import {
  download,
  tasks,
  useAPI,
  type Result,
  type Row,
  type Model,
  type Entry,
} from "./api";

function Gauge({ score }: { score: number }) {
  const { pct, t } = useText();
  return (
    <div className="dial">
      <svg viewBox="0 0 320 148" aria-hidden="true">
        {Array.from({ length: 59 }, (_, n) => (
          <motion.path
            key={n}
            d="M160 6v22"
            strokeLinecap="round"
            strokeWidth="4.4"
            stroke={n < Math.round(score * 59) ? "#83ddb0" : "#39403d"}
            transform={"rotate(" + (n - 29) * 2.7 + " 160 158)"}
            initial={{ opacity: 0.2 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.13, delay: n * 0.004 }}
          />
        ))}
        <path d="M39 138 A123 123 0 0 1 281 138" fill="none" stroke="#3c463f" />
      </svg>
      <div>
        <strong>{pct(score, 2)}</strong>
        <small>
          {t("score")} · {t("stage")}
        </small>
      </div>
    </div>
  );
}
function Bars({ r, i }: { r: Result; i: number }) {
  const { list, pct } = useText(),
    [selected, set] = useState(-1);
  return (
    <div className="bars">
      {list("labels_" + tasks[i]).map((label, j) => (
        <button
          key={label}
          type="button"
          aria-pressed={selected === j}
          title={pct(r.scores[i][j], 5)}
          onClick={() => set(selected === j ? -1 : j)}
        >
          <span>{label}</span>
          <span className="rail">
            <motion.i
              className={r.labels[i] === j ? "winner" : ""}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              style={{ width: r.scores[i][j] * 100 + "%" }}
            />
          </span>
          <b>{pct(r.scores[i][j], selected === j ? 4 : 1)}</b>
        </button>
      ))}
    </div>
  );
}
function Results({ s }: { s: Session }) {
  const { t, list, num, pct } = useText(),
    r = s.current?.result;
  return (
    <section className="darkPanel results">
      <div className="line">
        <h2>
          <Activity />
          {t("results")}
        </h2>
        {r && (
          <span className="chip">
            <Timer />
            {num(r.milliseconds, 1)} ms
          </span>
        )}
      </div>
      {s.busy ? (
        <Loading />
      ) : !r ? (
        <p>{t("emptyAnalysis")}</p>
      ) : (
        <>
          <div className="pair">
            {tasks.map((task, i) => (
              <div key={task}>
                <small>{t(i ? "staging" : "detection")}</small>
                <h3>
                  {i === 1 && r.labels[1] + " · "}
                  {list("labels_" + task)[r.labels[i]]}
                </h3>
                <small>
                  {i ? t("score") : t("scoreRD")} ·{" "}
                  {pct(r.scores[i][i ? r.labels[1] : 1])}
                </small>
              </div>
            ))}
          </div>
          <Gauge score={r.scores[1][r.labels[1]]} />
          <Bars r={r} i={1} />
          <small className="note">{t("note")}</small>
        </>
      )}
    </section>
  );
}
function DownloadSummary({ entry }: { entry: Entry }) {
  const { lang, t } = useText();
  return (
    <Button
      variant="outline"
      onClick={() =>
        download(
          "data:text/plain;charset=utf-8," +
            encodeURIComponent(summary(entry, lang)),
          "RetinaAI.txt",
        )
      }
    >
      <Download />
      {t("summaryLabel")}
    </Button>
  );
}
function Details({ s, model }: { s: Session; model: Model }) {
  const { list, t, pct, num } = useText(),
    [which, setWhich] = useState(0);
  const entry = s.current!,
    r = entry.result;
  const discord = !!r.labels[0] !== !!r.labels[1];
  return (
    <>
      <div className="details">
        {tasks.map((key, i) => (
          <article className="card mini" key={key}>
            <h3>
              {i ? <Layers /> : <ScanEye />}
              {t(i ? "staging" : "detection")}
            </h3>
            <h2>{list("labels_" + key)[r.labels[i]]}</h2>
            <p>
              {t("score")} · {pct(r.scores[i][r.labels[i]], 4)}
            </p>
            <div className="mini-bars">
              {r.scores[i].map((value, j) => (
                <div
                  key={j}
                  title={list("labels_" + key)[j] + " · " + pct(value, 4)}
                >
                  <motion.b
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    style={{ width: value * 100 + "%" }}
                  />
                </div>
              ))}
            </div>
          </article>
        ))}
        <article className="card distribution">
          <h3>
            <ChartColumn />
            {t("probs")}
          </h3>
          <Segments names={tasks.map(t)} active={which} change={setWhich} />
          <Bars r={r} i={which} />
        </article>
        <article className="card">
          <h3>
            <ImageIcon />
            {t("tech")}
          </h3>
          <dl>
            {[
              [
                t("origin"),
                r.source === "external" ? t("external") : "APTOS · " + r.source,
              ],
              [t("dims"), r.size.join(" × ") + " px"],
              ["Format", entry.format + " · RGB"],
              [t("resolution"), "224 × 224 · RAW"],
            ].map(([a, b]) => (
              <div key={a}>
                <dt>{a}</dt>
                <dd>{b}</dd>
              </div>
            ))}
          </dl>
        </article>
        <article className="card">
          <h3>
            <Cpu />
            {t("processing")}
          </h3>
          <dl>
            {[
              [t("arch"), model.architecture],
              [t("mode"), model.device + " · " + model.precision],
              [t("threshold"), num(model.threshold, 1)],
              [t("timing"), num(r.milliseconds, 2) + " ms"],
            ].map(([a, b]) => (
              <div key={a}>
                <dt>{a}</dt>
                <dd>{b}</dd>
              </div>
            ))}
          </dl>
        </article>
        <article className="card history-card">
          <h3>
            <History />
            {t("history")}
          </h3>
          {s.history.map((item) => (
            <button
              className="history"
              key={item.id}
              aria-pressed={entry === item}
              onClick={() => s.select(item)}
            >
              <img src={item.result.raw} alt="" />
              {item.result.source === "external"
                ? t("external")
                : item.result.source}
              <time>{new Date(item.id).toLocaleTimeString()}</time>
            </button>
          ))}
          <small>{t("deleteSession")}</small>
        </article>
        <section className="card guidance">
          <h2>
            <Info />
            {t("read")}
          </h2>
          <p className={discord ? "warning" : ""}>
            {t(discord ? "discord" : "agree")} {t("explain")}
          </p>
          <div className="actions">
            <Link to={2} variant="solid">
              {t("action")}
            </Link>
            <Link to={3} variant="outline-btn">
              {t("modelCompare")}
            </Link>
            <DownloadSummary entry={entry} />
            <Link to={6} variant="outline-btn">
              {t("limitsLink")}
            </Link>
            <Button variant="ghost" onClick={s.reset}>
              <RotateCcw />
              {t("clear")}
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}
function Explanations({ entry }: { entry?: Entry }) {
  const { t, list, pct } = useText(),
    atlas = useAPI<Row[]>("atlas"),
    [index, set] = useState(0);
  const row = atlas.data?.[index];
  return (
    <>
      <div className="duo">
        <article className="card">
          <h3>{t("imgCompare")}</h3>
          {entry &&
            tasks.map((task, i) => (
              <div className="cam-row" key={task}>
                {entry.result.maps[i] ? (
                  <img alt={t(task)} src={entry.result.maps[i]!} />
                ) : (
                  <span>{t("flat")}</span>
                )}
                <div>
                  <small>{t(task)}</small>
                  <h3>
                    {list("labels_" + task)[entry.result.labels[i]]} ·{" "}
                    {pct(entry.result.scores[i][entry.result.labels[i]])}
                  </h3>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!entry.result.maps[i]}
                    onClick={() =>
                      download(
                        entry.result.maps[i]!,
                        "RetinaAI-" + task + ".png",
                      )
                    }
                  >
                    <Download />
                    {t("heat")}
                  </Button>
                </div>
              </div>
            ))}
        </article>
        <article className="card">
          <h3>Grad-CAM · layer4[-1]</h3>
          <p>{t("cam")}</p>
          <p>{t("caution")}</p>
          <p>{t("note")}</p>
        </article>
      </div>
      <section className="card">
        <div className="line">
          <h2>{t("atlas")}</h2>
          {row && (
            <select
              aria-label={t("case")}
              value={index}
              onChange={(ev) => set(+ev.target.value)}
            >
              {atlas.data!.map((v, i) => (
                <option key={i} value={i}>
                  {i + 1} · {t(String(v.task))} · {v.id_code}
                </option>
              ))}
            </select>
          )}
        </div>
        {row ? (
          <>
            <p>{t("cases")}</p>
            <p>
              {t("truth")} · {list("labels_multiclass")[+row.diagnosis]} /{" "}
              {t("target")} · {list("labels_" + row.task)[+row.target_class]}
            </p>
            <div className="trio">
              {["image", "colored_heatmap", "overlay"].map((kind, i) => (
                <figure key={kind}>
                  <img
                    className="atlas"
                    src={"/api/atlas/" + index + "/" + kind}
                    alt={t(["input", "heat", "overlay"][i])}
                  />
                  <figcaption>{t(["input", "heat", "overlay"][i])}</figcaption>
                </figure>
              ))}
            </div>
          </>
        ) : (
          <Loading {...atlas} />
        )}
      </section>
      <Gallery group={8} />
    </>
  );
}
export default function Analyze({
  session: s,
  explain,
}: {
  session: Session;
  explain: boolean;
}) {
  const { t } = useText(),
    models = useAPI<Model>("models"),
    file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (models.data && s.initial.current) s.run(models.data.demos[1]);
  }, [models.data, s]);
  if (!models.data) return <Loading {...models} />;
  return (
    <>
      <Header
        title={explain ? t("nav").split(";")[2] + " · Grad-CAM" : t("analysis")}
        desc={explain ? t("caution") : undefined}
      >
        <div className="actions">
          <input
            ref={file}
            className="hidden"
            type="file"
            accept="image/jpeg,image/png"
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              if (f) s.run(f);
              ev.target.value = "";
            }}
          />
          <Button variant="dark" onClick={() => file.current?.click()}>
            <Upload />
            {t("uploadNow")}
          </Button>
          <Button variant="outline" onClick={s.reset}>
            <RotateCcw />
            {t("reset")}
          </Button>
        </div>
      </Header>
      {s.error && (
        <p role="alert" className="warning">
          {t(s.error)}
        </p>
      )}
      <div className={explain ? "explain-grid" : "analysis-grid"}>
        <Viewer session={s} demos={models.data.demos} explain={explain} />
        {!explain && <Results s={s} />}
      </div>
      <div
        className={s.current?.result.source === "external" ? "warning" : "fine"}
      >
        <Info size={17} />
        <span>
          {t("provisional")} {t("private")} {t("limits")}.
        </span>
      </div>
      {explain ? (
        <Explanations entry={s.current} />
      ) : (
        s.current && <Details s={s} model={models.data} />
      )}
    </>
  );
}
