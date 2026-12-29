"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  CloudCheck,
  Copy,
  Download,
  FileText,
  Flag,
  History,
  Home,
  Leaf,
  Lightbulb,
  Lock,
  Menu,
  Moon,
  NotebookPen,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  WifiOff,
  X,
} from "lucide-react";
import { localeNames, uiStrings, type Locale } from "@/lib/i18n";
import { deviceCheck, closeReview } from "@/lib/ai/device";
import Panda from "./Panda";
import {
  progressSummary,
  highlightRuns,
  activeTask,
  advance,
  goStage,
  initialProgress,
  levels,
  saveParagraph,
  splitParagraph,
  stages,
  startPractice,
  unlocked,
  updateComponents,
  type Progress,
  type Task,
  type View,
  type Feedback,
} from "@/lib/model";
import { parseBackup, readProgress, writeProgress } from "@/lib/storage";
import { editing, revising } from "@/lib/checklists";
type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
const icons = [Lightbulb, Pencil, BookOpen, Search];
const descriptions = [
  "Gather your ideas",
  "Give your ideas a voice",
  "Make your meaning clear",
  "Polish the little details",
];
const moods = ["thinking", "writing", "reading", "editing"] as const;
export default function WriteStep({
  mode,
}: {
  mode: "local" | "gemini" | "basic";
}) {
  const [p, setP] = useState<Progress>(initialProgress),
    [ready, setReady] = useState(false),
    [save, setSave] = useState("Loading your progress…"),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [online, setOnline] = useState(true),
    [busy, setBusy] = useState(false),
    [questions, setQuestions] = useState<string[]>([]),
    [menu, setMenu] = useState(false),
    [install, setInstall] = useState<InstallEvent | null>(null),
    [preview, setPreview] = useState(false),
    [installHelp, setInstallHelp] = useState(false),
    [deleteId, setDeleteId] = useState<string | null>(null),
    [storageBlocked, setStorageBlocked] = useState(false),
    [otherTab, setOtherTab] = useState(false),
    [theme, setTheme] = useState<"light" | "dark">("light"),
    [locale, setLocale] = useState<Locale>("en");
  const tUI = uiStrings[locale];
  const lastSaved = useRef<Progress | null>(null),
    latest = useRef(p),
    saveQueue = useRef(Promise.resolve()),
    heading = useRef<HTMLHeadingElement>(null),
    channel = useRef<BroadcastChannel | null>(null),
    writer = useRef(crypto.randomUUID()),
    requestId = useRef(0);
  const t = activeTask(p),
    completed = p.tasks.filter((t) => t.complete).length,
    allDone = completed === 4,
    hasProgress = p.tasks.some((t) => t.topic || t.reached >= 0),
    independent = t.number === 4 || t.practice;
  function change(fn: (p: Progress) => Progress) {
    if (storageBlocked || otherTab) return;
    setError("");
    setP((prev) => fn(prev));
  }
  function changeTask(fn: (t: Task) => Task) {
    const proposed = fn(activeTask(latest.current));
    if (proposed.paragraph.length > 12000) {
      setError(
        "Your paragraph can contain up to 12,000 characters. Shorten a component before adding more.",
      );
      return;
    }
    change((prev) => {
      const current = activeTask(prev),
        next = fn(current);
      return current.practice
        ? { ...prev, practice: next }
        : {
            ...prev,
            tasks: prev.tasks.map((item) =>
              item.id === current.id ? next : item,
            ),
          };
    });
  }
  function navigate(view: View) {
    setMenu(false);
    change((prev) => ({ ...prev, view }));
  }
  useEffect(() => {
    let alive = true;
    readProgress()
      .then((saved) => {
        if (!alive) return;
        if (saved) {
          lastSaved.current = saved;
          setP(saved);
        } else lastSaved.current = latest.current;
        setSave("Progress saved");
        setReady(true);
      })
      .catch(() => {
        if (!alive) return;
        setStorageBlocked(true);
        setError(
          "Saved progress could not be opened. Your existing data has not been overwritten. Check browser storage permissions and reload.",
        );
        setReady(true);
      });
    setOnline(navigator.onLine);
    try {
      const savedTheme = localStorage.getItem("writestep-theme");
      if (savedTheme === "dark" || savedTheme === "light") setTheme(savedTheme);
      else if (window.matchMedia?.("(prefers-color-scheme: dark)").matches)
        setTheme("dark");
      const savedLocale = localStorage.getItem("writestep-locale");
      if (savedLocale === "en" || savedLocale === "ar" || savedLocale === "fr")
        setLocale(savedLocale);
    } catch {}
    const connection = () => setOnline(navigator.onLine);
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    const installListener = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", installListener);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker
        .register("/sw.js")
        .catch(() =>
          setNotice(
            "Offline setup was unavailable. Reconnect and reload to try again.",
          ),
        );
    if ("BroadcastChannel" in window) {
      channel.current = new BroadcastChannel("writestep-edit");
      channel.current.onmessage = (e) => {
        if (e.data.writer !== writer.current) setOtherTab(true);
      };
    }
    return () => {
      alive = false;
      window.removeEventListener("online", connection);
      window.removeEventListener("offline", connection);
      window.removeEventListener("beforeinstallprompt", installListener);
      channel.current?.close();
    };
  }, []);
  useEffect(() => {
    latest.current = p;
    if (!ready || storageBlocked || otherTab || lastSaved.current === p) return;
    setSave("Saving…");
    saveQueue.current = saveQueue.current
      .then(() => writeProgress(p))
      .then(() => {
        lastSaved.current = p;
        if (latest.current === p) setSave("Progress saved");
        channel.current?.postMessage({ writer: writer.current });
      })
      .catch(() => {
        setSave("Not saved");
        setError(
          "Your browser could not save this change. Keep this tab open and export a backup.",
        );
      });
  }, [p, ready, storageBlocked, otherTab]);
  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => {
      if (save === "Saving…" || save === "Not saved") {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [save]);
  useEffect(() => {
    if (ready) heading.current?.focus();
    setQuestions([]);
    setError("");
    requestId.current++;
    setBusy(false);
  }, [p.view, p.activeId, t.stage, ready]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (independent) closeReview();
    return () => closeReview();
  }, [independent]);
  async function sync() {
    const response = await fetch("/api/progress", {
      signal: AbortSignal.timeout(10000),
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tasks: progressSummary(latest.current.tasks) }),
    });
    const body = await response.json();
    if (!response.ok) throw Error(body.error);
  }
  async function check() {
    if (independent || t.complete || busy) return;
    if (
      t.stage >= 2 &&
      t.feedback?.stage === t.stage &&
      t.feedback.text === t.paragraph &&
      (mode === "basic"
        ? t.feedback.result.message.startsWith("On-device")
        : !t.feedback.result.message.startsWith("Basic check"))
    ) {
      document.querySelector<HTMLElement>(".feedback")?.focus();
      return;
    }
    if (!online && mode !== "basic") {
      setError(
        "Feedback needs an internet connection. You can keep writing offline.",
      );
      return;
    }
    const id = ++requestId.current,
      taskId = t.id,
      text = t.paragraph,
      stage = t.stage;
    setBusy(true);
    setError("");
    try {
      await saveQueue.current;
      if (mode === "basic") {
        const result = await deviceCheck({
          task: t.number,
          topic: t.topic,
          text: stage === 0 ? "" : text,
          stage:
            stage === 0
              ? "brainstorming"
              : stage === 2
                ? "revising"
                : "editing",
        });
        if (
          requestId.current !== id ||
          activeTask(latest.current).id !== taskId
        )
          return;
        if ("questions" in result) setQuestions(result.questions);
        else {
          changeTask((task) => ({
            ...task,
            feedback: { stage, text, result },
          }));
          requestAnimationFrame(() =>
            document.querySelector<HTMLElement>(".feedback")?.focus(),
          );
        }
        return;
      }
      await sync();
      const response = await fetch("/api/feedback", {
        signal: AbortSignal.timeout(30000),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task: t.number,
          practice: t.practice,
          topic: t.topic,
          paragraph: stage === 0 ? "" : text,
          stage:
            stage === 0
              ? "brainstorming"
              : stage === 2
                ? "revising"
                : "editing",
        }),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error);
      if (requestId.current !== id || activeTask(latest.current).id !== taskId)
        return;
      if (stage === 0) setQuestions(data.questions);
      else {
        changeTask((task) => ({
          ...task,
          feedback: { stage, text, result: data as Feedback },
        }));
        requestAnimationFrame(() =>
          document.querySelector<HTMLElement>(".feedback")?.focus(),
        );
      }
    } catch (e) {
      if (requestId.current === id)
        setError(
          e instanceof Error
            ? e.message
            : "Feedback is unavailable. Your writing is safe.",
        );
    } finally {
      if (requestId.current === id) setBusy(false);
    }
  }
  function next() {
    try {
      const task = advance(t);
      changeTask(() => task);
      if (task.complete) navigate("complete");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function openTask(task: Task) {
    if (!unlocked(p.tasks, task.number)) {
      setError("Complete the previous task first.");
      return;
    }
    change((prev) => ({
      ...prev,
      activeId: task.id,
      view: task.complete ? "complete" : "workspace",
    }));
  }
  function resume() {
    navigate(t.complete ? "complete" : "workspace");
  }
  function practice() {
    try {
      if (p.practice && !p.practice.complete) {
        change((prev) => ({
          ...prev,
          activeId: prev.practice!.id,
          view: "workspace",
        }));
        return;
      }
      change(startPractice);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function restoreBackup(file: File) {
    try {
      if (file.size > 5000000) throw Error();
      const restored = parseBackup(JSON.parse(await file.text()));
      if (
        latest.current.tasks.some((x) => x.topic || x.reached >= 0) ||
        latest.current.library.length
      )
        throw Error();
      if (
        !confirm(
          "Open this backup in this browser? Only use your own file on a private profile.",
        )
      )
        return;
      change(() => restored);
      setNotice("Backup opened. Continue from Home.");
    } catch {
      setError(
        "This backup could not be opened. Choose a valid WriteStep backup under 5 MB in an empty profile.",
      );
    }
  }
  function exportBackup() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(p, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "writestep-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    setNotice("Your progress backup has been downloaded.");
  }
  const button = (
    text: string,
    fn: () => void,
    secondary = false,
    icon: ReactNode = <ArrowRight size={18} />,
  ) => (
    <button className={secondary ? "button secondary" : "button"} onClick={fn}>
      {text}
      {icon}
    </button>
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("writestep-theme", theme);
    } catch {}
  }, [theme]);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    try {
      localStorage.setItem("writestep-locale", locale);
    } catch {}
  }, [locale]);
  if (!ready)
    return (
      <main className="loading">
        <Panda small />
        <p>{tUI.opening}</p>
      </main>
    );
  return (
    <div className="app-shell">
      <a className="skip" href="#main">
        {tUI.skip}
      </a>
      <aside
        className={`sidebar ${menu ? "is-open" : ""}`}
        aria-label="Main navigation"
      >
        <button
          className="brand"
          onClick={() => navigate("home")}
          aria-label={tUI.brandHome}
        >
          <span className="brand-panda">
            <Panda small />
          </span>
          <span>
            WriteStep<span className="brand-dot">.</span>
          </span>
        </button>
        <p className="brand-caption">{tUI.caption}</p>
        <nav>
          {(
            [
              { view: "home", label: tUI.home, icon: Home },
              { view: "pathway", label: tUI.pathway, icon: Flag },
              { view: "library", label: tUI.library, icon: BookOpen },
            ] as const
          ).map(({ view, label, icon: Icon }) => (
            <button
              key={view}
              className={`nav-link ${p.view === view || (view === "pathway" && ["workspace", "complete"].includes(p.view)) ? "active" : ""}`}
              onClick={() => navigate(view)}
            >
              <Icon size={20} />
              {label}
              {view === "library" && p.library.length > 0 && (
                <span className="nav-count">{p.library.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-progress">
          <div className="row">
            <span>{tUI.journey}</span>
            <span>{completed}/4</span>
          </div>
          <div className="progress-track">
            <span style={{ width: `${completed * 25}%` }} />
          </div>
          <p>{allDone ? tUI.journeyDone : tUI.journeyMore}</p>
        </div>
        <div className="sidebar-bottom">
          <div className="companion">
            <Leaf size={22} />
            <p>
              {tUI.growLine1}
              <br />
              <strong>{tUI.growLine2}</strong>
            </p>
          </div>
          <button
            className="nav-link"
            onClick={async () => {
              if (install) {
                await install.prompt();
                const result = await install.userChoice;
                if (result.outcome === "accepted") setInstall(null);
              } else setInstallHelp(true);
            }}
          >
            <Download size={18} />
            {tUI.install}
          </button>
          <details className="demo-links">
            <summary>{tUI.demos}</summary>
            <button onClick={() => navigate("teacher")}>
              {tUI.teacherDemo}
            </button>
            <button onClick={() => navigate("history")}>
              {tUI.historyDemo}
            </button>
          </details>
          <p className="local-note">
            <ShieldCheck size={14} />
            {tUI.localNote}
          </p>
        </div>
      </aside>
      {menu && (
        <button
          className="sidebar-scrim"
          aria-label={tUI.closeNav}
          onClick={() => setMenu(false)}
        />
      )}
      <div className="main-shell">
        <header className="topbar">
          <div className="row">
            <button
              className="icon-button menu-toggle"
              aria-label={tUI.openNav}
              onClick={() => setMenu(true)}
            >
              <Menu />
            </button>
            <span className="breadcrumb">
              {tUI.space} <ChevronRight size={14} />
              <strong>
                {p.view === "workspace"
                  ? t.practice
                    ? tUI.independentPractice
                    : `${tUI.taskLabel} ${t.number}`
                  : p.view === "library"
                    ? tUI.library
                    : p.view === "pathway"
                      ? tUI.learningPathway
                      : p.view === "complete"
                        ? tUI.celebrating
                        : p.view === "teacher"
                          ? tUI.teacherBreadcrumb
                          : p.view === "history"
                            ? tUI.historyBreadcrumb
                            : tUI.welcome}
              </strong>
            </span>
          </div>
          <div className="prefs-bar">
            <select
              className="lang-select"
              aria-label={tUI.language}
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
            >
              {(["en", "ar", "fr"] as const).map((code) => (
                <option key={code} value={code}>
                  {localeNames[code]}
                </option>
              ))}
            </select>
            <button
              className="pref-btn"
              type="button"
              aria-label={theme === "dark" ? tUI.lightMode : tUI.darkMode}
              onClick={() =>
                setTheme((prev) => (prev === "dark" ? "light" : "dark"))
              }
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <span className="save-state" role="status">
              {online ? <CloudCheck size={17} /> : <WifiOff size={17} />}
              <span>
                {online ? save : tUI.offlinePrefix + save.toLowerCase()}
              </span>
            </span>
          </div>
        </header>
        <main
          id="main"
          className={`main-content ${p.view === "workspace" ? "workspace-content" : ""}`}
        >
          {(storageBlocked || otherTab) && (
            <div className="alert" role="alert">
              {otherTab
                ? "Another WriteStep tab is saving progress. This tab is paused to prevent overwriting your work. Close the other tab, then reload this one."
                : "Browser storage needs attention. Reload once storage is available."}
              <button onClick={exportBackup}>Export this tab’s backup</button>
            </div>
          )}
          {p.view === "home" && (
            <>
              <div className="page-intro">
                <span className="pill">
                  <span className="dot" />
                  {allDone ? tUI.heroBadgeDone : tUI.heroBadge}
                </span>
              </div>
              <section className="welcome-hero">
                <div className="hero-copy">
                  <h1 ref={heading} tabIndex={-1}>
                    {allDone ? (
                      tUI.heroTitleDone
                    ) : (
                      <>
                        {tUI.heroTitle1}
                        <br />
                        {tUI.heroTitle2}
                      </>
                    )}
                  </h1>
                  <p className="hero-lead">
                    {allDone ? tUI.heroLeadDone : tUI.heroLead}
                  </p>
                  <div className="hero-actions">
                    {allDone
                      ? button(
                          p.practice && !p.practice.complete
                            ? "Continue Practice"
                            : "Practise Again",
                          practice,
                        )
                      : hasProgress
                        ? button(tUI.continueLearning, resume)
                        : button(tUI.startLearning, () => navigate("pathway"))}
                    {button(
                      tUI.library,
                      () => navigate("library"),
                      true,
                      <BookOpen size={18} />,
                    )}
                  </div>
                  <p className="hero-footnote">
                    <CheckCircle2 size={16} />
                    Saved in this browser. Use a personal profile on shared
                    devices.
                  </p>
                </div>
                <div className="hero-art">
                  <div className="art-orbit" />
                  <span className="art-spark spark-one">✦</span>
                  <span className="art-spark spark-two">✧</span>
                  <div className="hand-note">
                    Let’s grow, together.
                    <svg width="65" height="39" viewBox="0 0 65 39">
                      <path
                        d="M3 3q42-5 44 27m-9-7 10 9 7-12"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                  <div className="hero-panda">
                    <Panda mood={allDone ? "celebrating" : "welcome"} />
                  </div>
                  <div className="floating-note">
                    <Pencil size={16} />
                    <span>Made of your own words</span>
                  </div>
                  <svg
                    className="hero-leaf"
                    viewBox="0 0 100 140"
                    aria-hidden="true"
                  >
                    <path
                      d="M50 135Q50 65 80 10M51 108Q3 97 15 57Q53 63 51 108M60 68Q25 48 39 17Q70 27 60 68M61 86Q97 81 96 43Q63 47 61 86"
                      fill="#80a778"
                      stroke="#5b8559"
                      strokeWidth="2"
                    />
                  </svg>
                </div>
              </section>
              <section className="process-section">
                <div className="section-heading">
                  <div>
                    <h2>A simple process. A stronger writer.</h2>
                    <p>
                      Four familiar steps to turn your ideas into a paragraph.
                    </p>
                  </div>
                  <span className="small-label">
                    You can always take a step back
                  </span>
                </div>
                <div className="process-grid">
                  {stages.map((stage, i) => {
                    const Icon = icons[i];
                    return (
                      <div className="process-step" key={stage}>
                        <span className={`step-icon step-${i}`}>
                          <Icon size={23} />
                        </span>
                        <span className="process-number">0{i + 1}</span>
                        <h3>{stage}</h3>
                        <p>{descriptions[i]}.</p>
                        {i < 3 && (
                          <ChevronRight className="process-arrow" size={18} />
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
              <section className="journey-section">
                <div className="section-heading">
                  <div>
                    <h2>A little less help. A little more you.</h2>
                    <p>
                      Four tasks, with support that gently fades as you grow.
                    </p>
                  </div>
                  <button
                    className="text-button"
                    onClick={() => navigate("pathway")}
                  >
                    Explore your pathway <ArrowRight size={16} />
                  </button>
                </div>
                <TaskCards tasks={p.tasks} open={openTask} />
              </section>
              <div className="promise-strip">
                <span>
                  <ShieldCheck size={18} />
                  You are always the author
                </span>
                <span>
                  <NotebookPen size={18} />
                  Feedback, never ready-made answers
                </span>
                <span>
                  <Leaf size={18} />
                  Progress at your own pace
                </span>
              </div>
            </>
          )}
          {p.view === "pathway" && (
            <>
              <div className="page-heading">
                <span className="pill">Your learning journey</span>
                <h1 ref={heading} tabIndex={-1}>
                  Find your independent voice.
                </h1>
                <p>
                  Each task takes you through the same four writing stages.
                  <br />
                  As your confidence grows, the guidance gently steps back.
                </p>
              </div>
              <div className="pathway-banner">
                <div>
                  <h2>
                    {allDone
                      ? "You’ve completed all four tasks."
                      : `${completed} of 4 tasks completed`}
                  </h2>
                  <p>
                    {allDone
                      ? "Your pathway is complete. Your writing journey continues."
                      : "Your next step is right here. There’s no rush."}
                  </p>
                  <div className="progress-track">
                    <span style={{ width: `${completed * 25}%` }} />
                  </div>
                </div>
                <Panda mood={allDone ? "celebrating" : "confident"} small />
              </div>
              <TaskCards tasks={p.tasks} open={openTask} expanded />
              {allDone && (
                <div className="actions">
                  {button(
                    p.practice && !p.practice.complete
                      ? "Continue Practice"
                      : "Practise Again",
                    practice,
                  )}
                </div>
              )}
              <div className="gentle-note">
                <History size={22} />
                <div>
                  <strong>Writing isn’t a straight line.</strong>
                  <p>
                    Return to your notes, revisit a draft, or rethink an idea.
                    Your work stays with you at every step.
                  </p>
                </div>
              </div>
            </>
          )}
          {p.view === "workspace" && (
            <>
              <div className="workspace-heading" lang="en" dir="ltr">
                <div>
                  <span className="pill">
                    {t.practice
                      ? "Independent practice"
                      : `Task ${t.number} of 4`}
                    <span className="pill-divider" />
                    {levels[t.number - 1]}
                  </span>
                  <h1 ref={heading} tabIndex={-1}>
                    {t.stage < 0
                      ? "What would you like to write about?"
                      : stages[t.stage]}
                  </h1>
                  <p>
                    {t.stage < 0
                      ? "Start with something that matters to you."
                      : t.stage === 0
                        ? independent
                          ? "Your brainstorming workspace."
                          : "Make room for your ideas. A few words or a short note is enough."
                        : t.stage === 1
                          ? independent
                            ? "Your paragraph-writing workspace."
                            : "Your ideas are ready. Bring them together in your own words."
                          : t.stage === 2
                            ? "Read your paragraph again. Focus on ideas and how they are organized."
                            : "Read your paragraph carefully. Focus on language accuracy and writing conventions."}
                  </p>
                </div>
                <Panda
                  mood={
                    t.stage < 0
                      ? "thinking"
                      : t.stage >= 2
                        ? "reading"
                        : moods[t.stage]
                  }
                  small
                />
              </div>
              {t.stage >= 0 && (
                <nav className="stage-nav" aria-label="Writing stages">
                  {stages.map((stage, i) => {
                    const Icon = icons[i];
                    return (
                      <button
                        key={stage}
                        disabled={i > t.reached}
                        aria-current={i === t.stage ? "step" : undefined}
                        onClick={() => changeTask((task) => goStage(task, i))}
                      >
                        <span>
                          {t.done.includes(i) ? (
                            <Check size={18} />
                          ) : (
                            <Icon size={18} />
                          )}
                        </span>
                        <strong>{stage}</strong>
                        {i > t.reached && <Lock size={12} />}
                      </button>
                    );
                  })}
                </nav>
              )}
              {t.stage < 0 ? (
                <section className="topic-layout">
                  <div className="paper topic-paper">
                    <span className="section-icon">
                      <Pencil size={24} />
                    </span>
                    <h2>Choose a Topic</h2>
                    <p>
                      A phrase or a complete sentence — the choice is yours.
                    </p>
                    <label htmlFor="topic">My topic</label>
                    <input
                      id="topic"
                      maxLength={240}
                      value={t.topic}
                      placeholder="What’s on your mind?"
                      onChange={(e) =>
                        changeTask((task) => ({
                          ...task,
                          topic: e.target.value,
                          feedback: undefined,
                        }))
                      }
                      autoComplete="off"
                    />
                    <span className="field-count">{t.topic.length}/240</span>
                    <div className="topic-examples">
                      <strong>A topic can look like…</strong>
                      <p>My favourite hobby</p>
                      <p>The importance of reading</p>
                      <p>Why learning English is important</p>
                    </div>
                    <div className="actions">
                      {button("Start Brainstorming", next)}
                    </div>
                  </div>
                  <aside className="topic-aside">
                    <Panda mood="thinking" />
                    <h3>Your perspective matters.</h3>
                    <p>
                      Choose your own topic. You don’t need the perfect idea to
                      begin.
                    </p>
                  </aside>
                </section>
              ) : (
                <>
                  <div className="topic-bar">
                    <span>
                      <FileText size={17} />
                      <strong>Your topic:</strong> {t.topic}
                    </span>
                    <button
                      className="text-button"
                      onClick={() =>
                        changeTask((task) => ({ ...task, stage: -1 }))
                      }
                    >
                      Change topic
                    </button>
                  </div>
                  <div
                    className={
                      t.stage >= 2
                        ? "writing-layout review-layout"
                        : "writing-layout"
                    }
                    lang="en"
                    dir="ltr"
                  >
                    <section className="writing-main">
                      {t.stage === 0 ? (
                        <div className="paper">
                          <div className="card-heading">
                            <div>
                              <h2>My ideas</h2>
                              <p>Short notes, big possibilities.</p>
                            </div>
                            <span className="count-badge">
                              {t.ideas.filter((x) => x.trim()).length} ideas
                            </span>
                          </div>
                          <EditableList
                            values={t.ideas}
                            label="Idea"
                            placeholder="Add an idea in your own words…"
                            onChange={(values) =>
                              changeTask((task) => ({ ...task, ideas: values }))
                            }
                            maxLength={2000}
                          />
                        </div>
                      ) : (
                        <div className="paper paragraph-paper">
                          <div className="card-heading">
                            <div>
                              <h2>
                                {t.stage === 1 ? "My draft" : "My paragraph"}
                              </h2>
                              <p>
                                {t.paragraph.trim()
                                  ? `${t.paragraph.trim().split(/\s+/).length} words`
                                  : "A blank page, full of possibility."}
                              </p>
                            </div>
                            <button
                              className="text-button"
                              onClick={() =>
                                t.stage >= 2
                                  ? setPreview(true)
                                  : changeTask((task) => ({
                                      ...task,
                                      wholeMode: !task.wholeMode,
                                    }))
                              }
                            >
                              {t.wholeMode && t.stage === 1
                                ? "View paragraph components"
                                : "View whole paragraph"}{" "}
                              <BookOpen size={16} />
                            </button>
                          </div>
                          {t.wholeMode || t.stage >= 2 ? (
                            <>
                              <label className="sr-only" htmlFor="paragraph">
                                Whole paragraph
                              </label>
                              <textarea
                                id="paragraph"
                                className="whole-editor"
                                maxLength={12000}
                                spellCheck={false}
                                autoCorrect="off"
                                autoCapitalize="off"
                                value={t.paragraph}
                                placeholder="Write your paragraph here…"
                                onChange={(e) =>
                                  changeTask((task) => ({
                                    ...task,
                                    ...splitParagraph(e.target.value),
                                  }))
                                }
                              />
                              <div className="editor-footer">
                                <span>
                                  {t.paragraph.length}/12,000 characters
                                </span>
                                <button
                                  className="text-button"
                                  onClick={() =>
                                    changeTask((task) => ({
                                      ...task,
                                      ...splitParagraph(
                                        "    " +
                                          task.paragraph.replace(/^[ \t]*/, ""),
                                      ),
                                    }))
                                  }
                                >
                                  Indent first line
                                </button>
                              </div>
                              {t.stage >= 2 && !t.wholeMode && (
                                <p className="small-label">
                                  You’re viewing the whole paragraph. Component
                                  editing is available in Drafting.
                                </p>
                              )}
                            </>
                          ) : (
                            <>
                              <label htmlFor="topic-sentence">
                                Topic Sentence
                              </label>
                              {!independent && (
                                <p className="field-help">
                                  {t.number === 1
                                    ? "Introduce the main idea you want your paragraph to explore."
                                    : t.number === 2
                                      ? "Introduce your main idea."
                                      : "Your main idea."}
                                </p>
                              )}
                              <textarea
                                id="topic-sentence"
                                rows={3}
                                maxLength={4000}
                                spellCheck={false}
                                autoCorrect="off"
                                value={t.topicSentence}
                                onChange={(e) =>
                                  changeTask((task) =>
                                    updateComponents(task, {
                                      topicSentence: e.target.value,
                                    }),
                                  )
                                }
                              />
                              <label>Supporting Sentences</label>
                              {!independent && (
                                <p className="field-help">
                                  {t.number === 1
                                    ? "Develop your main idea with your own reasons, details, explanations, or examples."
                                    : t.number === 2
                                      ? "Develop your idea with details."
                                      : "Your supporting details."}
                                </p>
                              )}
                              <EditableList
                                values={t.supports}
                                label="Supporting sentence"
                                placeholder="Write a supporting sentence…"
                                maxLength={4000}
                                onChange={(values) =>
                                  changeTask((task) =>
                                    updateComponents(task, {
                                      supports: values,
                                    }),
                                  )
                                }
                              />
                              <label htmlFor="conclusion">
                                Concluding Sentence
                              </label>
                              {!independent && (
                                <p className="field-help">
                                  {t.number === 1
                                    ? "Bring your paragraph to a close by returning to its main idea."
                                    : t.number === 2
                                      ? "Bring your idea to a close."
                                      : "Your ending."}
                                </p>
                              )}
                              <textarea
                                id="conclusion"
                                rows={3}
                                maxLength={4000}
                                spellCheck={false}
                                autoCorrect="off"
                                value={t.conclusion}
                                onChange={(e) =>
                                  changeTask((task) =>
                                    updateComponents(task, {
                                      conclusion: e.target.value,
                                    }),
                                  )
                                }
                              />
                            </>
                          )}
                        </div>
                      )}
                      {t.stage >= 2 &&
                        t.feedback?.stage === t.stage &&
                        !independent && <FeedbackPanel task={t} />}
                    </section>
                    <aside className="writing-aside">
                      {t.stage === 0 ? (
                        <div className="support-card">
                          <div className="card-heading">
                            <h2>
                              {independent
                                ? "Your own space"
                                : "A moment to think"}
                            </h2>
                            <Lightbulb size={21} />
                          </div>
                          {independent ? (
                            <p>
                              Keep your notes here. You can return to them at
                              any stage.
                            </p>
                          ) : t.number === 3 ? (
                            <p>
                              Think about the main idea and the details that
                              could support it.
                            </p>
                          ) : (
                            <>
                              <ul className="guiding-list">
                                {(questions.length
                                  ? questions
                                  : t.number === 1
                                    ? [
                                        "What is your main idea?",
                                        "Why is this topic important?",
                                        "Can you think of an example?",
                                        "What details could support your idea?",
                                      ]
                                    : [
                                        "What do you want to say?",
                                        "How will you organize your ideas?",
                                      ]
                                ).map((q) => (
                                  <li key={q}>{q}</li>
                                ))}
                              </ul>
                              {!t.complete && (
                                <button
                                  className="button secondary full"
                                  onClick={check}
                                  disabled={
                                    busy || (!online && mode !== "basic")
                                  }
                                >
                                  <Sparkles size={16} />
                                  {busy
                                    ? "Finding guiding questions…"
                                    : "Explore guiding questions"}
                                </button>
                              )}
                              <p className="tiny">
                                {mode === "basic"
                                  ? "Your topic stays on this device. Use a question to get started."
                                  : mode === "local"
                                    ? "Ask the school model using your topic."
                                    : "Asking for questions sends your topic to Gemini. Leave out personal details."}
                              </p>
                            </>
                          )}
                        </div>
                      ) : t.stage === 1 ? (
                        <div className="support-card">
                          <h2>
                            <Lightbulb size={20} />
                            My brainstorming notes
                          </h2>
                          {t.ideas.filter(Boolean).map((idea, i) => (
                            <p className="note-item" key={i}>
                              {idea}
                            </p>
                          ))}
                          <button
                            className="text-button"
                            onClick={() =>
                              changeTask((task) => goStage(task, 0))
                            }
                          >
                            Back to Brainstorming <ArrowLeft size={15} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <Checklist task={t} change={changeTask} />
                          {!independent && !t.complete && (
                            <div className="support-card ai-card">
                              <Sparkles size={22} />
                              <h3>
                                {mode === "basic"
                                  ? "On-device writing check"
                                  : "A fresh look at your writing"}
                              </h3>
                              <p>
                                {t.number === 1
                                  ? "Receive explanations and questions to guide your own changes."
                                  : t.number === 2
                                    ? "Receive short hints. You’ll find the places that need attention."
                                    : "Receive a general reflection, then review your work independently."}
                              </p>
                              <button
                                className="button full"
                                onClick={check}
                                disabled={busy || (!online && mode !== "basic")}
                              >
                                {busy
                                  ? "Reviewing your paragraph…"
                                  : "Check My Paragraph"}
                                {!busy && <Sparkles size={16} />}
                              </button>
                              <p className="tiny">
                                {mode === "basic"
                                  ? "Your writing stays in this browser. A small English model and rules suggest what to review. They can miss mistakes."
                                  : !online
                                    ? "Connect to the internet to request feedback."
                                    : "This sends your topic and paragraph to " +
                                      (mode === "local"
                                        ? "the school’s local model"
                                        : "Gemini") +
                                      ". Omit personal details. AI can miss mistakes."}
                              </p>
                            </div>
                          )}
                        </>
                      )}
                    </aside>
                  </div>
                  <div className="stage-footer">
                    {button(
                      t.stage === 0
                        ? "Back to Topic"
                        : t.stage === 2
                          ? "Back to Draft"
                          : `Back to ${stages[t.stage - 1]}`,
                      () =>
                        changeTask((task) =>
                          t.stage === 0
                            ? { ...task, stage: -1 }
                            : goStage(task, t.stage - 1),
                        ),
                      true,
                      <ArrowLeft size={17} />,
                    )}
                    <span className="small-label">
                      {save === "Progress saved"
                        ? "Saved on this device"
                        : save}
                    </span>
                    {button(
                      t.stage === 3
                        ? "Complete Editing"
                        : `Go to ${stages[t.stage + 1]}`,
                      next,
                    )}
                  </div>
                </>
              )}
            </>
          )}
          {p.view === "complete" && (
            <section className="completion">
              <span className="pill">
                <CheckCircle2 size={16} />
                {t.practice
                  ? "Independent practice complete"
                  : `Task ${t.number} complete`}
              </span>
              <Panda mood="celebrating" />
              <h1 ref={heading} tabIndex={-1}>
                {!t.practice && t.number === 4
                  ? "Congratulations! You have completed the WriteStep learning pathway."
                  : t.practice
                    ? "Another paragraph. Entirely yours."
                    : "Look what you wrote."}
              </h1>
              <p>
                {t.number === 4
                  ? "You planned, drafted, revised, and edited in your own words. Carry that confidence into your next paragraph."
                  : `You’ve completed Task ${t.number}. Take a moment to appreciate your progress — your next step is ready when you are.`}
              </p>
              <div className="completion-progress">
                {[1, 2, 3, 4].map((n) => (
                  <span className={n <= completed ? "filled" : ""} key={n}>
                    {n <= completed ? <Check size={19} /> : n}
                  </span>
                ))}
              </div>
              <div className="completed-paragraph">
                <div className="row">
                  <h2>{t.topic}</h2>
                  <span className="pill">
                    {t.practice ? "Independent practice" : `Task ${t.number}`}
                  </span>
                </div>
                <p>{t.paragraph}</p>
                <button
                  className="text-button"
                  onClick={() => {
                    change((prev) => saveParagraph(prev, t));
                    setNotice("Saved to My Paragraphs.");
                  }}
                >
                  <BookOpen size={17} />
                  {p.library.some((x) => x.taskId === t.id)
                    ? "Update Saved Paragraph"
                    : "Save Paragraph"}
                </button>
                <span className="tiny">
                  Optional — your learning progress is already saved.
                </span>
              </div>
              <div className="actions center">
                {t.number === 4 ? (
                  <>
                    {button(
                      p.practice && !p.practice.complete
                        ? "Continue Practice"
                        : "Practise Again",
                      practice,
                    )}
                    {button(
                      "Finish",
                      () => navigate("home"),
                      true,
                      <Check size={18} />,
                    )}
                  </>
                ) : (
                  button("Continue to Next Task", () =>
                    openTask(p.tasks[t.number]),
                  )
                )}
              </div>
            </section>
          )}
          {p.view === "library" && (
            <>
              <div className="section-heading">
                <div className="page-heading">
                  <span className="pill">Written by you</span>
                  <h1 ref={heading} tabIndex={-1}>
                    My Paragraphs
                  </h1>
                  <p>A collection of your ideas, in your own words.</p>
                </div>
                <button className="text-button" onClick={exportBackup}>
                  <Download size={17} />
                  Export progress backup
                </button>
              </div>
              <div className="backup-tools">
                <p>
                  Progress stays in this browser. Export a private copy before
                  changing devices. Open it in an empty browser profile.
                </p>
                {!hasProgress && !p.library.length && (
                  <label>
                    Open a backup{" "}
                    <input
                      type="file"
                      accept=".json"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void restoreBackup(file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                )}
              </div>
              {!p.library.length ? (
                <div className="empty-state">
                  <Panda mood="reading" />
                  <h2>Your words will feel at home here.</h2>
                  <p>
                    After completing a task, choose Save Paragraph to add it to
                    your collection.
                  </p>
                  {button(
                    hasProgress ? "Continue Learning" : "Start Learning",
                    () => (hasProgress ? resume() : navigate("pathway")),
                  )}
                </div>
              ) : (
                <div className="library-grid">
                  {p.library.map((entry) => (
                    <article className="paper library-entry" key={entry.id}>
                      <div className="row">
                        <span className="pill">{entry.label}</span>
                        <span className="tiny">
                          {new Date(entry.date).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                      </div>
                      <h2>{entry.topic}</h2>
                      <details>
                        <summary>Read paragraph</summary>
                        <p className="saved-text">{entry.text}</p>
                      </details>
                      <div className="library-actions">
                        <button
                          className="text-button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(entry.text);
                              setNotice("Paragraph copied.");
                            } catch {
                              setError(
                                "Copy was unavailable. Open your paragraph and select the text to copy it.",
                              );
                            }
                          }}
                        >
                          <Copy size={16} />
                          Copy
                        </button>
                        <button
                          className="text-button"
                          onClick={() => {
                            const url = URL.createObjectURL(
                              new Blob([entry.topic + "\n\n" + entry.text], {
                                type: "text/plain;charset=utf-8",
                              }),
                            );
                            const a = document.createElement("a");
                            a.href = url;
                            a.download = "WriteStep-paragraph.txt";
                            a.click();
                            setTimeout(() => URL.revokeObjectURL(url), 1000);
                          }}
                        >
                          <Download size={16} />
                          Download text
                        </button>
                        <button
                          className="text-button danger"
                          onClick={() => setDeleteId(entry.id)}
                        >
                          <Trash2 size={16} />
                          Delete
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
          {(p.view === "teacher" || p.view === "history") && (
            <>
              <div className="page-heading">
                <span className="pill demo-pill">
                  Demonstration only · Sample data
                </span>
                <h1 ref={heading} tabIndex={-1}>
                  {p.view === "teacher"
                    ? "Teacher Dashboard"
                    : "Revision History"}
                </h1>
                <p>
                  This is a visual prototype. It is not connected to learner
                  data and does not record or assess your work.
                </p>
              </div>
              {p.view === "teacher" ? (
                <>
                  <div className="demo-stats">
                    {[
                      ["Sample learners", "12"],
                      ["Sample tasks completed", "28"],
                      ["Sample independent writers", "4"],
                    ].map(([label, value]) => (
                      <div className="paper" key={label}>
                        <p>{label}</p>
                        <strong>{value}</strong>
                      </div>
                    ))}
                  </div>
                  <div className="paper">
                    <h2>Example class overview</h2>
                    <div className="demo-table">
                      {[
                        "Sample learner A",
                        "Sample learner B",
                        "Sample learner C",
                      ].map((name, i) => (
                        <div className="row" key={name}>
                          <strong>{name}</strong>
                          <span>Task {i + 1}</span>
                          <span>{stages[i]}</span>
                          <span className="pill">Sample</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="paper">
                  <h2>Example revision timeline</h2>
                  {[
                    "Ideas collected",
                    "First draft written",
                    "Organization reviewed",
                    "Language checked",
                  ].map((text, i) => (
                    <div className="timeline" key={text}>
                      <span className="step-icon">{i + 1}</span>
                      <div>
                        <h3>{text}</h3>
                        <p>
                          Illustrative milestone. No actual revision snapshots
                          are collected.
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          {error && (
            <div className="alert" role="alert">
              {error}
              <button
                className="icon-button"
                onClick={() => setError("")}
                aria-label="Dismiss message"
              >
                <X size={18} />
              </button>
            </div>
          )}
          <footer className="page-footer">
            <span>WriteStep</span>
            <p>Every step is progress.</p>
            <span>
              <Leaf size={14} />
              Growing independent writers
            </span>
          </footer>
        </main>
      </div>
      {notice && (
        <div className="toast" role="status">
          <CheckCircle2 size={18} />
          {notice}
        </div>
      )}
      {preview && (
        <Modal title="Your paragraph" close={() => setPreview(false)}>
          <p className="preview-copy" dir="ltr">
            {t.paragraph}
          </p>
          {button(
            "Back to writing",
            () => setPreview(false),
            true,
            <Pencil size={16} />,
          )}
        </Modal>
      )}
      {deleteId && (
        <Modal
          title="Delete this saved paragraph?"
          close={() => setDeleteId(null)}
        >
          <p>
            This removes the paragraph from My Paragraphs. Your learning
            progress stays saved.
          </p>
          <div className="actions">
            {button("Cancel", () => setDeleteId(null), true, <X size={16} />)}
            <button
              className="button danger-button"
              onClick={() => {
                change((prev) => ({
                  ...prev,
                  library: prev.library.filter((x) => x.id !== deleteId),
                }));
                setDeleteId(null);
                setNotice("Saved paragraph deleted.");
              }}
            >
              Delete paragraph <Trash2 size={16} />
            </button>
          </div>
        </Modal>
      )}
      {installHelp && (
        <Modal title="Keep WriteStep close" close={() => setInstallHelp(false)}>
          <p>
            In a supported browser, open the browser menu and choose{" "}
            <strong>Install app</strong> or <strong>Add to Home Screen</strong>.
            On iPhone or iPad, use Safari’s Share menu.
          </p>
          <p>
            Visit WriteStep online once to prepare offline writing.{" "}
            {mode === "basic"
              ? "Once the language model is cached, checks work offline too."
              : "Server feedback needs a connection."}
          </p>
          {button(
            "Got it",
            () => setInstallHelp(false),
            false,
            <Check size={17} />,
          )}
        </Modal>
      )}
    </div>
  );
}
function TaskCards({
  tasks,
  open,
  expanded = false,
}: {
  tasks: Task[];
  open: (t: Task) => void;
  expanded?: boolean;
}) {
  return (
    <div className={`task-grid ${expanded ? "expanded" : ""}`}>
      {tasks.map((task, i) => {
        const available = unlocked(tasks, task.number);
        return (
          <button
            className={`task-card ${task.complete ? "completed" : available ? "available" : "locked"}`}
            disabled={!available}
            onClick={() => open(task)}
            key={task.id}
          >
            <div className="row">
              <span className="task-index">Task {task.number}</span>
              {task.complete ? (
                <CheckCircle2 size={19} />
              ) : !available ? (
                <Lock size={17} />
              ) : (
                <span className="status-dot" />
              )}
            </div>
            <div className="support-bars" aria-hidden="true">
              {[0, 1, 2, 3].map((n) => (
                <i key={n} className={n < 4 - i ? "on" : ""} />
              ))}
            </div>
            <h3>
              {
                [
                  "A helping hand",
                  "Finding your rhythm",
                  "Trusting your voice",
                  "On your own",
                ][i]
              }
            </h3>
            <p>{levels[i]}</p>
            {expanded && (
              <p className="task-description">
                {
                  [
                    "Detailed guidance and thoughtful questions at every step.",
                    "Short hints help you discover your own improvements.",
                    "General feedback leaves the decisions to you.",
                    "Your ideas, your decisions. No AI assistance.",
                  ][i]
                }
              </p>
            )}
            <div className="task-card-bottom">
              <span>
                {task.complete
                  ? "Completed"
                  : available
                    ? task.reached >= 0
                      ? `Continue ${stages[Math.max(0, task.stage)]}`
                      : "Ready when you are"
                    : `Complete Task ${i} to unlock`}
              </span>
              {available && <ArrowRight size={16} />}
            </div>
          </button>
        );
      })}
    </div>
  );
}
function EditableList({
  values,
  label,
  placeholder,
  onChange,
  maxLength,
}: {
  values: string[];
  label: string;
  placeholder: string;
  onChange: (v: string[]) => void;
  maxLength: number;
}) {
  function move(i: number, d: number) {
    const next = [...values];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  }
  return (
    <div className="editable-list">
      {values.map((value, i) => (
        <div className="list-row" key={i}>
          <span className="list-index">{i + 1}</span>
          <textarea
            aria-label={`${label} ${i + 1}`}
            placeholder={placeholder}
            rows={2}
            maxLength={maxLength}
            value={value}
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
            onChange={(e) =>
              onChange(values.map((v, n) => (n === i ? e.target.value : v)))
            }
          />
          <div className="list-controls">
            <button
              className="icon-button"
              disabled={i === 0}
              aria-label={`Move ${label.toLowerCase()} ${i + 1} up`}
              onClick={() => move(i, -1)}
            >
              <ArrowUp size={15} />
            </button>
            <button
              className="icon-button"
              disabled={i === values.length - 1}
              aria-label={`Move ${label.toLowerCase()} ${i + 1} down`}
              onClick={() => move(i, 1)}
            >
              <ArrowDown size={15} />
            </button>
            <button
              className="icon-button"
              aria-label={`Delete ${label.toLowerCase()} ${i + 1}`}
              onClick={() => onChange(values.filter((_, n) => n !== i))}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      ))}
      <button
        className="add-button"
        disabled={values.length >= 100}
        onClick={() => onChange([...values, ""])}
      >
        <Plus size={18} />
        Add {label.toLowerCase()}
      </button>
    </div>
  );
}
function Checklist({
  task,
  change,
}: {
  task: Task;
  change: (fn: (t: Task) => Task) => void;
}) {
  const groups = task.stage === 2 ? revising : editing;
  const ticks = groups.flatMap((g, i) =>
    g.items.map((_, j) => task.checks[task.stage + "-" + i + "-" + j]),
  );
  const count = ticks.filter(Boolean).length;
  return (
    <div className="checklist paper">
      <div className="checklist-heading">
        <h2>My {task.stage === 2 ? "revising" : "editing"} checklist</h2>
        <span aria-live="polite">
          {count} / {ticks.length}
        </span>
      </div>
      <progress
        aria-label="Checklist progress"
        value={count}
        max={ticks.length}
      />
      <button
        type="button"
        className="text-button return-editor"
        onClick={() => document.getElementById("paragraph")?.focus()}
      >
        Return to my paragraph ↑
      </button>
      {groups.map((group, i) => (
        <fieldset key={group.title}>
          <legend>{group.title}</legend>
          {group.items.map((item, j) => {
            const key = `${task.stage}-${i}-${j}`;
            return (
              <label className="check-item" key={key}>
                <input
                  type="checkbox"
                  checked={!!task.checks[key]}
                  onChange={(e) =>
                    change((t) => ({
                      ...t,
                      checks: { ...t.checks, [key]: e.target.checked },
                    }))
                  }
                />
                <span>{item}</span>
              </label>
            );
          })}
        </fieldset>
      ))}
    </div>
  );
}
function FeedbackPanel({ task }: { task: Task }) {
  const feedback = task.feedback!,
    stale = feedback.text !== task.paragraph;
  return (
    <section
      className={`paper feedback ${stale ? "stale" : ""}`}
      tabIndex={-1}
      aria-live="polite"
      aria-label="Paragraph feedback"
    >
      <h2>
        <Sparkles size={20} />A moment to reflect
      </h2>
      {stale ? (
        <p className="stale-note">
          Your paragraph has changed. This feedback may be outdated. Check your
          paragraph again for a fresh review.
        </p>
      ) : (
        <>
          <p>{feedback.result.message}</p>
          {feedback.result.count > 0 && (
            <p className="small-label">
              {feedback.result.count}{" "}
              {feedback.result.count === 1 ? "area" : "areas"} to review
            </p>
          )}
          {task.number === 1 &&
            feedback.result.items.some(
              (i) => i.start !== undefined && i.end! > i.start,
            ) && (
              <p className="highlighted-paragraph">
                {highlightRuns(task.paragraph, feedback.result.items).map(
                  (run, i) =>
                    run.marked ? <mark key={i}>{run.text}</mark> : run.text,
                )}
              </p>
            )}
          {feedback.result.items.map((item, i) => (
            <article className="feedback-item" key={i}>
              <strong>
                {item.category}
                {item.count
                  ? ` · ${item.count} ${item.count === 1 ? "area" : "areas"}`
                  : ""}
              </strong>
              {item.excerpt && <blockquote>{item.excerpt}</blockquote>}
              {item.explanation && <p>{item.explanation}</p>}
              <p>{item.hint}</p>
            </article>
          ))}
        </>
      )}
    </section>
  );
}
function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      className="modal"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby="modal-title"
    >
      <div className="row">
        <h2 id="modal-title">{title}</h2>
        <button
          className="icon-button"
          onClick={close}
          aria-label="Close dialog"
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
