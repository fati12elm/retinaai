import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ScanEye,
  ShieldCheck,
  Layers,
  ImagePlus,
  Aperture,
  Activity,
} from "lucide-react";
import { motion } from "motion/react";
import { demoURL, useAPI, type PerformanceData } from "./api";
import { href, Reveal, Link, Kpis, Loading, Segments } from "./common";
import { useText } from "./i18n";
const code = "6b66b0e86f7e";
function Scope() {
  const { t } = useText(),
    [active, set] = useState(0);
  return (
    <div className="scope">
      <div className="orbit">
        <div className="planet">
          <motion.img
            key={active}
            initial={{ opacity: 0.3 }}
            animate={{ opacity: 1 }}
            src={demoURL(code, active ? "overlay" : "input")}
            alt={"APTOS 2019 · " + code}
          />
        </div>
        <svg viewBox="0 0 400 400" fill="none" aria-hidden="true">
          <circle cx="200" cy="200" r="194" stroke="#fff" opacity=".14" />
          <circle
            cx="200"
            cy="200"
            r="177"
            stroke="#fff"
            opacity=".35"
            strokeWidth="6"
            strokeDasharray="1 5.18"
          />
          <circle cx="200" cy="200" r="168" stroke="#fff" opacity=".3" />
          <path
            stroke="#83ddb0"
            strokeWidth="2"
            d="M6 200a194 194 0 0 1 70-149 M394 200a194 194 0 0 1-70 149"
          />
          {[0, 90, 180, 270].map((d) => (
            <path
              key={d}
              transform={"rotate(" + d + " 200 200)"}
              d="M200 1v18"
              stroke="white"
            />
          ))}
          <g stroke="white" strokeOpacity=".65">
            <circle cx="126" cy="206" r="22" />
            <circle cx="126" cy="206" r="15" strokeDasharray="2 4" />
            <path d="M104 206H66l-54 54h-35M261 124l51-51h95" />
          </g>
          <circle cx="261" cy="124" r="4" fill="#83ddb0" />
          <circle cx="261" cy="124" r="10" stroke="white" opacity=".6" />
          <circle cx="-23" cy="260" r="3" fill="#83ddb0" />
          <circle cx="407" cy="73" r="3" fill="#83ddb0" />
        </svg>
      </div>
      <Segments
        names={[t("originalView"), "Grad-CAM"]}
        active={active}
        change={set}
      />
    </div>
  );
}
export default function Home() {
  const { t, list } = useText(),
    perf = useAPI<PerformanceData>("performance");
  return (
    <>
      <section className="hero darkPanel">
        <div className="hero-copy">
          <div className="signature">
            <ScanEye size={21} />
            Intelligent Retinal Image Analysis
          </div>
          <h1>
            {t("title")} <em>{t("accent")}</em>
          </h1>
          <p>{t("intro")}</p>
          <div className="actions">
            <a className="btn regular primary" href={href(1)}>
              {t("begin")}
              <ArrowRight size={18} />
            </a>
            <a className="link" href={href(4)}>
              {t("explore")}
              <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
        <Scope />
      </section>
      <Reveal>
        <div className="section-title line">
          <h2>{t("overview")}</h2>
          <span>{t("source")}</span>
        </div>
        {perf.data ? <Kpis data={perf.data} /> : <Loading {...perf} />}
      </Reveal>
      <Reveal>
        <div className="section-title">
          <h2>{t("works")}</h2>
        </div>
        <div className="trio">
          {[ImagePlus, Layers, Aperture].map((Icon, i) => (
            <a key={i} className="card feature" href={href(i === 2 ? 2 : 1)}>
              <div className="line">
                <Icon />
                <ArrowUpRight />
              </div>
              <h3>{list("steps")[i]}</h3>
              <p>{[t("features").split(";")[0], t("explain"), t("cam")][i]}</p>
            </a>
          ))}
        </div>
      </Reveal>
      <Reveal className="duo">
        <article className="card darkPanel">
          <Activity />
          <h2>{t("nav").split(";")[5]}</h2>
          <p>{t("p3")}</p>
          <Link to={5}>{t("exposure")}</Link>
        </article>
        <article className="card">
          <ShieldCheck />
          <h2>{t("privacy")}</h2>
          <p>{t("p4")}</p>
          <Link to={6} variant="solid">
            {t("terms")}
          </Link>
        </article>
      </Reveal>
    </>
  );
}
