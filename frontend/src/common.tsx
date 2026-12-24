import { useEffect, useState, type ReactNode } from "react";
import { animate, motion, useReducedMotion } from "motion/react";
import {
  Activity,
  ArrowUpRight,
  ChartNoAxesCombined,
  CircleDot,
  Layers3,
  RotateCw,
  ShieldCheck,
  X,
} from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "./components/ui/button";
import { useText } from "./i18n";
import { type PerformanceData } from "./api";
export { Button };
export const routes = [
  "",
  "analysis",
  "explain",
  "compare",
  "performance",
  "robustness",
  "about",
];
export const href = (n: number) => "#/" + routes[n];
export function Link({
  to,
  children,
  variant = "primary",
}: {
  to: number;
  children: ReactNode;
  variant?: string;
}) {
  return (
    <a className={"btn regular " + variant} href={href(to)}>
      {children}
      <ArrowUpRight size={18} />
    </a>
  );
}
export function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const { t } = useText();
  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="backdrop" />
        <Dialog.Content className="dialog" aria-describedby={undefined}>
          <div className="line">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button size="icon" variant="ghost" aria-label={t("close")}>
                <X />
              </Button>
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Header({
  title,
  desc,
  children,
}: {
  title: string;
  desc?: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-header line">
      <div>
        <h1>{title}</h1>
        {desc && <p>{desc}</p>}
      </div>
      {children}
    </div>
  );
}
export function Loading({
  error = false,
  retry,
}: {
  error?: boolean;
  retry?: () => void;
}) {
  const { t } = useText();
  return error ? (
    <div role="alert" className="warning">
      {t("serve")}{" "}
      <Button size="sm" onClick={retry}>
        <RotateCw />
        {t("retry")}
      </Button>
    </div>
  ) : (
    <div className="skeleton" role="status" aria-label={t("wait")} />
  );
}
export function Reveal({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.section
      className={className}
      initial={reduced ? false : { opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "80px" }}
      transition={{ duration: 0.3 }}
    >
      {children}
    </motion.section>
  );
}
export function Disclaimer() {
  const { t } = useText();
  return (
    <aside className="disclaimer">
      <ShieldCheck size={18} />
      {t("disclaimer")}
    </aside>
  );
}
export function Segments({
  names,
  active,
  change,
}: {
  names: string[];
  active: number;
  change: (i: number) => void;
}) {
  return (
    <div className="seg">
      {names.map((name, i) => (
        <button
          key={name}
          aria-pressed={active === i}
          onClick={() => change(i)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
function Counter({ value, percent }: { value: number; percent: boolean }) {
  const [v, set] = useState(value),
    reduced = useReducedMotion(),
    { pct, num } = useText();
  useEffect(() => {
    if (reduced) {
      set(value);
      return;
    }
    const c = animate(0, value, { duration: 0.45, onUpdate: set });
    return () => c.stop();
  }, [value, reduced]);
  return <strong>{percent ? pct(v) : num(v)}</strong>;
}
export function Kpis({ data }: { data: PerformanceData }) {
  const { list } = useText(),
    { binary: b, multiclass: m } = data.metrics;
  return (
    <div className="kpis">
      {[b.accuracy, b.roc_auc, m.accuracy, m.qwk].map((x, i) => {
        const Icon = [CircleDot, Activity, Layers3, ChartNoAxesCombined][i];
        return (
          <article key={i} className="card stat">
            <div className="line">
              <span>{list("captions")[i]}</span>
              <Icon />
            </div>
            <Counter value={x} percent={i % 2 === 0} />
          </article>
        );
      })}
    </div>
  );
}
export function Gallery({ group }: { group: number }) {
  const { t, list } = useText(),
    [i, set] = useState(0),
    options = list("fig" + group),
    url = "/api/figures/" + group + "-" + (group === 8 ? i : i + 1);
  return (
    <details className="card archive">
      <summary>{t("figure")}</summary>
      <select
        aria-label={t("figure")}
        value={i}
        onChange={(e) => set(Number(e.target.value))}
      >
        {options.map((o, j) => (
          <option key={o} value={j}>
            {o}
          </option>
        ))}
      </select>
      <a target="_blank" rel="noreferrer" href={url}>
        <img loading="lazy" src={url} alt={options[i]} />
      </a>
    </details>
  );
}
