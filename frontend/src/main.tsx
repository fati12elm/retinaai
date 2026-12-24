import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig, motion, useReducedMotion } from "motion/react";
import {
  Info,
  Menu,
  Moon,
  Sun,
  X,
  Globe2,
  House,
  ScanEye,
  Layers,
  ChartNoAxesColumn,
  Activity,
  SlidersHorizontal,
  BookOpen,
} from "lucide-react";
import "@fontsource-variable/manrope/index.css";
import "./styles.css";
import { Language, useText, type Lang } from "./i18n";
import { Button, Disclaimer, href, Loading, Modal, routes } from "./common";
import Home from "./Home";
import Analyze from "./Analyze";
import { useSession } from "./session";
const Research = lazy(() => import("./Research"));
const navIcons = [
  House,
  ScanEye,
  Layers,
  ChartNoAxesColumn,
  Activity,
  SlidersHorizontal,
  BookOpen,
];
const index = () =>
  Math.max(
    0,
    routes.findIndex((_, i) => href(i) === location.hash),
  );
function Brand() {
  return (
    <a href={href(0)} className="brand">
      <img src="/mark.svg" alt="" />
      RetinaAI
    </a>
  );
}
function Shell({ toggleLang }: { toggleLang: () => void }) {
  const { t, lang, list } = useText(),
    s = useSession(),
    reduce = useReducedMotion();
  const [page, setPage] = useState(index),
    [menu, setMenu] = useState(false),
    [info, setInfo] = useState(false);
  const [dark, setDark] = useState(
    () => localStorage.getItem("theme") === "dark",
  );
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem("lang", lang);
    document.title = "RetinaAI · " + list("nav")[page];
  }, [lang, page]);
  useEffect(() => {
    function route() {
      setPage(index());
      setMenu(false);
      setInfo(false);
      window.scrollTo(0, 0);
    }
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") setMenu(false);
    }
    window.addEventListener("hashchange", route);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("hashchange", route);
      window.removeEventListener("keydown", esc);
    };
  }, []);
  return (
    <>
      <header className="top">
        <Brand />
        <nav className={menu ? "open" : ""}>
          {list("nav").map((name, i) => {
            const Icon = navIcons[i];
            return (
              <a
                key={i}
                href={href(i)}
                onClick={() => setMenu(false)}
                aria-current={i === page ? "page" : undefined}
              >
                {i === page && (
                  <motion.span
                    className="active-tab"
                    layoutId="active-tab"
                    transition={{ duration: reduce ? 0 : 0.25 }}
                  />
                )}
                <span className="nav-label">
                  <Icon size={16} />
                  {name}
                </span>
              </a>
            );
          })}
        </nav>
        <div className="controls">
          <Button
            variant="ghost"
            size="sm"
            className="language"
            title={t("language")}
            onClick={toggleLang}
          >
            <Globe2 />
            {lang.toUpperCase()}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("theme")}
            aria-pressed={dark}
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun /> : <Moon />}
          </Button>
          <Button
            variant="ghost"
            className="product-info"
            size="icon"
            aria-label={list("nav")[6]}
            onClick={() => setInfo(true)}
          >
            <Info />
          </Button>
          <Button
            className="hamburger"
            variant="ghost"
            size="icon"
            aria-expanded={menu}
            aria-label={t("menu")}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </Button>
        </div>
      </header>
      {info && (
        <Modal title="RetinaAI" onClose={() => setInfo(false)}>
          <p>Intelligent Retinal Image Analysis</p>
          <p>{t("p0")}</p>
          <Disclaimer />
          <a
            className="btn solid regular"
            onClick={() => setInfo(false)}
            href={href(6)}
          >
            {t("terms")}
          </a>
        </Modal>
      )}
      <motion.main
        key={page}
        onClick={() => setMenu(false)}
        initial={reduce ? false : { opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        <Suspense fallback={<Loading />}>
          {page === 0 ? (
            <Home />
          ) : page < 3 ? (
            <Analyze session={s} explain={page === 2} />
          ) : (
            <Research page={page} />
          )}
        </Suspense>
        <Disclaimer />
      </motion.main>
      <footer>
        <Brand />
        <div className="actions">
          {[1, 2, 4, 5, 6].map((i) => (
            <a key={i} href={href(i)}>
              {i === 6 ? t("terms") : list("nav")[i]}
            </a>
          ))}
        </div>
      </footer>
    </>
  );
}
function App() {
  const [lang, setLang] = useState<Lang>(
    localStorage.getItem("lang") === "en" ? "en" : "fr",
  );
  return (
    <MotionConfig reducedMotion="user">
      <Language.Provider value={lang}>
        <Shell toggleLang={() => setLang(lang === "fr" ? "en" : "fr")} />
      </Language.Provider>
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
