import { useEffect, useRef, useState } from "react";
import { analyze, type Entry, type Source, tasks } from "./api";
import { translate, format, type Lang } from "./i18n";
function release(entry: Entry) {
  if (entry.original.startsWith("blob:")) URL.revokeObjectURL(entry.original);
}
export function useSession() {
  const [current, set] = useState<Entry>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [history, setHistory] = useState<Entry[]>([]);
  const operation = useRef<AbortController | null>(null),
    entries = useRef<Entry[]>([]);
  const initial = useRef(true);
  function reset() {
    initial.current = false;
    operation.current?.abort();
    entries.current.forEach(release);
    entries.current = [];
    set(undefined);
    setHistory([]);
    setBusy(false);
    setError("");
  }
  useEffect(
    () => () => {
      operation.current?.abort();
      entries.current.forEach(release);
      initial.current = true;
    },
    [],
  );
  async function run(source: Source) {
    initial.current = false;
    operation.current?.abort();
    const controller = new AbortController();
    operation.current = controller;
    setBusy(true);
    setError("");
    set(undefined);
    try {
      const entry = await analyze(source, controller.signal);
      if (controller.signal.aborted) {
        release(entry);
        return;
      }
      const all = [entry, ...entries.current];
      all.slice(4).forEach(release);
      entries.current = all.slice(0, 4);
      setHistory(entries.current);
      set(entry);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          e instanceof Error && ["invalid", "busy"].includes(e.message)
            ? e.message
            : "serve",
        );
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  function select(entry: Entry) {
    operation.current?.abort();
    setBusy(false);
    setError("");
    set(entry);
  }
  return { current, busy, error, history, run, select, reset, initial };
}
export type Session = ReturnType<typeof useSession>;
export function summary(entry: Entry, lang: Lang) {
  const t = (key: string) => translate(lang, key);
  const r = entry.result;
  return [
    "RetinaAI · ResNet50 · CPU FP32",
    t("disclaimer"),
    t("note"),
    r.source === "external" ? t("provisional") : t("sample") + " · " + r.source,
    r.size.join(" × ") + " px · " + entry.format,
    t("timing") + " · " + format(lang, r.milliseconds, false, 1) + " ms",
    t(Boolean(r.labels[0]) === Boolean(r.labels[1]) ? "agree" : "discord"),
    ...tasks.flatMap((task, i) => {
      const labels = t("labels_" + task).split(";");
      return [
        "",
        t(task) + " · " + labels[r.labels[i]],
        ...labels.map(
          (l, j) => l + "   " + format(lang, r.scores[i][j], true, 4),
        ),
      ];
    }),
  ].join("\n");
}
