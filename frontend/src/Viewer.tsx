import { useRef, useState, type PointerEvent } from "react";
import {
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Download,
  ScanLine,
  ImagePlus,
} from "lucide-react";
import { Button, Modal, Segments } from "./common";
import { demoURL, download, type Entry, tasks } from "./api";
import { useText } from "./i18n";
import { type Session } from "./session";

export async function renderMap(
  entry: Entry,
  task: number,
  alpha: number,
  split: number,
) {
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.canvas.width = ctx.canvas.height = 224;
  for (const [i, src] of [
    entry.result.raw,
    entry.result.maps[task],
  ].entries()) {
    if (!src) throw Error();
    const img = new Image();
    img.src = src;
    await img.decode();
    if (i) {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.rect(224 * split, 0, 224, 224);
      ctx.clip();
    }
    ctx.drawImage(img, 0, 0);
  }
  return ctx.canvas.toDataURL("image/png");
}
export function Viewer({
  session,
  demos,
  explain,
}: {
  session: Session;
  demos: string[];
  explain: boolean;
}) {
  const { t, list } = useText(),
    { current: e, busy } = session;
  const [view, setView] = useState(3),
    [alpha, setAlpha] = useState(45),
    [split, setSplit] = useState(50);
  const [zoom, setZoom] = useState(1),
    [task, setTask] = useState(explain ? 1 : 0),
    [full, setFull] = useState(false);
  const [pos, setPos] = useState([0, 0]),
    drag = useRef<number[]>([]),
    [failed, setFailed] = useState(false);
  const transform =
    "translate(" + pos[0] + "px," + pos[1] + "px) scale(" + zoom + ")";
  const heat = e?.result.maps[task],
    raw = e?.result.raw,
    flat = view >= 2 && !heat;
  function reset() {
    setZoom(1);
    setPos([0, 0]);
  }
  function move(ev: PointerEvent<HTMLDivElement>) {
    if (!ev.currentTarget.hasPointerCapture(ev.pointerId) || zoom === 1) return;
    const { clientWidth, clientHeight } = ev.currentTarget;
    const bound = (Math.min(clientWidth, clientHeight) * (zoom - 1)) / 2;
    setPos(
      [ev.clientX, ev.clientY].map((v, i) =>
        Math.max(-bound, Math.min(bound, v - drag.current[i])),
      ),
    );
  }
  async function save() {
    if (!e) return;
    try {
      const url =
        view === 0
          ? e.original
          : view === 1
            ? raw!
            : view === 2
              ? heat!
              : await renderMap(
                  e,
                  task,
                  alpha / 100,
                  view === 4 ? split / 100 : 0,
                );
      download(
        url,
        "RetinaAI-" +
          tasks[task] +
          "-" +
          ["input", "raw", "gradcam", "overlay", "comparison"][view] +
          "." +
          (view === 0 ? e.format.toLowerCase() : "png"),
      );
    } catch {
      setFailed(true);
    }
  }
  const scope = (
    <div className={"scope-panel darkPanel " + (full ? "large" : "")}>
      <div className="line">
        <h2>
          <ScanLine />
          {t("imaging")}
        </h2>
        <div className="controls">
          <Button
            variant="ghost"
            size="icon"
            disabled={!e || flat}
            title={t("downloadImg")}
            aria-label={t("downloadImg")}
            onClick={save}
          >
            <Download />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={full ? t("close") : t("full")}
            title={full ? t("close") : t("full")}
            onClick={() => {
              reset();
              setFull(!full);
            }}
          >
            {full ? <Minimize2 /> : <Maximize2 />}
          </Button>
        </div>
      </div>
      <Segments
        names={list("views")}
        active={view}
        change={(i) => {
          setView(i);
          reset();
        }}
      />
      {view >= 2 && (
        <div className="line model-pick">
          <Segments active={task} change={setTask} names={tasks.map(t)} />
          {e && (
            <span>{list("labels_" + tasks[task])[e.result.labels[task]]}</span>
          )}
        </div>
      )}
      <div className="imaging-board">
        <div className="thumbs" aria-label={t("chooseDemo")}>
          {demos.map((id, i) => (
            <button
              key={id}
              aria-pressed={id === e?.result.source}
              title={"APTOS · " + id}
              aria-label={"APTOS " + (i + 1)}
              onClick={() => {
                reset();
                session.run(id);
              }}
            >
              <img src={demoURL(id)} alt="" />
            </button>
          ))}
        </div>
        <div
          className="stage"
          style={{
            touchAction: zoom > 1 ? "none" : "pan-y",
            cursor: zoom > 1 ? "grab" : "auto",
          }}
          onPointerDown={(ev) => {
            if (zoom > 1) {
              drag.current = [ev.clientX - pos[0], ev.clientY - pos[1]];
              ev.currentTarget.setPointerCapture(ev.pointerId);
            }
          }}
          onPointerMove={move}
        >
          {busy ? (
            <div role="status" className="loading">
              <span />
              {t("wait")}
            </div>
          ) : !e ? (
            <ImagePlus size={44} />
          ) : flat ? (
            <p>{t("flat")}</p>
          ) : (
            <>
              <div
                className={view === 4 ? "plane split-plane" : "plane"}
                key={e.id + "-" + view + "-" + task}
              >
                <img
                  draggable={false}
                  style={{ transform }}
                  src={view === 0 ? e.original : view === 2 ? heat! : raw}
                  alt={list("views")[view]}
                />
                {view >= 3 && (
                  <div
                    className="over"
                    style={{
                      opacity: alpha / 100,
                      clipPath:
                        view === 4 ? "inset(0 0 0 " + split + "%)" : undefined,
                    }}
                  >
                    <img
                      draggable={false}
                      alt=""
                      src={heat!}
                      style={{ transform }}
                    />
                  </div>
                )}
                {view === 4 && (
                  <i className="divider" style={{ left: split + "%" }} />
                )}
              </div>
              <span className="stage-id">
                {view === 0 ? e.result.size.join(" × ") : "224 × 224"} px
              </span>
            </>
          )}
          {view === 4 && e && !flat && (
            <input
              type="range"
              className="wipe"
              aria-label={t("split")}
              value={split}
              onPointerDown={(ev) => ev.stopPropagation()}
              onChange={(ev) => setSplit(+ev.target.value)}
            />
          )}
          <div className="zoom" onPointerDown={(ev) => ev.stopPropagation()}>
            <button
              aria-label={t("zoom") + " −"}
              disabled={zoom <= 1}
              onClick={() => {
                setZoom(zoom - 0.5);
                setPos([0, 0]);
              }}
            >
              <ZoomOut />
            </button>
            <button aria-label={t("resetZoom")} onClick={reset}>
              {zoom * 100}% <RotateCcw size={12} />
            </button>
            <button
              aria-label={t("zoom") + " +"}
              disabled={zoom >= 5}
              onClick={() => setZoom(zoom + 0.5)}
            >
              <ZoomIn />
            </button>
          </div>
        </div>
        {view >= 2 && e && !flat && (
          <div
            className="vertical-scale"
            aria-label={t("active")}
            title={t("active")}
          >
            <span>1</span>
            <i />
            <span>0</span>
          </div>
        )}
      </div>
      {view >= 2 && e && !flat && (
        <div className="scales">
          <small>{t("active")} · 0 – 1</small>
          {view >= 3 && (
            <label>
              {t("opacity")}
              <input
                type="range"
                value={alpha}
                onChange={(a) => setAlpha(+a.target.value)}
              />
              {alpha}%
            </label>
          )}
        </div>
      )}
      {failed && <p role="alert">{t("error")}</p>}
      <div className="line small">
        <span>{t("chooseDemo")}</span>
        <span>
          {e?.result.source === "external" ? t("external") : e?.result.source}
        </span>
      </div>
    </div>
  );
  return full ? (
    <Modal
      title={t("imaging")}
      onClose={() => {
        reset();
        setFull(false);
      }}
    >
      {scope}
    </Modal>
  ) : (
    scope
  );
}
