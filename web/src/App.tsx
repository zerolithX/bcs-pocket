import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Brain,
  Calculator,
  CalendarDays,
  Check,
  ChevronRight,
  Clock,
  Cpu,
  Eye,
  Flame,
  EyeOff,
  History,
  FlaskConical,
  Globe,
  Landmark,
  Languages,
  LayoutGrid,
  Moon,
  Mountain,
  NotebookPen,
  Play,
  RotateCcw,
  Scale,
  Search,
  Send,
  Shuffle,
  SkipForward,
  Sparkles,
  Sun,
  Timer,
  Trash2,
  Target,
  Trophy,
  X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";


type Home = ApiResponse<typeof api, "getHome">;
type TestQuestion = ApiResponse<typeof api, "startPractice">["questions"][number];
type WrongItem = ApiResponse<typeof api, "getWrongNotebook">["items"][number];
type SearchResult = ApiResponse<typeof api, "searchQuestions">["results"][number];

type Mode = "chapter" | "subject" | "year" | "mixed52" | "wrong";
type SegmentKey = "bcs" | "bank" | "grade" | "grade1213" | "grade1420";
type SegmentData = Home["segments"][number];

const SEGMENT_LABELS: Record<string, string> = {
  bcs: "BCS",
  bank: "Bank",
  grade: "Other Grade 9/10",
  grade1213: "Govt Grade 12-13",
  grade1420: "Govt Grade 14-20",
};

// Topic/subject/mixed quizzes: user picks 10/15/20/30/50 questions, all on
// one scrolling page, 36 seconds each (15 = 9:00). Answers and analysis
// appear only after submit. Year-wise sets keep their full question count
// at the same pace, also on one page.
const QUIZ_COUNT = 15;
const QUIZ_COUNTS = [10, 15, 20, 30, 50];
const SECONDS_PER_Q = 36;

interface Setup {
  mode: Mode;
  segment: SegmentKey;
  grade: number;
  title: string;
  subject: string;
  chapter: string;
  exam: string;
  examSet: string;
  available: number;
  initialCount?: number;
}

function makeSetup(partial: Partial<Setup> & Pick<Setup, "mode" | "title" | "available">): Setup {
  return {
    segment: "bcs",
    grade: 0,
    subject: "",
    chapter: "",
    exam: "",
    examSet: "",
    ...partial,
  };
}

interface FinishedTest {
  title: string;
  mode: Mode;
  segment: SegmentKey;
  subject: string;
  chapter: string;
  questions: TestQuestion[];
  chosen: (number | null)[];
  correct: number;
  wrong: number;
  skipped: number;
  score: number;
  timeUsedSec: number;
  totalTimeSec: number;
}

type View =
  | { kind: "home" }
  | { kind: "segment"; segment: SegmentKey }
  | { kind: "chapters"; subject: string }
  | { kind: "setup"; setup: Setup }
  | { kind: "test"; setup: Setup; title: string; subtitle: string; questions: TestQuestion[] }
  | { kind: "result"; result: FinishedTest; setup: Setup }
  | { kind: "wrong" }
  | { kind: "search" }
  | { kind: "history" }
  | { kind: "review"; sessionId: number };

const SUBJECT_TILES = [
  { bg: "linear-gradient(145deg,#ffd9a8,#ffb37e)", fg: "#5c3200" },
  { bg: "linear-gradient(145deg,#b8e6ff,#8fd0ff)", fg: "#063a5c" },
  { bg: "linear-gradient(145deg,#c9f2d4,#93e2ae)", fg: "#0b4a26" },
  { bg: "linear-gradient(145deg,#d9ccff,#b7a8ff)", fg: "#2c1a72" },
  { bg: "linear-gradient(145deg,#ffe3ec,#ffb3c9)", fg: "#6e1030" },
  { bg: "linear-gradient(145deg,#c2f5ea,#7fe3cf)", fg: "#06473a" },
  { bg: "linear-gradient(145deg,#d6e4ff,#a9c2ff)", fg: "#142f6e" },
  { bg: "linear-gradient(145deg,#fff3b8,#ffe27a)", fg: "#5c4a00" },
  { bg: "linear-gradient(145deg,#f3d9ff,#dda8ff)", fg: "#4a0e6e" },
  { bg: "linear-gradient(145deg,#ffd9d2,#ffb09e)", fg: "#6e2410" },
];

const SUBJECT_ICONS = [
  BookOpen,
  Languages,
  Landmark,
  Globe,
  Mountain,
  FlaskConical,
  Cpu,
  Calculator,
  Brain,
  Scale,
];

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function titleCaseExam(exam: string): string {
  // Derive the suffix from the number: the bank labels 11/12/13 as
  // 11ST/12ND/13RD, which must render as 11th/12th/13th.
  return exam.replace(/^(\d+)(ST|ND|RD|TH)/, (_m, n: string) => {
    const num = Number(n);
    const suffix =
      num % 100 >= 11 && num % 100 <= 13
        ? "th"
        : num % 10 === 1
          ? "st"
          : num % 10 === 2
            ? "nd"
            : num % 10 === 3
              ? "rd"
              : "th";
    return `${n}${suffix}`;
  });
}

function fmtClock(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  return `${h > 0 ? `${h}:` : ""}${mm}:${String(sec).padStart(2, "0")}`;
}

function fmtScore(score: number): string {
  return Number.isInteger(score) ? String(score) : score.toFixed(1);
}

export function App() {
  const [view, setView] = useState<View>({ kind: "home" });
  const [segmentTab, setSegmentTab] = useState<"subjects" | "years">("subjects");
  const [currentSegment, setCurrentSegment] = useState<SegmentKey>("bcs");
  const [wrongSegment, setWrongSegment] = useState<SegmentKey | "">("");
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    try {
      const saved = window.localStorage.getItem("bcs-pocket-theme");
      if (saved === "dark" || saved === "light") return saved;
    } catch {
      // storage unavailable; fall through to system preference
    }
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem("bcs-pocket-theme", theme);
    } catch {
      // choice still applies for this session
    }
  }, [theme]);
  const queryClient = useQueryClient();
  const home = useQuery({
    queryKey: ["home", todayKey()],
    queryFn: () => api.getHome({ today: todayKey() }),
    retry: false,
  });

  const goHome = () => {
    setView({ kind: "home" });
    void queryClient.invalidateQueries({ queryKey: ["home"] });
  };

  const inTest = view.kind === "test";
  useEffect(() => {
    if (view.kind === "test") return; // TestScreen owns back (quit dialog); do not overwrite it
    const w = window as unknown as { __bcsHandleBack?: () => boolean };
    w.__bcsHandleBack = () => {
      if (view.kind === "home") return false;
      goHome();
      return true;
    };
  });
  return (
    <div className={`${inTest ? "flex h-[100dvh] flex-col" : "min-h-screen"} bg-[var(--bg)] text-[var(--text)]`}>
      <div style={{height:"env(safe-area-inset-top)"}} />
      <main
        className={
          inTest
            ? "mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col px-4"
            : "mx-auto w-full max-w-2xl px-4 pb-32"
        }
      >
        {view.kind === "home" && (
          <HomeScreen
            home={home.data}
            loading={home.isPending}
            error={home.error ? String(home.error) : ""}
            onRetry={() => void home.refetch()}
            onSegment={(segment) => {
              setCurrentSegment(segment);
              setSegmentTab("subjects");
              setView({ kind: "segment", segment });
            }}
            onWrong={() => {
              setWrongSegment("");
              setView({ kind: "wrong" });
            }}
            onHistory={() => setView({ kind: "history" })}
            onOpenSession={(sessionId) => setView({ kind: "review", sessionId })}
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
          />
        )}
        {view.kind === "segment" && (
          <SegmentScreen
            segment={home.data?.segments.find((seg) => seg.key === view.segment)}
            loading={home.isPending}
            tab={segmentTab}
            onTab={setSegmentTab}
            onBack={goHome}
            onSubject={(subject) =>
              view.segment === "bcs"
                ? setView({ kind: "chapters", subject })
                : undefined
            }
            onPick={(setup) => setView({ kind: "setup", setup })}
          />
        )}
        {view.kind === "chapters" && (
          <ChaptersScreen
            subject={view.subject}
            onBack={() => setView({ kind: "segment", segment: "bcs" })}
            onPick={(setup) => setView({ kind: "setup", setup })}
          />
        )}
        {view.kind === "setup" && (
          <SetupScreen
            setup={view.setup}
            onBack={() =>
              view.setup.mode === "chapter" ||
              (view.setup.mode === "subject" && view.setup.segment === "bcs" && view.setup.subject)
                ? setView({ kind: "chapters", subject: view.setup.subject })
                : view.setup.mode === "wrong"
                  ? setView({ kind: "wrong" })
                  : setView({ kind: "segment", segment: view.setup.segment })
            }
            onStart={(title, subtitle, questions) =>
              setView({ kind: "test", setup: view.setup, title, subtitle, questions })
            }
          />
        )}
        {view.kind === "test" && (
          <TestScreen
            key={`${view.title}-${view.questions[0]?.id ?? 0}-${view.questions.length}`}
            setup={view.setup}
            title={view.title}
            subtitle={view.subtitle}
            questions={view.questions}
            onQuit={goHome}
            onFinish={(result) => setView({ kind: "result", result, setup: view.setup })}
          />
        )}
        {view.kind === "result" && (
          <ResultScreen
            result={view.result}
            onHome={goHome}
            onAgain={() =>
          setView({
            kind: "setup",
            setup: { ...view.setup, initialCount: view.result.questions.length },
          })
        }
            onWrong={() => {
              setWrongSegment(view.result.segment);
              setView({ kind: "wrong" });
            }}
            onHistory={() => setView({ kind: "history" })}
          />
        )}
        {view.kind === "wrong" && (
          <WrongScreen
            initialSegment={wrongSegment}
            onBack={goHome}
            onPractice={(segment, count) => {
              setWrongSegment(segment);
              setView({
                kind: "setup",
                setup: makeSetup({
                  mode: "wrong",
                  segment,
                  title: `${SEGMENT_LABELS[segment]} Wrong Notebook Practice`,
                  available: count,
                }),
              });
            }}
          />
        )}
        {view.kind === "search" && (
          <SearchScreen
            segments={home.data?.segments ?? []}
            onBack={goHome}
          />
        )}
        {view.kind === "history" && (
          <HistoryScreen
            onBack={goHome}
            onOpen={(sessionId) => setView({ kind: "review", sessionId })}
          />
        )}
        {view.kind === "review" && (
          <ReviewScreen
            sessionId={view.sessionId}
            onBack={() => setView({ kind: "history" })}
            onHome={goHome}
            onWrong={(segment) => {
              setWrongSegment(segment);
              setView({ kind: "wrong" });
            }}
            onHistory={() => setView({ kind: "history" })}
            onAgain={(setup) => setView({ kind: "setup", setup })}
          />
        )}
      </main>
      {view.kind !== "test" && view.kind !== "result" && view.kind !== "setup" && (
        <BottomNav
          active={
            view.kind === "wrong"
              ? "wrong"
              : view.kind === "search"
                ? "search"
                : view.kind === "history" || view.kind === "review"
                  ? "history"
                  : view.kind === "segment" && segmentTab === "years"
                    ? "years"
                    : "home"
          }
          wrongCount={home.data?.progress.wrongCount ?? 0}
          onHome={goHome}
          onSubjects={() => {
            setSegmentTab("subjects");
            setView({ kind: "segment", segment: currentSegment });
          }}
          onYears={() => {
            setSegmentTab("years");
            setView({ kind: "segment", segment: currentSegment });
          }}
          onMixed={() => {
            const seg = home.data?.segments.find((x) => x.key === currentSegment);
            setView({
              kind: "setup",
              setup:
                currentSegment === "bcs"
                  ? makeSetup({ mode: "mixed52", segment: "bcs", title: "Mixed Quiz — 52nd Pattern", available: 50 })
                  : makeSetup({
                      mode: "subject",
                      segment: currentSegment,
                      title: `${SEGMENT_LABELS[currentSegment]} — All Subjects`,
                      available: seg?.count ?? 50,
                    }),
            });
          }}
          onWrong={() => {
            setWrongSegment("");
            setView({ kind: "wrong" });
          }}
          onHistory={() => setView({ kind: "history" })}
          onSearch={() => setView({ kind: "search" })}
        />
      )}
    </div>
  );
}

