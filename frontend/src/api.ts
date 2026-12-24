import { useEffect, useState } from "react";
export type Source = string | File;
export type Result = {
  source: string;
  raw: string;
  size: [number, number];
  scores: [number[], number[]];
  labels: [number, number];
  milliseconds: number;
  maps: (string | null)[];
};
export type Entry = {
  result: Result;
  original: string;
  format: string;
  id: number;
};
export type Model = {
  architecture: string;
  threshold: number;
  precision: string;
  device: string;
  demos: string[];
  preprocessing: string;
};
export type Row = Record<string, number | string>;
export type Task = "binary" | "multiclass";
export const tasks: Task[] = ["binary", "multiclass"];
export type PerformanceData = {
  metrics: Record<Task, Record<string, number>>;
  matrices: Record<Task, number[][]>;
  classes: Row[];
  binary: Row[];
  ordinal: Row[];
  validation: Row[];
  ci: Row[];
};
export const demoURL = (code: string, mode = "input") =>
  "/api/demos/" + code + "?view=" + mode;
export function validate(file: File) {
  const ext = file.name.toLowerCase().split(".").pop();
  if (
    !ext ||
    !["jpg", "jpeg", "png"].includes(ext) ||
    file.size === 0 ||
    file.size > 15 * 1024 * 1024 ||
    !file.name.includes(".")
  )
    throw Error("invalid");
  return ext;
}
export async function analyze(
  source: Source,
  signal: AbortSignal,
): Promise<Entry> {
  const demo = typeof source === "string";
  const ext = demo ? "png" : validate(source);
  const response = await fetch(
    "/api/gradcam?" +
      (demo ? "demo=" + encodeURIComponent(source) : "ext=" + ext),
    {
      method: "POST",
      signal,
      body: demo ? undefined : source,
      headers: demo
        ? {}
        : { "Content-Type": ext === "png" ? "image/png" : "image/jpeg" },
    },
  );
  if (!response.ok)
    throw Error(
      response.status === 429
        ? "busy"
        : response.status >= 500
          ? "serve"
          : "invalid",
    );
  const result: Result = await response.json();
  signal.throwIfAborted();
  return {
    result,
    id: Date.now(),
    format: ext.toUpperCase(),
    original: demo ? demoURL(source) : URL.createObjectURL(source),
  };
}
export function useAPI<T>(path: string) {
  const [data, setData] = useState<T>(),
    [error, setError] = useState(false),
    [version, setVersion] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    setError(false);
    fetch("/api/" + path, { signal: c.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((v) => {
        if (!c.signal.aborted) setData(v);
      })
      .catch(() => {
        if (!c.signal.aborted) setError(true);
      });
    return () => c.abort();
  }, [path, version]);
  return { data, error, retry: () => setVersion((v) => v + 1) };
}
export function download(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}