type NavKey = "home" | "years" | "wrong" | "search" | "history";

function BottomNav(props: {
  active: NavKey;
  wrongCount: number;
  onHome: () => void;
  onSubjects: () => void;
  onYears: () => void;
  onMixed: () => void;
  onWrong: () => void;
  onHistory: () => void;
  onSearch: () => void;
}) {
  const barRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef(new Map<NavKey, HTMLButtonElement>());
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);

  // Sliding pill indicator follows the active tab with a spring.
  useEffect(() => {
    const measure = () => {
      const bar = barRef.current;
      const el = itemRefs.current.get(props.active);
      if (!bar || !el) return;
      const barRect = bar.getBoundingClientRect();
      const rect = el.getBoundingClientRect();
      setIndicator({ left: rect.left - barRect.left, width: rect.width });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [props.active]);

  const item = (
    key: NavKey,
    label: string,
    Icon: typeof BookOpen,
    onClick: () => void,
    badge?: number,
  ) => {
    const isActive = props.active === key;
    return (
      <button
        key={key}
        ref={(el) => {
          if (el) itemRefs.current.set(key, el);
          else itemRefs.current.delete(key);
        }}
        type="button"
        onClick={onClick}
        aria-label={label}
        aria-current={isActive ? "page" : undefined}
        className={`relative z-10 flex flex-1 flex-col items-center gap-0.5 rounded-full px-1 py-2 text-[11px] font-bold transition-colors duration-300 ${
          isActive ? "text-[var(--accent-strong)]" : "text-[var(--dim)]"
        }`}
      >
        <span
          key={isActive ? "active" : "idle"}
          className={`nav-icon ${isActive ? "nav-icon-active" : ""}`}
        >
          <Icon size={20} />
        </span>
        <span
          className="transition-opacity duration-300"
          style={{ opacity: isActive ? 1 : 0.75 }}
        >
          {label}
        </span>
        {badge !== undefined && badge > 0 && (
          <span className="absolute right-2 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--danger)] px-1 text-[10px] font-bold text-white">
            {badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <nav
      aria-label="Main"
      className="pb-safe fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-2xl px-4"
    >
      <div
        ref={barRef}
        className="card relative mb-3 flex items-center gap-1 rounded-full p-1.5 shadow-[var(--shadow-lift)]"
      >
        {indicator && (
          <span
            aria-hidden="true"
            className="nav-indicator absolute bottom-1.5 top-1.5 rounded-full bg-[var(--accent-soft)]"
            style={{ left: indicator.left, width: indicator.width }}
          />
        )}
        {item("home", "Home", LayoutGrid, props.onHome)}
        {item("years", "Exams", CalendarDays, props.onYears)}
        <button
          type="button"
          onClick={props.onMixed}
          aria-label="Mixed quiz"
          className="relative z-10 flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)] shadow-[var(--shadow-lift)]"
        >
          <Shuffle size={21} />
        </button>
        {item("wrong", "Wrong", NotebookPen, props.onWrong, props.wrongCount)}
        {item("history", "History", History, props.onHistory)}
        {item("search", "Search", Search, props.onSearch)}
      </div>
    </nav>
  );
}

const SEGMENT_STYLES: Record<string, { bg: string; fg: string; icon: typeof BookOpen }> = {
  bcs: { bg: "linear-gradient(145deg,#d9ccff,#b7a8ff)", fg: "#2c1a72", icon: BookOpen },
  bank: { bg: "linear-gradient(145deg,#c9f2d4,#93e2ae)", fg: "#0b4a26", icon: Landmark },
  grade: { bg: "linear-gradient(145deg,#ffd9a8,#ffb37e)", fg: "#5c3200", icon: Trophy },
  grade1213: { bg: "linear-gradient(145deg,#ffc7dd,#f79ac2)", fg: "#5c0a2e", icon: Trophy },
  grade1420: { bg: "linear-gradient(145deg,#bfe3ff,#8ec9f5)", fg: "#0a3556", icon: Trophy },
};

function SegmentFilterChips(props: {
  value: SegmentKey | "";
  onChange: (value: SegmentKey | "") => void;
  label: string;
}) {
  const options: { key: SegmentKey | ""; label: string }[] = [
    { key: "", label: "All" },
    { key: "bcs", label: "BCS" },
    { key: "bank", label: "Bank" },
    { key: "grade", label: "Grade 9/10" },
    { key: "grade1213", label: "Grade 12-13" },
    { key: "grade1420", label: "Grade 14-20" },
  ];
  return (
    <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label={props.label}>
      {options.map((o) => (
        <button
          key={o.key || "all"}
          role="tab"
          aria-selected={props.value === o.key}
          type="button"
          onClick={() => props.onChange(o.key)}
          className={`rounded-full px-4 py-2 text-sm font-bold ${
            props.value === o.key
              ? "bg-[var(--accent)] text-[var(--on-accent)]"
              : "card text-[var(--dim)]"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function HomeScreen(props: {
  home: Home | undefined;
  loading: boolean;
  error: string;
  onRetry: () => void;
  onSegment: (segment: SegmentKey) => void;
  onWrong: () => void;
  onHistory: () => void;
  onOpenSession: (sessionId: number) => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
}) {
  const { home } = props;
  const p = home?.progress;

  return (
    <div className="rise-in">
      <header className="pt-6">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-sm font-bold text-[var(--accent)]">
            <Sparkles size={16} /> BCS · Bank · Govt Grade 9–20
          </p>
          <button
            type="button"
            onClick={props.onToggleTheme}
            aria-label={props.theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            className="card flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold"
          >
            {props.theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            {props.theme === "dark" ? "Light" : "Dark"}
          </button>
        </div>
        <h1 className="mt-1 text-4xl font-bold leading-[1.08] tracking-tight">
          Ready for
          <br />
          today&apos;s quiz?
        </h1>
        <p className="mt-2 text-base text-[var(--dim)]">
          {home ? home.totalQuestions.toLocaleString("en-US") : "…"} previous-year questions in
          5 segments. Every MCQ shows its exam in brackets — [24th BCS], [Agrani Bank …],
          [NSI …]. Pick 10–50, one timed page, answers + analysis after you submit.
        </p>
        <p className="mt-2 text-sm font-semibold">
          Covered {p?.covered ?? 0} / {home ? home.totalQuestions.toLocaleString("en-US") : "32,963"}
          <span className="font-normal text-[var(--dim)]">
            {" "}· practiced {p?.weekDays ?? 0} of last 7 days
          </span>
        </p>
        <p className="mt-0.5 text-sm text-[var(--dim)]">
          {p?.practicedToday
            ? "Done for today ✓ — extra practice is optional."
            : p && p.wrongCount > 0
              ? `Next step: revise your ${p.wrongCount} wrong questions, or take a 15-question quiz.`
              : "Next step: pick a segment and take a 15-question quiz (9 minutes)."}
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-[24px] bg-[#ffe9c7] px-3.5 py-3 text-[#5c3a00]">
            <div className="flex items-center gap-1.5 text-xl font-bold">
              <Flame size={19} /> {p?.streak ?? 0}
            </div>
            <div className="text-xs font-medium opacity-80">
              day streak{p?.practicedToday ? " · done today ✓" : ""}
            </div>
          </div>
          <div className="rounded-[24px] bg-[#d9f2e2] px-3.5 py-3 text-[#0b4a26]">
            <div className="flex items-center gap-1.5 text-xl font-bold">
              <Target size={19} /> {p && p.answered > 0 ? `${p.accuracy}%` : "—"}
            </div>
            <div className="text-xs font-medium opacity-80">
              accuracy{p ? ` · ${p.answered} answered` : ""}
            </div>
          </div>
          <button
            type="button"
            onClick={props.onWrong}
            aria-label={`Wrong notebook, ${p?.wrongCount ?? 0} questions`}
            className="rounded-[24px] bg-[#ffe1e4] px-3.5 py-3 text-left text-[#6e1030]"
          >
            <div className="flex items-center gap-1.5 text-xl font-bold">
              <NotebookPen size={19} /> {p?.wrongCount ?? 0}
            </div>
            <div className="text-xs font-medium opacity-80">wrong notebook →</div>
          </button>
        </div>
      </header>

      {props.loading && <p className="py-10 text-center text-[var(--dim)]">Loading questions…</p>}
      {props.error && (
        <div role="alert" className="py-10 text-center">
          <p className="text-[var(--danger)]">Could not load. {props.error}</p>
          <button type="button" onClick={props.onRetry}
            className="card mt-4 rounded-full px-5 py-2 text-sm font-bold">
            Retry
          </button>
        </div>
      )}

      {home && (
        <section aria-label="Segments" className="mt-5">
          <h2 className="px-1 pb-2 text-base font-bold">Choose your segment</h2>
          <ul className="flex flex-col gap-2.5">
            {home.segments.map((seg) => {
              const style = SEGMENT_STYLES[seg.key] ?? SEGMENT_STYLES.bcs;
              const Icon = style?.icon ?? BookOpen;
              return (
                <li key={seg.key}>
                  <button
                    type="button"
                    onClick={() => props.onSegment(seg.key as SegmentKey)}
                    aria-label={`${seg.label}, ${seg.count} questions, ${seg.examSets.length} exam sets`}
                    className="flex w-full items-center gap-3.5 rounded-[28px] p-4 text-left shadow-[var(--shadow-card)]"
                    style={{ background: style?.bg, color: style?.fg }}
                  >
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[20px] bg-white/45">
                      <Icon size={27} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xl font-bold leading-tight">{seg.label}</span>
                      <span className="block text-sm font-semibold opacity-80">{seg.sublabel}</span>
                      <span className="mt-0.5 block text-sm font-bold">
                        {seg.count.toLocaleString("en-US")} questions · {seg.examSets.length} exam sets
                        {seg.wrongCount > 0 ? ` · ${seg.wrongCount} wrong` : ""}
                      </span>
                    </span>
                    <ChevronRight size={22} className="shrink-0 opacity-60" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {home && home.recent.length > 0 && (
        <section aria-label="Recent results" className="mt-6">
          <div className="flex items-center justify-between px-1 pb-2">
            <h2 className="text-base font-bold">Recent results</h2>
            <button
              type="button"
              onClick={props.onHistory}
              className="flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-sm font-bold text-[var(--accent-strong)]"
            >
              <History size={14} /> All history
            </button>
          </div>
          <ul className="flex flex-col gap-2">
            {home.recent.map((r) => (
              <li key={r.id}>
                <SessionRow row={r} onOpen={() => props.onOpenSession(r.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="px-1 pt-6 text-xs leading-relaxed text-[var(--dim)]">
        Answers are third-party compiled, not official answer keys. Old current-affairs answers
        were correct for their exam year. Grade questions whose source gave no year show the post
        name only in the bracket tag — no year is guessed.
      </p>
    </div>
  );
}

function SegmentScreen(props: {
  segment: SegmentData | undefined;
  loading: boolean;
  tab: "subjects" | "years";
  onTab: (tab: "subjects" | "years") => void;
  onBack: () => void;
  onSubject: (subject: string) => void;
  onPick: (setup: Setup) => void;
}) {
  const seg = props.segment;
  const [grade, setGrade] = useState(0);
  const [examFilter, setExamFilter] = useState("");
  if (!seg) {
    return (
      <div>
        <BackHeader title="Segment" subtitle={props.loading ? "Loading…" : "Not found"} onBack={props.onBack} />
      </div>
    );
  }
  const segKey = seg.key as SegmentKey;
  const gradeData = grade > 0 ? seg.grades.find((g) => g.grade === grade) : undefined;
  const subjects = gradeData?.subjects ?? seg.subjects;
  const available = gradeData?.count ?? seg.count;
  const examSets = seg.examSets.filter(
    (e) =>
      (grade === 0 || e.grade === grade) &&
      (examFilter.trim() === "" ||
        e.label.toLowerCase().includes(examFilter.trim().toLowerCase())),
  );

  return (
    <div className="rise-in">
      <BackHeader
        title={seg.label}
        subtitle={`${seg.sublabel} · ${seg.count.toLocaleString("en-US")} questions`}
        onBack={props.onBack}
      />

      {seg.grades.length > 0 && (segKey === "grade" || segKey === "grade1213" || segKey === "grade1420") && (
        <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Grade filter">
          {[{ grade: 0, count: seg.count }, ...seg.grades].map((g) => (
            <button
              key={g.grade}
              role="tab"
              aria-selected={grade === g.grade}
              type="button"
              onClick={() => setGrade(g.grade)}
              className={`rounded-full px-4 py-2 text-sm font-bold ${
                grade === g.grade
                  ? "bg-[var(--accent)] text-[var(--on-accent)]"
                  : "card text-[var(--dim)]"
              }`}
            >
              {g.grade === 0 ? "All grades" : `Grade ${g.grade}`} · {g.count.toLocaleString("en-US")}
            </button>
          ))}
        </div>
      )}

      {segKey === "bcs" && (
        <>
          <button
            type="button"
            onClick={() =>
              props.onPick(
                makeSetup({ mode: "mixed52", segment: "bcs", title: "Mixed Quiz — 52nd Pattern", available: 50 }),
              )
            }
            className="ink-panel mt-4 flex w-full items-center gap-3 rounded-[28px] px-5 py-4 text-left"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--gold-bright)] text-[#3a2400]">
              <Shuffle size={22} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold leading-tight">Mixed Quiz — 52nd Pattern</span>
              <span className="block text-sm text-[var(--on-ink-dim)]">
                বাংলা · English · বাংলাদেশ · আন্তর্জাতিক · গণিত
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-sm font-bold">
              <Play size={14} /> 10–50 Q
            </span>
          </button>
          <button
            type="button"
            onClick={() =>
              props.onPick(
                makeSetup({
                  mode: "mixed52",
                  segment: "bcs",
                  title: "Weekly Model Test",
                  available: 50,
                  initialCount: 50,
                }),
              )
            }
            className="card mt-2.5 flex w-full items-center gap-3 rounded-[28px] px-5 py-3.5 text-left"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-strong)]">
              <Trophy size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-bold leading-tight">Weekly Model Test</span>
              <span className="block text-sm text-[var(--dim)]">50 mixed questions · 30:00 · 52nd pattern</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-[var(--dim)]" />
          </button>
        </>
      )}

      <div
        role="tablist"
        aria-label="Browse by subject or exam set"
        className="card mt-5 grid grid-cols-2 rounded-full p-1.5"
      >
        {(
          [
            ["subjects", "Subjects"],
            ["years", segKey === "bcs" ? "Year-wise Sets" : "Exam Sets"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={props.tab === key}
            type="button"
            onClick={() => props.onTab(key)}
            className={`rounded-full py-2.5 text-sm font-bold ${
              props.tab === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {props.tab === "subjects" && (
        <section aria-label={`${seg.label} subjects`} className="mt-3">
          <button
            type="button"
            onClick={() =>
              props.onPick(
                makeSetup({
                  mode: "subject",
                  segment: segKey,
                  grade,
                  title: `${seg.label}${grade > 0 ? ` Grade ${grade}` : ""} — All Subjects`,
                  available,
                }),
              )
            }
            className="card flex w-full items-center gap-3 rounded-2xl px-4 py-4 text-left"
          >
            <Shuffle size={20} className="text-[var(--accent)]" />
            <span className="flex-1">
              <span className="block text-base font-bold">
                Shuffle {grade > 0 ? `Grade ${grade}` : "whole segment"}
              </span>
              <span className="block text-xs text-[var(--dim)]">
                10–50 questions from all subjects, one timed page
              </span>
            </span>
            <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-sm font-bold text-[var(--accent-strong)]">
              10–50 Q
            </span>
          </button>
          <p className="px-1 pb-2 pt-4 text-sm text-[var(--dim)]">
            {segKey === "bcs"
              ? "Pick a subject, then a topic — shuffled previous-year questions."
              : "Pick a subject — shuffled previous-year questions from this segment."}
          </p>
          <ul className="grid grid-cols-2 gap-2.5">
            {subjects.map((sub, i) => {
              const Icon = SUBJECT_ICONS[i % SUBJECT_ICONS.length] ?? BookOpen;
              const tile = SUBJECT_TILES[i % SUBJECT_TILES.length] as { bg: string; fg: string };
              return (
                <li key={sub.name}>
                  <button
                    type="button"
                    onClick={() =>
                      segKey === "bcs"
                        ? props.onSubject(sub.name)
                        : props.onPick(
                            makeSetup({
                              mode: "subject",
                              segment: segKey,
                              grade,
                              title: sub.name,
                              subject: sub.name,
                              available: sub.count,
                            }),
                          )
                    }
                    aria-label={`${sub.name}, ${sub.count} questions${sub.chapterCount > 0 ? `, ${sub.chapterCount} topics` : ""}`}
                    className="flex h-full w-full flex-col rounded-[28px] p-4 text-left shadow-[var(--shadow-card)]"
                    style={{ background: tile.bg, color: tile.fg }}
                  >
                    <span className="flex items-start justify-between gap-2">
                      <span className="flex h-12 w-12 items-center justify-center rounded-[18px] bg-white/45">
                        <Icon size={24} />
                      </span>
                      <ChevronRight size={20} className="opacity-60" />
                    </span>
                    <span className="mt-3 block text-base font-bold leading-snug">{sub.name}</span>
                    <span className="mt-1 block text-sm font-semibold opacity-80">
                      {sub.count.toLocaleString("en-US")} questions
                      {sub.chapterCount > 0 ? ` · ${sub.chapterCount} topics` : ""}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {props.tab === "years" && (
        <section aria-label={`${seg.label} exam sets`} className="mt-3">
          <p className="px-1 pb-2 text-sm text-[var(--dim)]">
            Full set of one exam — full question count kept. Timer 36 sec/question, −0.50 per
            wrong, answers + analysis on submit.
          </p>
          {seg.examSets.length > 20 && (
            <div className="pb-3">
              <label htmlFor="exam-filter" className="sr-only">
                Filter exam sets
              </label>
              <input
                id="exam-filter"
                value={examFilter}
                onChange={(e) => setExamFilter(e.target.value)}
                placeholder={
                  segKey === "bank"
                    ? "Filter — e.g. Agrani, Uttara, Bangladesh Bank…"
                    : "Filter — e.g. NSI, Petrobangla…"
                }
                className="w-full rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 text-base outline-none ring-[var(--accent)] focus:ring-2"
              />
            </div>
          )}
          <ul className="flex flex-col gap-2">
            {examSets.map((e) => (
              <li key={e.key}>
                <button
                  type="button"
                  onClick={() =>
                    props.onPick(
                      makeSetup({
                        mode: "year",
                        segment: segKey,
                        grade: e.grade ?? 0,
                        title: `${e.label} — Full Set`,
                        examSet: e.key,
                        available: e.count,
                      }),
                    )
                  }
                  aria-label={`${e.label} full set, ${e.count} questions`}
                  className="card flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left"
                >
                  <CalendarDays size={20} className="shrink-0 text-[var(--accent)]" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-semibold leading-snug">{e.label}</span>
                    <span className="block text-xs text-[var(--dim)]">
                      full set · {fmtClock(e.count * SECONDS_PER_Q)} limit
                      {e.grade ? ` · Grade ${e.grade}` : ""}
                      {(segKey === "grade" || segKey === "grade1213" || segKey === "grade1420") && !e.year ? " · year not in source" : ""}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block text-lg font-bold leading-none">{e.count}</span>
                    <span className="block text-xs text-[var(--dim)]">questions</span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-[var(--dim)]" />
                </button>
              </li>
            ))}
          </ul>
          {examSets.length === 0 && (
            <p className="py-8 text-center text-sm text-[var(--dim)]">No exam set matches that filter.</p>
          )}
          {segKey === "bcs" && (
            <p className="px-1 pt-3 text-xs leading-relaxed text-[var(--dim)]">
              Counts are the questions available in the bank. 19th BCS has only 50 in the source.
              26th BCS shows the cancelled set and the re-held set together. A few sets are 1–2
              short where the source had no answer, and 36 figure-dependent questions with no
              question text are excluded.
            </p>
          )}
          {segKey !== "bcs" && (
            <p className="px-1 pt-3 text-xs leading-relaxed text-[var(--dim)]">
              Sets are grouped by exam + post + year from the source tags. Questions with no
              answer in the source are excluded from exam mode.
            </p>
          )}
        </section>
      )}
    </div>
  );
}

function modeLabel(mode: string): string {
  switch (mode) {
    case "mixed52":
      return "Mixed Quiz — 52nd Pattern";
    case "year":
      return "Year-wise full set";
    case "wrong":
      return "Wrong Notebook Practice";
    default:
      return "Practice";
  }
}

type SessionRowData = ApiResponse<typeof api, "getHistory">["sessions"][number];

function sessionTitle(r: SessionRowData): string {
  if (r.chapter) return r.chapter;
  if (r.mode === "year" && r.exam && !r.exam.includes("|"))
    return `${titleCaseExam(r.exam)} — Full Set`;
  if (r.subject) return r.subject;
  return modeLabel(r.mode);
}

function sessionSubtitle(r: SessionRowData): string {
  const when = new Date(r.createdAt).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  const parts = [
    SEGMENT_LABELS[r.segment] ?? r.segment,
    when,
    `${r.correct}✓ ${r.wrong}✗ ${r.skipped} skipped`,
  ];
  if (r.timeTakenSec > 0) parts.push(`${fmtClock(r.timeTakenSec)} taken`);
  if (r.chapter && r.subject) parts.push(r.subject);
  return parts.join(" · ");
}

function SessionRow(props: { row: SessionRowData; onOpen: () => void }) {
  const r = props.row;
  const pct = r.total > 0 ? Math.max(0, Math.round((r.score / r.total) * 100)) : 0;
  return (
    <button
      type="button"
      onClick={props.onOpen}
      aria-label={`${sessionTitle(r)}, score ${fmtScore(r.score)} of ${r.total}, ${sessionSubtitle(r)}. Review answers.`}
      className="card flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left"
    >
      <span
        className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-[18px] ${
          pct >= 60
            ? "bg-[#d9f2e2] text-[#0b4a26]"
            : pct >= 35
              ? "bg-[#ffe9c7] text-[#5c3a00]"
              : "bg-[#ffe1e4] text-[#6e1030]"
        }`}
      >
        <span className="text-base font-bold leading-none">{fmtScore(r.score)}</span>
        <span className="text-[10px] font-semibold opacity-80">/{r.total}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-bold leading-snug">{sessionTitle(r)}</span>
        <span className="block text-xs text-[var(--dim)]">{sessionSubtitle(r)}</span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-[var(--dim)]" />
    </button>
  );
}

function BackHeader(props: { title: string; subtitle?: string; onBack: () => void }) {
  return (
    <header className="flex items-start gap-2 pt-4">
      <button
        type="button"
        onClick={props.onBack}
        aria-label="Back"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface)]"
      >
        <ArrowLeft size={19} />
      </button>
      <div className="min-w-0 pt-1">
        <h1 className="text-xl font-bold leading-tight">{props.title}</h1>
        {props.subtitle && <p className="text-sm text-[var(--dim)]">{props.subtitle}</p>}
      </div>
    </header>
  );
}

function ChaptersScreen(props: {
  subject: string;
  onBack: () => void;
  onPick: (setup: Setup) => void;
}) {
  const chapters = useQuery({
    queryKey: ["chapters", props.subject],
    queryFn: () => api.getChapters({ subject: props.subject, segment: "bcs" }),
  });
  const data = chapters.data;

  return (
    <div>
      <BackHeader
        title={props.subject}
        subtitle={data ? `${data.total.toLocaleString("en-US")} questions · pick a topic` : "Loading topics…"}
        onBack={props.onBack}
      />
      {chapters.error && (
        <p role="alert" className="py-8 text-center text-[var(--danger)]">
          Could not load topics.
        </p>
      )}
      {data && (
        <>
          <button
            type="button"
            onClick={() =>
              props.onPick(
                makeSetup({
                  mode: "subject",
                  segment: "bcs",
                  title: props.subject,
                  subject: props.subject,
                  available: data.total,
                }),
              )
            }
            className="card mt-4 flex w-full items-center gap-3 rounded-2xl px-4 py-4 text-left"
          >
            <Shuffle size={20} className="text-[var(--accent)]" />
            <span className="flex-1">
              <span className="block text-base font-bold">Shuffle whole subject</span>
              <span className="block text-xs text-[var(--dim)]">
                10–50 questions from all {data.chapters.length} topics, one timed page
              </span>
            </span>
            <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-sm font-bold text-[var(--accent-strong)]">
              10–50 Q
            </span>
          </button>

          <p className="px-1 pb-2 pt-4 text-sm text-[var(--dim)]">
            Or pick one topic — choose 10, 15, 20, 30 or 50 questions, all on one page.
          </p>
          <ul className="flex flex-col gap-2">
            {data.chapters.map((c, i) => (
              <li key={c.name}>
                <button
                  type="button"
                  onClick={() =>
                    props.onPick(
                      makeSetup({
                        mode: "chapter",
                        segment: "bcs",
                        title: c.name,
                        subject: props.subject,
                        chapter: c.name,
                        available: c.count,
                      }),
                    )
                  }
                  aria-label={`${c.name}, ${c.count} questions`}
                  className="card flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left"
                >
                  <span className="w-6 shrink-0 text-center text-sm font-semibold text-[var(--dim)]">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-medium leading-snug">{c.name}</span>
                    <span className="block text-xs text-[var(--dim)]">
                      {c.count} in bank{c.count < 50 ? " · larger quizzes top up from subject" : ""}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-[var(--surface-alt)] px-2.5 py-1 text-xs font-semibold text-[var(--dim)]">
                    10–50 Q
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-[var(--dim)]" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function SetupScreen(props: {
  setup: Setup;
  onBack: () => void;
  onStart: (title: string, subtitle: string, questions: TestQuestion[]) => void;
}) {
  const { setup } = props;
  const isYear = setup.mode === "year";
  const isWrong = setup.mode === "wrong";
  // User picks the quiz size; 15 is the default. Year sets keep full count;
  // the wrong notebook gives up to the chosen number of mistakes.
  const [picked, setPicked] = useState(setup.initialCount ?? QUIZ_COUNT);
  const count = isYear ? setup.available : Math.min(picked, Math.max(1, setup.available));
  const totalSeconds = count * SECONDS_PER_Q;
  const [error, setError] = useState("");

  const start = useMutation({
    mutationFn: () =>
      api.startPractice({
        mode: setup.mode,
        segment: setup.segment,
        grade: setup.grade,
        subject: setup.subject,
        chapter: setup.chapter,
        exam: setup.exam,
        examSet: setup.examSet,
        count,
      }),
    onSuccess: (data) => props.onStart(setup.mode === "mixed52" ? setup.title : data.title, data.subtitle, data.questions),
    onError: (e) => setError(e instanceof Error ? e.message : "Could not start the quiz."),
  });

  return (
    <div className="rise-in">
      <BackHeader
        title={setup.title}
        subtitle={
          setup.mode === "chapter"
            ? `${setup.subject} · ${setup.available} questions in bank`
            : isYear
              ? `${SEGMENT_LABELS[setup.segment]} · full exam set · original order`
              : setup.mode === "mixed52"
                ? "বাংলা · English · বাংলাদেশ · আন্তর্জাতিক · গণিত — equal share"
                : isWrong
                  ? `${SEGMENT_LABELS[setup.segment]} · ${setup.available} mistakes saved`
                  : `${SEGMENT_LABELS[setup.segment]}${setup.grade > 0 ? ` · Grade ${setup.grade}` : ""} · ${setup.available.toLocaleString("en-US")} questions in bank`
        }
        onBack={props.onBack}
      />

      {!isYear && (
        <section aria-label="How many questions" className="mt-5">
          <h2 className="px-1 pb-2 text-sm font-semibold text-[var(--dim)]">
            How many questions?
          </h2>
          <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Question count">
            {QUIZ_COUNTS.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={picked === n}
                aria-label={`${n} questions, ${fmtClock(n * SECONDS_PER_Q)} time limit`}
                onClick={() => setPicked(n)}
                className={`rounded-[24px] py-3.5 ${
                  picked === n
                    ? "bg-[var(--accent)] text-[var(--on-accent)] shadow-[var(--shadow-lift)]"
                    : "card"
                }`}
              >
                <span className="block text-xl font-bold leading-none">{n}</span>
                <span className={`mt-1 block text-xs font-semibold ${picked === n ? "opacity-85" : "text-[var(--dim)]"}`}>
                  {fmtClock(n * SECONDS_PER_Q)}
                </span>
              </button>
            ))}
          </div>
          {isWrong && setup.available < picked && (
            <p className="px-1 pt-2 text-xs text-[var(--dim)]">
              Notebook has {setup.available} — this quiz will use all {setup.available}.
            </p>
          )}
        </section>
      )}

      <section aria-label="Quiz format" className="ink-panel mt-4 overflow-hidden rounded-[32px] px-5 py-5">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--gold-bright)]">
          <Sparkles size={14} /> {isYear ? "Full-set exam · one page" : "Timed quiz · one page"}
        </p>
        <div className="mt-3 flex items-end gap-5">
          <div>
            <div className="text-4xl font-bold leading-none tracking-tight">{count}</div>
            <div className="mt-1 text-sm text-[var(--on-ink-dim)]">questions, all on one page</div>
          </div>
          <div className="pb-0.5">
            <div className="flex items-center gap-1.5 text-2xl font-bold leading-none tabular-nums">
              <Timer size={24} className="text-[var(--accent)]" />
              {fmtClock(totalSeconds)}
            </div>
            <div className="mt-1 text-sm text-[var(--on-ink-dim)]">
              one time limit · {SECONDS_PER_Q} sec/question
            </div>
          </div>
        </div>

        <ul className="mt-5 flex flex-col gap-2.5 text-sm leading-relaxed">
          <li className="flex gap-2.5">
            <LayoutGrid size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
            <span>
              Scroll through all {count} questions on a single page and answer in any order.
              The timer and answered count stay pinned at the top.
              {setup.mode === "chapter" && setup.available < count
                ? ` This topic has ${setup.available} in the bank, so the rest come from the same subject to reach ${count}.`
                : ""}
              {isYear ? " Questions stay in the original set order, options shuffled." : ""}
              {" "}Every question shows its exam in brackets beside it.
              {setup.mode === "mixed52" ? ` ${count / 5} each from বাংলা, English, বাংলাদেশ, আন্তর্জাতিক, গণিত.` : ""}
            </span>
          </li>
          <li className="flex gap-2.5">
            <EyeOff size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
            <span>
              Choose carefully — an answer cannot be changed once selected. No answers are shown
              during the quiz.
            </span>
          </li>
          <li className="flex gap-2.5">
            <BarChart3 size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
            <span>
              Scoring <strong>+1</strong> correct · <strong>−0.50</strong> wrong · <strong>0</strong> skipped,
              with full analysis: topic accuracy, time used, weak topics to revise. Wrong answers go to your wrong notebook.
            </span>
          </li>
          <li className="flex gap-2.5">
            <Send size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
            <span>
              Submit <strong>any time</strong> — even after 30 seconds — and results show immediately
              and stay saved in your history. Leave or run out of time and the result is still saved.
            </span>
          </li>
        </ul>
      </section>

      {error && (
        <p role="alert" className="mt-3 px-1 text-sm text-[var(--danger)]">
          {error}
        </p>
      )}

      <button
        type="button"
        disabled={start.isPending}
        onClick={() => start.mutate()}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] py-4 text-lg font-bold text-[var(--on-accent)] shadow-[var(--shadow-lift)] disabled:opacity-60"
      >
        <Play size={20} />
        {start.isPending
          ? "Shuffling questions…"
          : `Start quiz · ${count} questions · ${fmtClock(totalSeconds)}`}
      </button>
    </div>
  );
}

function TestScreen(props: {
  setup: Setup;
  title: string;
  subtitle: string;
  questions: TestQuestion[];
  onQuit: () => void;
  onFinish: (result: FinishedTest) => void;
}) {
  const { questions } = props;
  const totalSeconds = questions.length * SECONDS_PER_Q;
  const [chosen, setChosen] = useState<(number | null)[]>(() => questions.map(() => null));
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [saveError, setSaveError] = useState("");
  const finishedRef = useRef(false);
  const hideSavedRef = useRef<FinishedTest | null>(null);
  const secondsLeftRef = useRef(totalSeconds);
  secondsLeftRef.current = secondsLeft;
  const deadlineRef = useRef(0);
  const elapsedSec = () =>
    deadlineRef.current > 0
      ? Math.min(
          totalSeconds,
          Math.max(0, totalSeconds - Math.ceil((deadlineRef.current - Date.now()) / 1000)),
        )
      : Math.min(totalSeconds, totalSeconds - secondsLeftRef.current);

  const answeredCount = chosen.filter((c) => c !== null).length;
  const answeredPct = Math.round((answeredCount / questions.length) * 100);
  const lowTime = secondsLeft <= 60;

  const submit = useMutation({
    mutationFn: (finalChosen: (number | null)[]) =>
      api.submitSession({
        mode: props.setup.mode,
        segment: props.setup.segment,
        subject: props.setup.mode === "year" ? props.title : props.setup.subject,
        chapter: props.setup.chapter,
        exam: props.setup.examSet || props.setup.exam,
        timeTakenSec: elapsedSec(),
        totalTimeSec: totalSeconds,
        today: todayKey(),
        results: questions.map((q, i) => ({
          questionId: q.id,
          chosenText:
            finalChosen[i] === null || finalChosen[i] === undefined
              ? null
              : (q.options[finalChosen[i] as number] ?? null),
        })),
      }),
    onSuccess: (data, finalChosen) => {
      props.onFinish({
        title: props.title,
        mode: props.setup.mode,
        segment: props.setup.segment,
        subject: props.setup.subject,
        chapter: props.setup.chapter,
        questions,
        chosen: finalChosen,
        correct: data.correct,
        wrong: data.wrong,
        skipped: data.skipped,
        score: data.score,
        timeUsedSec: elapsedSec(),
        totalTimeSec: totalSeconds,
      });
    },
    onError: (e) => {
      finishedRef.current = false;
      setSaveError(
        e instanceof Error ? `Could not submit: ${e.message}` : "Could not submit the quiz.",
      );
    },
  });

  const finish = (finalChosen: (number | null)[]) => {
    if (hideSavedRef.current) {
      const result = hideSavedRef.current;
      hideSavedRef.current = null;
      props.onFinish(result);
      return;
    }
    if (finishedRef.current) return;
    finishedRef.current = true;
    submit.mutate(finalChosen);
  };

  // One countdown for the whole set; at zero the quiz auto-submits.
  const chosenRef = useRef(chosen);
  chosenRef.current = chosen;
  useEffect(() => {
    const deadline = Date.now() + totalSeconds * 1000;
    deadlineRef.current = deadline;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        clearInterval(t);
        finish(chosenRef.current);
      }
    };
    const t = setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = (qIndex: number, optionIndex: number) => {
    if (submit.isPending) return;
    // First tap is final: the answer cannot be changed.
    setChosen((prev) =>
      prev.map((c, i) => (i === qIndex && c === null ? optionIndex : c)),
    );
  };

  // Leaving without submitting (closing the app) saves the result
  // synchronously to the local store — no network exists in the APK.
  // If the user comes back (pagehide also fires on backgrounding), show
  // the saved result instead of a dead submit button; never save twice.
  useEffect(() => {
    const onPageHide = () => {
      if (finishedRef.current) return;
      const finalChosen = chosenRef.current;
      if (finalChosen.every((c) => c === null)) return;
      finishedRef.current = true;
      try {
        const data = api.submitSessionSync({
          mode: props.setup.mode,
          segment: props.setup.segment,
          subject: props.setup.mode === "year" ? props.title : props.setup.subject,
          chapter: props.setup.chapter,
          exam: props.setup.examSet || props.setup.exam,
          timeTakenSec: elapsedSec(),
          totalTimeSec: totalSeconds,
          today: todayKey(),
          results: questions.map((q, i) => ({
            questionId: q.id,
            chosenText:
              finalChosen[i] === null || finalChosen[i] === undefined
                ? null
                : (q.options[finalChosen[i] as number] ?? null),
          })),
        });
        hideSavedRef.current = {
          title: props.title, mode: props.setup.mode, segment: props.setup.segment,
          subject: props.setup.subject, chapter: props.setup.chapter, questions,
          chosen: finalChosen, correct: data.correct, wrong: data.wrong,
          skipped: data.skipped, score: data.score,
          timeUsedSec: elapsedSec(), totalTimeSec: totalSeconds,
        };
      } catch {
        finishedRef.current = false;
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible" && hideSavedRef.current) {
        const result = hideSavedRef.current;
        hideSavedRef.current = null;
        props.onFinish(result);
      }
    };
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const w = window as unknown as { __bcsHandleBack?: () => boolean };
    const prev = w.__bcsHandleBack;
    w.__bcsHandleBack = () => { setConfirmQuit(true); return true; };
    return () => { w.__bcsHandleBack = prev; };
  }, []);

  const requestSubmit = () => {
    if (answeredCount < questions.length) setConfirmSubmit(true);
    else finish(chosen);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Fixed exam header, outside the scroll area: never overlaps questions. */}
      <header className="mt-3 shrink-0 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setConfirmQuit(true)}
            aria-label="Leave quiz"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--dim)]"
          >
            <X size={18} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-bold leading-tight">{props.title}</h1>
            <p className="whitespace-nowrap text-xs tabular-nums text-[var(--dim)]">
              {answeredCount}/{questions.length} answered
            </p>
          </div>
          <span
            aria-label={`Time left ${fmtClock(secondsLeft)} of ${fmtClock(totalSeconds)}`}
            className={`shrink-0 text-xl font-bold tabular-nums ${lowTime ? "text-[var(--danger)]" : ""}`}
          >
            {fmtClock(secondsLeft)}
          </span>
          <button
            type="button"
            onClick={() => setShowPalette((v) => !v)}
            aria-expanded={showPalette}
            aria-label="Question palette"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-alt)]"
          >
            <LayoutGrid size={17} />
          </button>
          <button
            type="button"
            disabled={submit.isPending}
            onClick={requestSubmit}
            className="shrink-0 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)] disabled:opacity-60"
          >
            {submit.isPending ? "Submitting…" : "Submit"}
          </button>
        </div>
        <div
          className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--surface-alt)]"
          role="progressbar"
          aria-valuenow={answeredCount}
          aria-valuemin={0}
          aria-valuemax={questions.length}
          aria-label={`${answeredCount} of ${questions.length} answered`}
        >
          <div className="h-full bg-[var(--accent)]" style={{ width: `${answeredPct}%` }} />
        </div>
        {showPalette && (
          <div className="mt-3">
            <div className="grid grid-cols-10 gap-1.5" role="navigation" aria-label="Jump to question">
              {questions.map((q, i) => (
                <button
                  key={q.id}
                  type="button"
                  aria-label={`Go to question ${i + 1}${chosen[i] !== null ? ", answered" : ", unanswered"}`}
                  onClick={() => {
                    setShowPalette(false);
                    document
                      .getElementById(`quiz-q-${i + 1}`)
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className={`rounded-lg py-1.5 text-xs font-bold tabular-nums ${
                    chosen[i] !== null
                      ? "bg-[var(--accent)] text-[var(--on-accent)]"
                      : "bg-[var(--surface-alt)] text-[var(--dim)]"
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <p className="pt-2 text-xs text-[var(--dim)]">
              Filled = answered · plain = unanswered. Tap a number to jump.
            </p>
          </div>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto pb-4">
      <p className="px-1 pt-3 text-sm text-[var(--dim)]">
        {questions.length} questions · {fmtClock(totalSeconds)} · +1 correct, −0.50 wrong, 0
        skipped. An answer cannot be changed once selected.
      </p>

      {confirmQuit && (
        <div className="fixed inset-0 z-40 bg-black/40">
        <div role="alertdialog" aria-label="Leave this quiz?" className="absolute inset-x-4 bottom-24 mx-auto max-w-2xl rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4 shadow-[var(--shadow-lift)]">
          <p className="text-sm">
            Leave now? Your result so far ({answeredCount}/{questions.length} answered) will be
            saved to history.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => finish(chosen)}
              className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]"
            >
              Save result &amp; finish
            </button>
            <button
              type="button"
              onClick={() => setConfirmQuit(false)}
              className="rounded-full bg-[var(--surface-alt)] px-4 py-2 text-sm font-semibold"
            >
              Keep going
            </button>
          </div>
        </div>
        </div>
      )}

      {confirmSubmit && !submit.isPending && (
        <div className="fixed inset-0 z-40 bg-black/40">
          <div
            role="alertdialog"
            aria-label="Submit quiz?"
            className="absolute inset-x-4 bottom-24 mx-auto max-w-2xl rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4 shadow-[var(--shadow-lift)]"
          >
            <p className="text-lg font-bold">Submit quiz?</p>
            <p className="mt-1 text-sm text-[var(--dim)]">
              {answeredCount}/{questions.length} answered
              {answeredCount < questions.length
                ? ` · ${questions.length - answeredCount} unanswered (0 marks)`
                : " · all answered"}
              . Results and analysis show immediately and stay saved in history.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmSubmit(false);
                  finish(chosen);
                }}
                className="flex-1 rounded-full bg-[var(--accent)] py-3 text-base font-bold text-[var(--on-accent)]"
              >
                Submit now
              </button>
              <button
                type="button"
                onClick={() => setConfirmSubmit(false)}
                className="flex-1 rounded-full bg-[var(--surface-alt)] py-3 text-base font-semibold"
              >
                Keep answering
              </button>
            </div>
          </div>
        </div>
      )}

      {/* All questions on one page, like an exam sheet. */}
      <ol aria-label="Quiz questions" className="mt-3 flex flex-col gap-3">
        {questions.map((q, qi) => {
          const showSection =
            props.setup.mode === "year" &&
            (qi === 0 || questions[qi - 1]?.subject !== q.subject);
          const answered = chosen[qi] !== null;
          return (
            <li key={q.id}>
              {showSection && (
                <p className="px-1 pb-2 pt-3 text-base font-bold">{q.subject}</p>
              )}
              <section
                id={`quiz-q-${qi + 1}`}
                aria-label={`Question ${qi + 1} of ${questions.length}`}
                className="scroll-mt-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-4"
              >
                <p className="text-xs text-[var(--dim)]">
                  {qi + 1}. {q.subject}
                  {q.chapter ? ` · ${q.chapter}` : ""}
                </p>
                <p className="mt-1.5 whitespace-pre-line text-base font-semibold leading-relaxed">
                  {q.q}{" "}
                  <span className="text-sm font-bold text-[var(--accent)]">
                    [{q.tag}]
                  </span>
                </p>
                <div
                  className="mt-3 flex flex-col gap-2"
                  role="radiogroup"
                  aria-label={`Options for question ${qi + 1}`}
                >
                  {q.options.map((option, oi) => {
                    const isChosen = chosen[qi] === oi;
                    return (
                      <button
                        key={oi}
                        type="button"
                        role="radio"
                        aria-checked={isChosen}
                        disabled={answered}
                        aria-label={`Question ${qi + 1}, option ${"ABCD"[oi]}: ${option}`}
                        onClick={() => pick(qi, oi)}
                        className={`flex w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left ${
                          isChosen
                            ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                            : "border-[var(--border)] bg-[var(--surface)]"
                        }`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm font-bold ${
                            isChosen
                              ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]"
                              : "border-[var(--border)] text-[var(--dim)]"
                          }`}
                        >
                          {"ABCD"[oi]}
                        </span>
                        <span className="flex-1 text-base leading-relaxed">{option}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </li>
          );
        })}
      </ol>

      {saveError && (
        <p role="alert" className="mt-3 text-sm text-[var(--danger)]">
          {saveError} Tap Submit to try again.
        </p>
      )}

      </div>

      {/* Fixed submit bar, outside the scroll area. */}
      <div className="shrink-0 pb-safe pt-2">
        <button
          type="button"
          disabled={submit.isPending}
          onClick={requestSubmit}
          className="w-full rounded-full bg-[var(--accent)] py-3.5 text-base font-bold text-[var(--on-accent)] disabled:opacity-60"
        >
          {submit.isPending
            ? "Submitting…"
            : `Submit · ${answeredCount}/${questions.length} answered`}
        </button>
      </div>
    </div>
  );
}

interface BreakdownRow {
  label: string;
  total: number;
  correct: number;
  wrong: number;
  skipped: number;
}

function breakdown(
  questions: TestQuestion[],
  chosen: (number | null)[],
  key: (q: TestQuestion) => string,
): BreakdownRow[] {
  const map = new Map<string, BreakdownRow>();
  questions.forEach((q, i) => {
    const label = key(q);
    const row = map.get(label) ?? { label, total: 0, correct: 0, wrong: 0, skipped: 0 };
    row.total += 1;
    const c = chosen[i] ?? null;
    if (c === null) row.skipped += 1;
    else if (c === q.correctIndex) row.correct += 1;
    else row.wrong += 1;
    map.set(label, row);
  });
  return [...map.values()].sort(
    (a, b) => a.correct / a.total - b.correct / b.total || b.total - a.total,
  );
}

function ScoreRing(props: { pct: number; score: number; total: number }) {
  const r = 52;
  const circumference = 2 * Math.PI * r;
  const filled = (Math.min(100, Math.max(0, props.pct)) / 100) * circumference;
  return (
    <div className="relative h-[132px] w-[132px] shrink-0" role="img" aria-label={`Score ${fmtScore(props.score)} of ${props.total}, ${props.pct} percent`}>
      <svg viewBox="0 0 132 132" className="h-full w-full -rotate-90">
        <circle cx="66" cy="66" r={r} fill="none" stroke="var(--surface-alt)" strokeWidth="11" />
        <circle
          cx="66"
          cy="66"
          r={r}
          fill="none"
          stroke="var(--gold-bright)"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference - filled}
          className="ring-anim"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold leading-none tabular-nums">
          {fmtScore(props.score)}
          <span className="text-base text-[var(--on-ink-dim)]">/{props.total}</span>
        </span>
        <span className="mt-1 text-xs font-semibold text-[var(--accent)]">{props.pct}% marks</span>
      </div>
    </div>
  );
}

function ResultScreen(props: {
  result: FinishedTest;
  eyebrow?: string;
  onHome: () => void;
  onAgain: () => void;
  onWrong: () => void;
  onHistory: () => void;
}) {
  const r = props.result;
  const [filter, setFilter] = useState<"all" | "wrong" | "skipped">("all");
  const total = r.questions.length;
  const pct = total > 0 ? Math.max(0, Math.round((r.score / total) * 100)) : 0;
  const attempted = r.correct + r.wrong;
  const accuracy = attempted > 0 ? Math.round((r.correct / attempted) * 100) : 0;
  const avgSec = total > 0 ? Math.round(r.timeUsedSec / total) : 0;

  const verdict =
    pct >= 80
      ? "Excellent — exam-ready pace and accuracy."
      : pct >= 60
        ? "Strong. Fix the wrong topics below and this becomes a top score."
        : pct >= 40
          ? "Getting there. The analysis below shows exactly where marks leaked."
          : "Tough set. Revise the weak topics below, then retake a fresh quiz.";

  // Analysis grouping: subjects when mixed, topics inside one subject,
  // exam source when the whole quiz is a single topic.
  const subjects = breakdown(r.questions, r.chosen, (q) => q.subject);
  const topics = breakdown(r.questions, r.chosen, (q) => q.chapter || q.subject);
  const exams = breakdown(r.questions, r.chosen, (q) => q.tag);
  const group =
    subjects.length > 1
      ? { title: "Subject accuracy", rows: subjects }
      : topics.length > 1
        ? { title: "Topic accuracy", rows: topics }
        : { title: "Accuracy by exam", rows: exams };

  const weakTopics = topics
    .filter((t) => t.wrong + t.skipped > 0)
    .sort((a, b) => b.wrong - a.wrong || b.skipped - a.skipped)
    .slice(0, 5);

  const rows = r.questions
    .map((q, i) => ({ q, chosenIndex: r.chosen[i] ?? null, n: i + 1 }))
    .filter(({ q, chosenIndex }) => {
      if (filter === "wrong") return chosenIndex !== null && chosenIndex !== q.correctIndex;
      if (filter === "skipped") return chosenIndex === null;
      return true;
    });

  return (
    <div className="rise-in">
      <header className="ink-panel mt-4 overflow-hidden rounded-[32px] px-5 py-5">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--gold-bright)]">
          <Trophy size={14} /> {props.eyebrow ?? "Quiz submitted · saved to history"}
        </p>
        <div className="mt-3 flex items-center gap-4">
          <ScoreRing pct={pct} score={r.score} total={total} />
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold leading-tight">{r.title}</h1>
            <p className="mt-1 text-sm leading-relaxed text-[var(--on-ink-dim)]">{verdict}</p>
            <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold">
              <Clock size={15} className="text-[var(--gold-bright)]" />
              {fmtClock(r.timeUsedSec)} used of {fmtClock(r.totalTimeSec)}
              <span className="font-normal text-[var(--on-ink-dim)]">· {avgSec}s/question</span>
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-[var(--accent-soft)] px-2 py-2.5">
            <div className="text-lg font-bold text-[var(--accent-strong)]">{r.correct}</div>
            <div className="text-xs text-[var(--on-ink-dim)]">Correct +{r.correct}</div>
          </div>
          <div className="rounded-2xl bg-[var(--danger-soft)] px-2 py-2.5">
            <div className="text-lg font-bold text-[var(--danger)]">{r.wrong}</div>
            <div className="text-xs text-[var(--on-ink-dim)]">Wrong −{fmtScore(r.wrong * 0.5)}</div>
          </div>
          <div className="rounded-2xl bg-[var(--warn-soft)] px-2 py-2.5">
            <div className="text-lg font-bold text-[var(--warn)]">{r.skipped}</div>
            <div className="text-xs text-[var(--on-ink-dim)]">Skipped 0</div>
          </div>
        </div>
      </header>

      <section aria-label="Quiz analysis" className="card mt-4 rounded-[28px] px-5 py-4">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <BarChart3 size={18} className="text-[var(--accent)]" /> Analysis
        </h2>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-[var(--surface-alt)] px-2 py-2.5">
            <div className="text-lg font-bold">{accuracy}%</div>
            <div className="text-xs text-[var(--dim)]">accuracy of attempted</div>
          </div>
          <div className="rounded-2xl bg-[var(--surface-alt)] px-2 py-2.5">
            <div className="text-lg font-bold">−{fmtScore(r.wrong * 0.5)}</div>
            <div className="text-xs text-[var(--dim)]">lost to negative marking</div>
          </div>
          <div className="rounded-2xl bg-[var(--surface-alt)] px-2 py-2.5">
            <div className="text-lg font-bold">{fmtClock(r.timeUsedSec)}</div>
            <div className="text-xs text-[var(--dim)]">time used · {avgSec}s/Q</div>
          </div>
        </div>

        <h3 className="mt-4 text-sm font-bold">{group.title}</h3>
        <ul className="mt-2 flex flex-col gap-2.5">
          {group.rows.map((row) => {
            const rowPct = row.total > 0 ? Math.round((row.correct / row.total) * 100) : 0;
            return (
              <li key={row.label}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 font-medium leading-snug">{row.label}</span>
                  <span className="shrink-0 tabular-nums text-[var(--dim)]">
                    {row.correct}/{row.total} · {rowPct}%
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--surface-alt)]">
                  <div
                    className={`bar-anim h-full rounded-full ${
                      rowPct >= 70
                        ? "bg-[var(--accent)]"
                        : rowPct >= 40
                          ? "bg-[var(--accent)]"
                          : "bg-[var(--danger)]"
                    }`}
                    style={{ width: `${rowPct}%` }}
                  />
                </div>
                {(row.wrong > 0 || row.skipped > 0) && (
                  <p className="mt-0.5 text-xs text-[var(--dim)]">
                    {row.wrong > 0 ? `${row.wrong} wrong` : ""}
                    {row.wrong > 0 && row.skipped > 0 ? " · " : ""}
                    {row.skipped > 0 ? `${row.skipped} skipped` : ""}
                  </p>
                )}
              </li>
            );
          })}
        </ul>

        <h3 className="mt-4 text-sm font-bold">Needs practice</h3>
        {weakTopics.length === 0 ? (
          <p className="mt-1.5 text-sm text-[var(--dim)]">
            Nothing weak — every topic answered correctly. Take a fresh shuffled quiz to stay sharp.
          </p>
        ) : (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {weakTopics.map((t) => (
              <li
                key={t.label}
                className="rounded-full bg-[var(--danger-soft)] px-3 py-1.5 text-sm font-semibold text-[var(--danger)]"
              >
                {t.label}
                <span className="font-normal">
                  {" "}· {t.wrong > 0 ? `${t.wrong} wrong` : ""}
                  {t.wrong > 0 && t.skipped > 0 ? ", " : ""}
                  {t.skipped > 0 ? `${t.skipped} skipped` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}

        <p className="mt-4 flex items-start gap-2 rounded-2xl bg-[var(--accent-soft)] px-3.5 py-2.5 text-sm leading-relaxed">
          <NotebookPen size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" />
          <span>
            {r.wrong > 0
              ? `${r.wrong} wrong answer${r.wrong === 1 ? "" : "s"} saved to your wrong notebook. Answer them right in a later quiz and they leave the notebook.`
              : "No wrong answers — your wrong notebook stays clean from this quiz."}
          </span>
        </p>
      </section>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={props.onAgain}
          className="flex items-center justify-center gap-1.5 rounded-[var(--radius)] bg-[var(--accent)] px-2 py-3 text-sm font-bold text-[var(--on-accent)]"
        >
          <RotateCcw size={15} /> New {total}-Q quiz
        </button>
        <button
          type="button"
          onClick={props.onWrong}
          className="card flex items-center justify-center gap-1.5 rounded-[var(--radius)] px-2 py-3 text-sm font-semibold"
        >
          <NotebookPen size={15} className="text-[var(--danger)]" /> Wrong notebook
        </button>
        <button
          type="button"
          onClick={props.onHistory}
          className="card flex items-center justify-center gap-1.5 rounded-[var(--radius)] px-2 py-3 text-sm font-semibold"
        >
          <History size={15} className="text-[var(--accent)]" /> Results history
        </button>
        <button
          type="button"
          onClick={props.onHome}
          className="card flex items-center justify-center gap-1.5 rounded-[var(--radius)] px-2 py-3 text-sm font-semibold"
        >
          <BookOpen size={15} className="text-[var(--accent)]" /> Home
        </button>
      </div>

      <h2 className="px-1 pb-1 pt-6 text-base font-bold">Answers &amp; explanations</h2>
      <div className="flex items-center gap-2" role="tablist" aria-label="Review filter">
        {(
          [
            ["all", `All ${total}`],
            ["wrong", `Wrong ${r.wrong}`],
            ["skipped", `Skipped ${r.skipped}`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={filter === key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${
              filter === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "card text-[var(--dim)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <section aria-label="Answer review" className="mt-3 flex flex-col gap-2">
        {rows.length === 0 && (
          <p className="card rounded-[var(--radius)] px-4 py-6 text-center text-sm text-[var(--dim)]">
            Nothing here.
          </p>
        )}
        {rows.map(({ q, chosenIndex, n }) => (
          <ReviewCard key={q.id} n={n} q={q} chosenIndex={chosenIndex} />
        ))}
      </section>

      <p className="px-1 pt-5 text-xs text-[var(--dim)]">
        Answers are third-party compiled, not official answer keys. Old current-affairs
        answers were correct for their exam year.
      </p>
    </div>
  );
}

function ReviewCard(props: { n: number; q: TestQuestion; chosenIndex: number | null }) {
  const { q, chosenIndex } = props;
  const state =
    chosenIndex === null ? "skipped" : chosenIndex === q.correctIndex ? "correct" : "wrong";
  return (
    <article className="card rounded-[var(--radius)] px-4 py-3.5">
      <p className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--dim)]">
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-full text-white ${
            state === "correct" ? "bg-[var(--accent)]" : state === "wrong" ? "bg-[var(--danger)]" : "bg-[var(--warn)]"
          }`}
        >
          {state === "correct" ? <Check size={12} /> : state === "wrong" ? <X size={12} /> : <SkipForward size={12} />}
        </span>
        Q{props.n}
        <span className="rounded-full bg-[var(--gold-soft)] px-2 py-0.5 font-bold text-[var(--gold)]">
          [{q.tag}]
        </span>
        {q.subject}
        {q.chapter ? ` · ${q.chapter}` : ""}
      </p>
      <p className="mt-1.5 whitespace-pre-line text-base font-semibold leading-relaxed">
        {q.q}{" "}
        <span className="text-sm font-bold text-[var(--accent)]">[{q.tag}]</span>
      </p>
      {state === "wrong" && chosenIndex !== null && (
        <p className="mt-1.5 text-sm text-[var(--danger)]">
          Your answer: {q.options[chosenIndex]}
        </p>
      )}
      {state === "skipped" && <p className="mt-1.5 text-sm text-[var(--warn)]">You skipped this.</p>}
      <p className="mt-1 text-sm font-semibold text-[var(--accent)]">
        Correct answer: {q.options[q.correctIndex]}
      </p>
      {q.hint.trim() && (
        <p className="mt-2 whitespace-pre-line rounded-xl bg-[var(--surface-alt)] px-3 py-2 text-sm leading-relaxed">
          <span className="font-bold text-[var(--accent)]">Explanation: </span>
          {q.hint}
        </p>
      )}
    </article>
  );
}

function HistoryScreen(props: { onBack: () => void; onOpen: (sessionId: number) => void }) {
  const [segment, setSegment] = useState<SegmentKey | "">("");
  const history = useQuery({
    queryKey: ["history", segment],
    queryFn: () => api.getHistory({ segment }),
  });
  const performance = useQuery({
    queryKey: ["performance", segment],
    queryFn: () => api.getPerformance({ segment }),
  });
  const sessions = history.data?.sessions ?? [];
  const best = sessions.reduce((m, r) => Math.max(m, r.total > 0 ? r.score / r.total : 0), 0);

  return (
    <div className="rise-in">
      <BackHeader
        title="Results History"
        subtitle={
          history.isPending
            ? "Loading saved results…"
            : sessions.length === 0
              ? "No saved results yet"
              : `${sessions.length} saved result${sessions.length === 1 ? "" : "s"} · best ${Math.round(best * 100)}% marks`
        }
        onBack={props.onBack}
      />
      <SegmentFilterChips value={segment} onChange={setSegment} label="History segment filter" />
      {history.error && (
        <p role="alert" className="py-8 text-center text-[var(--danger)]">
          Could not load history.
        </p>
      )}
      {history.data && sessions.length === 0 && (
        <div className="card mt-6 rounded-2xl px-5 py-10 text-center">
          <History size={36} className="mx-auto text-[var(--dim)]" />
          <p className="mt-2 text-lg font-bold">Nothing saved yet</p>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            Every quiz you submit — early, on time, or by leaving — is kept here with its score,
            time taken and full answer review.
          </p>
        </div>
      )}
      {performance.data && performance.data.subjects.length > 0 && (
        <section aria-label="Subject performance" className="card mt-4 rounded-[28px] px-5 py-4">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <BarChart3 size={18} className="text-[var(--accent)]" /> Subject performance
          </h2>
          <ul className="mt-3 flex flex-col gap-2.5">
            {performance.data.subjects.map((row) => (
              <li key={row.subject}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 font-medium leading-snug">{row.subject}</span>
                  <span className="shrink-0 tabular-nums text-[var(--dim)]">
                    {row.correct}/{row.attempted} · {row.accuracy}%
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--surface-alt)]">
                  <div
                    className={`bar-anim h-full rounded-full ${row.accuracy >= 70 ? "bg-[var(--accent)]" : row.accuracy >= 40 ? "bg-[var(--accent)]" : "bg-[var(--danger)]"}`}
                    style={{ width: `${row.accuracy}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
          {performance.data.weakTopics.length > 0 && (
            <>
              <h3 className="mt-4 text-sm font-bold">Weakest topics</h3>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {performance.data.weakTopics.map((t) => (
                  <li key={`${t.subject}-${t.topic}`} className="rounded-full bg-[var(--danger-soft)] px-3 py-1.5 text-sm font-semibold text-[var(--danger)]">
                    {t.topic} · {t.accuracy}%
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
      <ul aria-label="Saved results" className="mt-4 flex flex-col gap-2">
        {sessions.map((r) => (
          <li key={r.id}>
            <SessionRow row={r} onOpen={() => props.onOpen(r.id)} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReviewScreen(props: {
  sessionId: number;
  onBack: () => void;
  onHome: () => void;
  onWrong: (segment: SegmentKey) => void;
  onHistory: () => void;
  onAgain: (setup: Setup) => void;
}) {
  const review = useQuery({
    queryKey: ["session-review", props.sessionId],
    queryFn: () => api.getSessionReview({ sessionId: props.sessionId }),
  });
  const data = review.data;

  if (review.isPending) {
    return (
      <div>
        <BackHeader title="Saved result" subtitle="Loading review…" onBack={props.onBack} />
      </div>
    );
  }
  if (review.error || !data) {
    return (
      <div>
        <BackHeader title="Saved result" onBack={props.onBack} />
        <p role="alert" className="py-8 text-center text-[var(--danger)]">
          Could not load this saved result.
        </p>
      </div>
    );
  }

  const r = data.session;
  const mode = (["chapter", "subject", "year", "mixed52", "wrong"].includes(r.mode)
    ? r.mode
    : "subject") as Mode;
  const result: FinishedTest = {
    title: sessionTitle(r),
    mode,
    segment: (["bcs", "bank", "grade", "grade1213", "grade1420"].includes(r.segment) ? r.segment : "bcs") as SegmentKey,
    subject: r.subject,
    chapter: r.chapter,
    questions: data.questions,
    chosen: data.chosen,
    correct: r.correct,
    wrong: r.wrong,
    skipped: r.skipped,
    score: r.score,
    timeUsedSec: r.timeTakenSec,
    totalTimeSec: r.totalTimeSec || r.total * SECONDS_PER_Q,
  };
  const when = new Date(r.createdAt).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <div>
      <BackHeader title="Saved result" subtitle={`${when} · from your history`} onBack={props.onBack} />
      <ResultScreen
        result={result}
        eyebrow={`Saved result · ${when}`}
        onHome={props.onHome}
        onWrong={() => props.onWrong(result.segment)}
        onHistory={props.onHistory}
        onAgain={() =>
          props.onAgain(
            makeSetup({
              mode,
              segment: result.segment,
              title: sessionTitle(r),
              subject: mode === "year" || mode === "wrong" ? "" : r.subject,
              chapter: r.chapter,
              exam: r.exam.includes("|") ? "" : r.exam,
              examSet: r.exam.includes("|") ? r.exam : "",
              available: r.total,
              initialCount: r.total,
            }),
          )
        }
      />
    </div>
  );
}

function WrongScreen(props: {
  initialSegment: SegmentKey | "";
  onBack: () => void;
  onPractice: (segment: SegmentKey, count: number) => void;
}) {
  const queryClient = useQueryClient();
  const [segment, setSegment] = useState<SegmentKey | "">(props.initialSegment);
  const notebook = useQuery({
    queryKey: ["wrong", segment],
    queryFn: () => api.getWrongNotebook({ segment }),
  });
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [error, setError] = useState("");

  const remove = useMutation({
    mutationFn: (questionId: number) => api.removeWrong({ questionId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["wrong"] });
      void queryClient.invalidateQueries({ queryKey: ["home"] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Could not remove."),
  });

  const items = notebook.data?.items ?? [];

  return (
    <div>
      <BackHeader
        title="Wrong Notebook"
        subtitle={
          notebook.isPending
            ? "Loading…"
            : items.length === 0
              ? "No mistakes saved yet"
              : `${items.length} question${items.length === 1 ? "" : "s"} to fix — answer right in a test and it leaves the notebook`
        }
        onBack={props.onBack}
      />
      <SegmentFilterChips value={segment} onChange={setSegment} label="Wrong notebook segment filter" />

      {error && (
        <p role="alert" className="mt-3 text-sm text-[var(--danger)]">
          {error}
        </p>
      )}

      {items.length > 0 && segment !== "" && (
        <button
          type="button"
          onClick={() => props.onPractice(segment, items.length)}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] py-3.5 text-base font-bold text-[var(--on-accent)]"
        >
          <Shuffle size={18} /> Practice {SEGMENT_LABELS[segment]} mistakes — choose 10–50
        </button>
      )}
      {items.length > 0 && segment === "" && (
        <p className="mt-4 px-1 text-center text-sm text-[var(--dim)]">
          Pick BCS, Bank, Grade 9/10, Grade 12-13 or Grade 14-20 above to practice that segment&apos;s mistakes.
        </p>
      )}

      {notebook.data && items.length === 0 && (
        <div className="card mt-6 rounded-[var(--radius)] px-4 py-10 text-center">
          <NotebookPen size={32} className="mx-auto text-[var(--dim)]" />
          <p className="mt-2 text-base font-semibold">Notebook is empty</p>
          <p className="mt-1 text-sm text-[var(--dim)]">
            Wrong answers from any test land here automatically, so you can re-practice only your mistakes.
          </p>
        </div>
      )}

      <section aria-label="Wrong questions" className="mt-4 flex flex-col gap-2">
        {items.map((item) => (
          <WrongCard
            key={item.questionId}
            item={item}
            revealed={revealed.has(item.questionId)}
            onToggle={() =>
              setRevealed((prev) => {
                const next = new Set(prev);
                if (next.has(item.questionId)) next.delete(item.questionId);
                else next.add(item.questionId);
                return next;
              })
            }
            onRemove={() => remove.mutate(item.questionId)}
          />
        ))}
      </section>
    </div>
  );
}

function WrongCard(props: {
  item: WrongItem;
  revealed: boolean;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const { item } = props;
  return (
    <article className="card rounded-[var(--radius)] px-4 py-3.5">
      <p className="text-xs font-medium text-[var(--dim)]">
        <span className="font-bold text-[var(--accent)]">[{item.tag}]</span> ·{" "}
        {SEGMENT_LABELS[item.segment] ?? item.segment} · {item.subject}
        {item.chapter ? ` · ${item.chapter}` : ""}
        {item.timesWrong > 1 && (
          <span className="ml-2 rounded-full bg-[var(--danger-soft)] px-2 py-0.5 font-bold text-[var(--danger)]">
            wrong {item.timesWrong}×
          </span>
        )}
      </p>
      <p className="mt-1.5 whitespace-pre-line text-base font-semibold leading-relaxed">
        {item.q}{" "}
        <span className="text-sm font-bold text-[var(--accent)]">[{item.tag}]</span>
      </p>
      {props.revealed && (
        <>
          <p className="mt-2 text-sm font-semibold text-[var(--accent)]">
            Correct answer: {item.answerText}
          </p>
          {item.hint.trim() && (
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[var(--dim)]">{item.hint}</p>
          )}
        </>
      )}
      <div className="mt-2.5 flex gap-2">
        <button
          type="button"
          onClick={props.onToggle}
          aria-expanded={props.revealed}
          className="flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3.5 py-1.5 text-sm font-semibold text-[var(--accent)]"
        >
          {props.revealed ? <EyeOff size={15} /> : <Eye size={15} />}
          {props.revealed ? "Hide answer" : "Show answer"}
        </button>
        <button
          type="button"
          onClick={props.onRemove}
          aria-label="Remove from wrong notebook"
          className="flex items-center gap-1.5 rounded-full bg-[var(--surface-alt)] px-3.5 py-1.5 text-sm font-semibold text-[var(--dim)]"
        >
          <Trash2 size={15} /> I know this now
        </button>
      </div>
    </article>
  );
}

function SearchScreen(props: { segments: SegmentData[]; onBack: () => void }) {
  const [query, setQuery] = useState("");
  const [segment, setSegment] = useState<SegmentKey | "">("");
  const [subject, setSubject] = useState("");
  const subjects =
    segment === ""
      ? [...new Set(props.segments.flatMap((seg) => seg.subjects.map((x) => x.name)))]
      : (props.segments.find((seg) => seg.key === segment)?.subjects.map((x) => x.name) ?? []);
  const [error, setError] = useState("");
  const [revealed, setRevealed] = useState<Set<number>>(new Set());

  const search = useMutation({
    mutationFn: () => api.searchQuestions({ query: query.trim(), subject, segment }),
    onSuccess: () => setError(""),
    onError: (e) => setError(e instanceof Error ? e.message : "Search failed."),
  });

  const results = search.data?.results ?? [];
  const canSearch = query.trim().length >= 2 && !search.isPending;

  return (
    <div>
      <BackHeader title="Search questions" subtitle="Question, exam tag, topic or subject — BCS, Bank, Grade 9–11, 12–13 and 14–20" onBack={props.onBack} />

      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim().length < 2) {
            setError("Type at least 2 characters to search.");
            return;
          }
          search.mutate();
        }}
      >
        <label htmlFor="search-query" className="sr-only">
          Search text
        </label>
        <div className="flex gap-2">
          <input
            id="search-query"
            value={query}
            onChange={(e) => { setQuery(e.target.value); search.reset(); }}
            placeholder="Search question or topic — e.g. সংবিধান, শতকরা, preposition…"
            maxLength={120}
            className="min-w-0 flex-1 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 text-base outline-none ring-[var(--accent)] focus:ring-2"
          />
          <button
            type="submit"
            disabled={!canSearch}
            className="flex shrink-0 items-center gap-1.5 rounded-[var(--radius)] bg-[var(--accent)] px-4 py-3 text-base font-bold text-[var(--on-accent)] disabled:opacity-50"
          >
            <Search size={17} /> Search
          </button>
        </div>
        <label htmlFor="search-segment" className="mt-3 block text-sm font-semibold text-[var(--dim)]">
          Segment
        </label>
        <select
          id="search-segment"
          value={segment}
          onChange={(e) => {
            setSegment(e.target.value as SegmentKey | "");
            setSubject("");
            search.reset();
          }}
          className="mt-1 w-full rounded-[var(--radius)] bg-[var(--surface)] px-3 py-3 text-base"
        >
          <option value="">All segments</option>
          <option value="bcs">BCS</option>
          <option value="bank">Bank</option>
          <option value="grade">Other Grade 9/10</option>
          <option value="grade1213">Govt Grade 12-13</option>
          <option value="grade1420">Govt Grade 14-20</option>
        </select>
        <label htmlFor="search-subject" className="mt-3 block text-sm font-semibold text-[var(--dim)]">
          Subject
        </label>
        <select
          id="search-subject"
          value={subject}
          onChange={(e) => { setSubject(e.target.value); search.reset(); }}
          className="mt-1 w-full rounded-[var(--radius)] bg-[var(--surface)] px-3 py-3 text-base"
        >
          <option value="">All subjects</option>
          {subjects.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </form>

      {error && (
        <p role="alert" className="mt-3 text-sm text-[var(--danger)]">
          {error}
        </p>
      )}
      {search.isPending && <p className="py-8 text-center text-[var(--dim)]">Searching…</p>}
      {search.data && (
        <p className="px-1 pt-4 text-sm text-[var(--dim)]" role="status">
          {search.data.totalMatches} match{search.data.totalMatches === 1 ? "" : "es"}
          {search.data.totalMatches > results.length ? ` — showing first ${results.length}` : ""}
        </p>
      )}

      <section aria-label="Search results" className="mt-2 flex flex-col gap-2">
        {results.map((item) => (
          <SearchCard
            key={item.id}
            item={item}
            revealed={revealed.has(item.id)}
            onToggle={() =>
              setRevealed((prev) => {
                const next = new Set(prev);
                if (next.has(item.id)) next.delete(item.id);
                else next.add(item.id);
                return next;
              })
            }
          />
        ))}
      </section>
    </div>
  );
}

function SearchCard(props: { item: SearchResult; revealed: boolean; onToggle: () => void }) {
  const { item } = props;
  return (
    <article className="card rounded-[var(--radius)] px-4 py-3.5">
      <p className="text-xs font-medium text-[var(--dim)]">
        <span className="font-bold text-[var(--accent)]">[{item.tag}]</span> ·{" "}
        {SEGMENT_LABELS[item.segment] ?? item.segment} · {item.subject}
        {item.chapter ? ` · ${item.chapter}` : ""}
      </p>
      <p className="mt-1.5 whitespace-pre-line text-base font-semibold leading-relaxed">
        {item.q}{" "}
        <span className="text-sm font-bold text-[var(--accent)]">[{item.tag}]</span>
      </p>
      <ul className="mt-2 grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
        {item.options.map((option, i) => (
          <li
            key={i}
            className={
              props.revealed && i === item.answerIndex
                ? "font-bold text-[var(--accent)]"
                : "text-[var(--dim)]"
            }
          >
            {"ABCD"[i]}. {option}
          </li>
        ))}
      </ul>
      {props.revealed && item.hint.trim() && (
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[var(--dim)]">{item.hint}</p>
      )}
      <button
        type="button"
        onClick={props.onToggle}
        aria-expanded={props.revealed}
        className="mt-2.5 flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3.5 py-1.5 text-sm font-semibold text-[var(--accent)]"
      >
        {props.revealed ? <EyeOff size={15} /> : <Eye size={15} />}
        {props.revealed ? "Hide answer" : "Show answer"}
      </button>
    </article>
  );
}
