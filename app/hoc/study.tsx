"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChartColumn,
  Check,
  ChevronRight,
  Clock3,
  CircleHelp,
  Download,
  FileText,
  GraduationCap,
  Languages,
  Layers,
  LayoutGrid,
  LoaderCircle,
  LogOut,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  BookPlus,
  Monitor,
  RotateCcw,
  Route,
  Search,
  Settings,
  Sparkles,
  X,
  LibraryBig,
  Keyboard,
} from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import {
  cardItems,
  cardsOf,
  completedTopics,
  placeOf,
  type Dashboard,
  type Lesson,
  type Receipt,
  type Summary,
  type Track,
} from "@/lib/study/types";
import { buildDeck, dayFormatter } from "@/lib/study/review";
import { buildSmartFlow, lessonAfter, nextLesson, type SmartFlow } from "@/lib/study/session-flow";
import { motivation } from "@/lib/study/skills";
import { branchNames } from "@/lib/study/passage";
import { missingBefore, PAGE, searchLessons } from "@/lib/study/search";
import type { Seed } from "@/lib/study/select";
import type { Link as NoteLink } from "@/lib/study/words";
import {
  addGoal,
  addTopics,
  emptyPlan,
  type Revision,
} from "@/lib/study/plan";
import { Pager } from "@/components/pager";
import { ToTop } from "@/components/to-top";
import { GUIDE } from "@/lib/nav";
import { paged } from "@/lib/paging";
import { request } from "./request";
import LessonView from "./lesson";
import PlanView, { type Draft } from "./plan";
import Agenda from "./agenda";
import Activity from "./activity";
import Drafts from "./draft";
import { useConfirm } from "./confirm";
import { Empty } from "./empty";
import Exams from "./exam";
import FirstSteps from "./first-steps";
import Shortcuts from "./shortcuts";
import { Notes, Words } from "./notebook";
import PacksView from "./packs";
import Palette from "./palette";
import ReportView from "./report";
import { WeeklySummary } from "./weekly-summary";
import { startOfWeek, weeklyReport } from "@/lib/study/analytics/series";
import PracticeHub from "./practice-hub";
import { parseHash, toHash, type Paging, type RouteState } from "./route-state";
import SentenceOrder from "./order";
import SettingsHub from "./settings-hub";
import SmartSession from "./smart-session";
import { KnowledgeNav } from "@/components/knowledge-nav";
import { ReadingShelf } from "@/components/reading";
import LessonGroup from "./lesson-group";
import { groupFor } from "@/lib/study/typing-groups";
import QuickPanel, { type PanelMode } from "./quick-panel";
import WebDecks, { type DeckDraft } from "./web-decks";
import { Reminders } from "./settings";
import { setServerGeminiReady } from "./typing-prefs";
import { kindNames, LockScreen, stamp, SyncBar, useDevice } from "./device";
import {
  dropShell,
  expire,
  getDevice,
  lock,
  onSynced,
  readKept,
  startDevice,
  sync,
  watchIdle,
  writeKept,
} from "@/lib/study/device";
import Link from "next/link";

type InstallEvent = Event & { prompt: () => Promise<void> };
const tracks: Track[] = ["TOEIC", "IELTS", "HSK", "Tiếng Anh", "Tiếng Trung", "Kiến thức", "FIFO"];
const navigation = [
  { id: "today", label: "Hôm nay", icon: LayoutGrid },
  { id: "practice", label: "Luyện tập", icon: Layers },
  { id: "library", label: "Bài học", icon: BookOpen },
  { id: "plan", label: "Lộ trình", icon: Route },
  { id: "report", label: "Tiến độ", icon: ChartColumn },
] as const;
const names: Partial<Record<Track, string>> = {
  TOEIC: "Tiếng Anh công sở",
  IELTS: "Tiếng Anh học thuật",
  HSK: "Tiếng Trung",
  "Tiếng Anh": "Tiếng Anh bổ sung & gói có sẵn",
  "Tiếng Trung": "Tiếng Trung bổ sung",
  "Kiến thức": "Các lĩnh vực của tôi",
  FIFO: "Ví dụ kỹ thuật",
};
// The level that every deck of the owner has, whatever its language.
const OWN = "Bộ của tôi";
const LESSONS: RouteState = { view: "library", tab: "lessons" };
// What the button that leaves a lesson says.
const backNames: Record<RouteState["view"], string> = {
  today: "Hôm nay",
  practice: "Luyện tập",
  library: "Bài học",
  plan: "Lộ trình",
  report: "Tiến độ",
  settings: "Cài đặt",
  lesson: "Bài học",
};
// What a click on the main navigation opens.
const home = {
  today: { view: "today" },
  practice: { view: "practice", tab: "due" },
  library: LESSONS,
  plan: { view: "plan" },
  report: { view: "report", tab: "overview" },
} satisfies Record<(typeof navigation)[number]["id"], RouteState>;

// The encrypted pack survives signing out, everything readable does not.
async function leave() {
  await expire();
  if (getDevice().status === "none") await dropShell();
  await signOutAction();
}

function outcome(e: Receipt, corrected: Set<string | undefined>) {
  if (e.kind === "recall")
    return corrected.has(e.id)
      ? "Đã sửa"
      : e.response === "remember"
        ? "Nhớ"
        : "Quên";
  if (e.passage)
    return e.passage.self
      ? e.passage.self === "good"
        ? "Tự chấm đạt"
        : "Luyện lại"
      : e.accuracy === undefined
        ? "Chờ chấm"
        : e.accuracy + "%";
  if (e.lab) return e.lab.checks.every(Boolean) ? "Đạt" : "Chưa đạt";
  if (e.practice?.phase === "copy") return "Chép";
  if (e.practice?.phase === "correction") return "Gõ sửa";
  if (e.correct === undefined) return e.kind === "quiz" ? "Chờ chấm" : "Đã học";
  return e.correct ? "Đúng" : "Chưa đúng";
}

function Badge({ track }: { track: Track }) {
  const Icon =
    track === "TOEIC"
      ? Layers
      : track === "IELTS"
        ? GraduationCap
        : track === "HSK"
          ? Languages
          : BookOpen;
  return (
    <span className={"sh-icon " + (track === "Kiến thức" ? "knowledge" : track)}>
      <Icon size={22} />
    </span>
  );
}

function Install() {
  const [install, setInstall] = useState<InstallEvent>();
  const [standalone, setStandalone] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const onInstall = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallEvent);
    };
    const installed = () => setStandalone(true);
    if (window.matchMedia("(display-mode: standalone)").matches) installed();
    window.addEventListener("beforeinstallprompt", onInstall);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", onInstall);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  if (standalone) return null;
  return (
    <>
      <button
        className="sh-install"
        aria-label="Cài ứng dụng"
        title="Cài ứng dụng"
        onClick={() => dialog.current?.showModal()}
      >
        <Monitor size={17} />
        <span>Cài ứng dụng</span>
      </button>
      <dialog ref={dialog}>
        <button
          className="sh-close"
          aria-label="Đóng"
          onClick={() => dialog.current?.close()}
        >
          <X size={19} />
        </button>
        <Monitor size={32} />
        <h2>Cài Study Hub trên Windows</h2>
        <p>
          Mở trang này bằng Edge trên máy cá nhân. Chọn biểu tượng cài ứng dụng
          ở thanh địa chỉ hoặc mở menu Ứng dụng và chọn cài trang này.
        </p>
        <p>
          Muốn học khi mất mạng, mở Cài đặt, chọn Thiết bị & Dữ liệu, tin cậy máy này
          rồi tải bài về.
          Bản thử cần máy chủ local chạy ở cùng cổng.
        </p>
        {install && (
          <button
            className="sh-primary"
            onClick={async () => {
              await install.prompt();
              setInstall(undefined);
              dialog.current?.close();
            }}
          >
            <Download size={16} /> Cài ứng dụng
          </button>
        )}
      </dialog>
    </>
  );
}

export default function Study({
  demo,
  hasLegacyLibrary = false,
  hasEnvGemini = false,
}: {
  demo: boolean;
  hasLegacyLibrary?: boolean;
  hasEnvGemini?: boolean;
}) {
  useEffect(() => {
    setServerGeminiReady(hasEnvGemini);
  }, [hasEnvGemini]);
  const [route, setRoute] = useState<RouteState>({ view: "today" });
  const { view } = route;
  // The address this page last wrote or read, so one move is never handled twice.
  const address = useRef<string>(undefined);
  const [data, setData] = useState<Dashboard>();
  const [selected, setSelected] = useState<{
    lesson: Lesson;
    digest: string;
  }>();
  const track = (route.view === "library" && tracks.find((t) => t === route.track)) || "";
  const own = route.view === "library" && route.track === OWN;
  const [level, setLevel] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tag, setTag] = useState("");
  const [progress, setProgress] = useState("");
  const [duration, setDuration] = useState("");
  const [focused, setFocused] = useState(false);
  const [fontSize, resize] = useState(() => {
    try {
      const size = Number(window.localStorage.getItem("studyhub:reader-size"));
      return size >= 15 && size <= 23 ? size : 17;
    } catch {
      // No window on the server, or storage is not allowed.
      return 17;
    }
  });
  const setFontSize = (size: number) => {
    resize(size);
    try {
      window.localStorage.setItem("studyhub:reader-size", String(size));
    } catch {
      // Ignore restricted storage
    }
  };
  const libraryPosition = useRef(0);
  // Today's sitting while it runs, as it was put together at the start.
  const [sitting, setSitting] = useState<SmartFlow>();
  const [weeklySeen, setWeeklySeen] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try {
      return window.localStorage.getItem("studyhub:weekly-seen") ?? "";
    } catch {
      return "";
    }
  });
  const [draft, setDraft] = useState<Draft>();
  const [deckDraft, setDeckDraft] = useState<DeckDraft>();
  // Writing something down next to the open lesson.
  const [panel, setPanel] = useState<{ mode: PanelMode; link?: NoteLink; seed?: Seed }>();
  // The note that was picked in the search over everything.
  const [notePicked, setNotePicked] = useState("");
  // Where the open lesson was opened from.
  const [origin, setOrigin] = useState<RouteState>(LESSONS);
  const [question, ask] = useConfirm();
  const shortcuts = useRef<HTMLDialogElement>(null);
  const [loadedAt, setLoadedAt] = useState("");
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState("");
  const device = useDevice();
  const generation = useRef(0);
  const activity = useRef(0);
  const refresh = useCallback(async () => {
    const version = ++generation.current;
    try {
      const next = await request<Dashboard>();
      if (generation.current === version) {
        setData(next);
        if (!getDevice().offline)
          setLoadedAt(new Date().toLocaleTimeString("vi-VN"));
        setError("");
      }
      // The session was just confirmed, so waiting answers may go out.
      if (!getDevice().offline) void sync().catch(() => undefined);
    } catch (e) {
      if (generation.current === version)
        setError(e instanceof Error ? e.message : "Lỗi tải dữ liệu");
    }
  }, []);
  async function reloadKnowledge() {
    setImporting(true);
    setImportMessage("");
    try {
      const { knowledge } = await request<{ knowledge: number }>("?refresh", {});
      await refresh();
      setImportMessage(`Đã nạp ${knowledge} bài kiến thức từ kho trên máy, gồm cả bản nháp.`);
    } catch (e) {
      setImportMessage(e instanceof Error ? e.message : "Chưa nạp được kho.");
    } finally {
      setImporting(false);
    }
  }
  useEffect(() => {
    const reload = () => {
      void refresh();
    };
    // A page restored by the Back button may belong to a session that has ended.
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    const timer = setTimeout(() => void startDevice().then(reload), 0);
    const stop = onSynced(reload);
    window.addEventListener("pageshow", restored);
    window.addEventListener("focus", reload);
    window.addEventListener("online", reload);
    return () => {
      clearTimeout(timer);
      stop();
      window.removeEventListener("pageshow", restored);
      window.removeEventListener("focus", reload);
      window.removeEventListener("online", reload);
    };
  }, [refresh]);
  // A trusted machine locks, any other one signs out.
  useEffect(
    () =>
      watchIdle(() => {
        if (getDevice().status === "open") lock();
        else if (!demo) void leave();
      }),
    [demo],
  );
  // Not loaded yet is not the same as no network: ask, and only then use the offline rule.
  async function currentOwner() {
    if (getDevice().offline) return undefined;
    if (data) return data.owner;
    return Promise.race([
      request<Dashboard>().then((d) => d.owner, () => undefined),
      new Promise<undefined>((done) => setTimeout(() => done(undefined), 5000)),
    ]);
  }
  async function signOut() {
    const { waiting } = device;
    const message = waiting
      ? `Còn ${waiting} lượt chưa gửi. Đăng xuất thì các lượt này vẫn nằm trong gói đã mã hóa và gửi khi bạn đăng nhập lại.`
      : "Đăng xuất khỏi Study Hub trên máy này?";
    if (await ask(message, { ok: "Đăng xuất", cancel: "Ở lại" })) void leave();
  }
  const trusted = device.status === "open";
  // Back, Forward, F5 and a link from outside all arrive here.
  useEffect(() => {
    const read = () => {
      const { hash } = location;
      if (hash === address.current) return;
      // F5 forgets the filter, so page 3 of the filtered list is not page 3 of this one.
      const stale = address.current === undefined && history.state?.filtered;
      address.current = hash;
      const next = parseHash(hash);
      if (stale && "page" in next) {
        delete next.page;
        address.current = toHash(next);
        history.replaceState(null, "", address.current);
      }
      // The Windows helper opens /hoc#tra=term. The part after # never leaves this machine,
      // and it does not stay in the history either.
      if (hash.startsWith("#tra=")) {
        history.replaceState(null, "", location.pathname);
        address.current = "";
      }
      ++activity.current;
      setLoading(false);
      setSitting(undefined);
      setPanel(undefined);
      setRoute(next);
    };
    const first = setTimeout(read, 0);
    window.addEventListener("popstate", read);
    window.addEventListener("hashchange", read);
    return () => {
      clearTimeout(first);
      window.removeEventListener("popstate", read);
      window.removeEventListener("hashchange", read);
    };
  }, []);
  // An unsaved path survives closing the app, but only inside the encrypted pack.
  // The stored draft is read before the first write, so opening never erases it.
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    let current = true;
    if (trusted)
      void Promise.resolve(readKept<Draft>("draft")).then((saved) => {
        if (!current) return;
        setDraft((now) => now ?? saved);
        setRestored(true);
      });
    return () => {
      current = false;
      setRestored(false);
    };
  }, [trusted]);
  useEffect(() => {
    if (restored) void writeKept("draft", draft).catch(() => undefined);
  }, [restored, draft]);
  const locked =
    device.status === "locked" && (!data || data.owner === device.owner);
  // Shows a screen and writes it into the address. Everything else on the page stays.
  function navigate(next: RouteState, replace = false) {
    const hash = toHash(next);
    if (hash !== address.current) {
      history[replace ? "replaceState" : "pushState"](null, "", hash);
      address.current = hash;
    }
    setSitting(undefined);
    setPanel(undefined);
    setNotePicked("");
    setRoute(next);
  }
  // Another page of the same list. Unlike a new screen, whatever is open or typed stays.
  const page = ("page" in route && route.page) || 1;
  const turn: Paging["turn"] = (to, { replace = false, filtered = false } = {}) => {
    if (route.view !== "library" && route.view !== "practice" && route.view !== "report") return;
    const next: RouteState = { ...route, page: to > 1 ? to : undefined };
    const hash = toHash(next);
    if (hash !== address.current) history[replace ? "replaceState" : "pushState"](filtered ? { filtered } : null, "", hash);
    address.current = hash;
    setRoute(next);
  };
  const paging = { page, turn };
  const refilter = () => { if (page > 1) turn(1, { replace: true }); };
  function begin(next: SmartFlow) {
    ++activity.current;
    setLoading(false);
    setSitting(next);
    window.scrollTo(0, 0);
  }
  function clearFilters() {
    setQuery("");
    setLevel("");
    setProgress("");
    setDuration("");
    setTag("");
  }
  // A new screen from its beginning.
  function go(next: RouteState) {
    ++activity.current;
    setLoading(false);
    setSelected(undefined);
    clearFilters();
    navigate(next);
    window.scrollTo(0, 0);
  }
  function filter(t: Track | typeof OWN | "") {
    navigate({ view: "library", tab: "lessons", ...(t ? { track: t } : {}) }, true);
    setTag("");
    setLevel("");
  }
  async function open(item: Summary, order = false) {
    const version = ++activity.current;
    setLoading(true);
    setError("");
    try {
      const next = await request<{ lesson: Lesson; digest: string }>(
        "?topic=" + encodeURIComponent(item.id),
      );
      if (version === activity.current) {
        setSelected(next);
        if (view !== "lesson") {
          setOrigin(route);
          libraryPosition.current = view === "library" ? window.scrollY : 0;
          setFocused(false);
        }
        navigate({
          view: "lesson",
          topicId: item.id,
          ...(order && next.lesson.item.revision === item.revision ? { mode: "order" as const } : {}),
        });
        window.scrollTo(0, 0);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể mở bài.");
    } finally {
      if (version === activity.current) setLoading(false);
    }
  }
  // In a row of tabs that scrolls, the chosen one is in sight.
  useEffect(() => {
    for (const bar of document.querySelectorAll<HTMLElement>(".sh-choicebar")) {
      const on = bar.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (on && bar.scrollWidth > bar.clientWidth)
        bar.scrollLeft = on.offsetLeft - bar.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2;
    }
  }, [route]);
  // A lesson that came from the address and not from a click still has to be fetched.
  const wanted = route.view === "lesson" ? route.topicId : undefined;
  const absent = !!wanted && selected?.lesson.item.id !== wanted;
  // The tab of the browser says which screen or lesson this is.
  const screen = (wanted && !absent && selected?.lesson.item.title) || backNames[view];
  useEffect(() => {
    document.title = screen + " · Study Hub";
  }, [screen]);
  useEffect(() => {
    if (!data || !wanted || !absent) return;
    let current = true;
    request<{ lesson: Lesson; digest: string }>("?topic=" + encodeURIComponent(wanted)).then(
      (next) => {
        if (!current) return;
        setSelected(next);
        setError("");
      },
      (e: Error) => current && setError(e.message),
    );
    return () => {
      current = false;
    };
  }, [data, wanted, absent]);
  function save(event: Receipt) {
    ++generation.current;
    setData((prev) => {
      if (!prev) return prev;
      // Move past midnight with the server clock. A replayed receipt can be older.
      const day = dayFormatter(prev.timezone)(event.at);
      return {
        ...prev,
        today: day > prev.today ? day : prev.today,
        events: [event, ...prev.events.filter((x) => x.id !== event.id)],
      };
    });
  }
  // Locks the chosen topics on today in a draft. The path screen asks before saving it.
  function commit(topics: string[]) {
    if (!data) return;
    const saved = data.plan?.plan ?? emptyPlan;
    const start: Draft = draft ?? {
      base: data.plan?.version ?? 0,
      from: saved,
      plan: saved,
      unlocked: [],
    };
    let plan = start.plan;
    if (!plan.goals.length)
      plan = addGoal(
        plan,
        {
          id: crypto.randomUUID(),
          name: "Bài chọn từ báo cáo",
          type: "language",
          priority: 2,
        },
        undefined,
        data.items,
      );
    const have = new Set(plan.steps.map((s) => s.topicId));
    plan = addTopics(
      plan,
      plan.goals[0].id,
      topics.filter((id) => !have.has(id)),
      data.items,
    );
    plan = {
      ...plan,
      steps: plan.steps.map((s) =>
        topics.includes(s.topicId)
          ? { ...s, date: data.today, locked: true }
          : s,
      ),
    };
    setDraft({
      ...start,
      plan,
      // Taking a topic that was locked elsewhere is the owner's own request.
      unlocked: [...new Set([...start.unlocked, ...topics])],
    });
    go({ view: "plan" });
  }
  function savePlan(plan: Revision) {
    ++generation.current;
    setData((prev) => prev && { ...prev, plan });
  }
  const items = data?.items ?? [],
    events = data?.events ?? [];
  const completed = completedTopics(items, events);
  // The FIFO lessons are an example for the trial copy, not a programme to follow.
  const byTrack = tracks.filter((t) => (demo || t !== "FIFO") && items.some((i) => i.track === t));
  const courses = byTrack.filter((t) => t !== "FIFO");
  const flow = data && buildSmartFlow(data);
  const drive = data && motivation(data);
  const withQuiz = items.filter((i) => i.quiz && i.track !== "FIFO");
  const recent = items.find((i) => i.id === events[0]?.topicId);
  const hero = (data && nextLesson(data)?.item) ?? items[0];
  // A tab that is switched off falls back to the lessons.
  const shelf = route.view !== "library" ? undefined
    : route.tab === "drafts" && !data?.settings.drafts ? "lessons" : route.tab;
  // Sentences can only be answered once the lesson is confirmed, also when the address asks for them.
  const ordering = route.view === "lesson" && route.mode === "order" && !absent && completed.has(route.topicId);
  // Its words can be typed at any time, read or not.
  const typing = route.view === "lesson" && route.mode === "practice" && !absent && !!selected && cardsOf(selected.lesson).length > 0;
  const sentenceLessons = items.filter((i) => i.lines && completed.has(i.id));
  const corrected = new Set(events.map((e) => e.replaces));
  const due = data
    ? buildDeck(
        cardItems(data),
        events,
        data.today,
        data.timezone,
        data.rules,
      ).due
    : [];
  const filtered = searchLessons(items, { query, track, level: own ? OWN : level, tag }).filter(
    (i) => (!progress || completed.has(i.id) === (progress === "done")) &&
      (!duration || i.minutes <= Number(duration)),
  );
  const tags = [
    ...new Set(
      items
        .filter((i) => (!track || i.track === track) && (!own || i.level === OWN))
        .flatMap((i) => i.tags ?? []),
    ),
  ].sort();
  const openId = (id: string) => {
    const item = items.find((i) => i.id === id);
    if (item) void open(item);
    else go({ view: "library", tab: "words" });
  };
  // The list of lessons may be older than the deck, so it is read again when the deck is not in it.
  const openDeck = async (id: string) => {
    const known = items.find((i) => i.id === id)
      ?? (await request<Dashboard>().catch(() => undefined))?.items.find((i) => i.id === id);
    if (known) await open(known);
    else setError("Chưa mở được bộ bài. Tải lại rồi thử lần nữa.");
  };
  const today = data && new Date(data.today + "T00:00:00Z").toLocaleDateString("vi-VN", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const [lessonSize, setLessonSize] = useState(PAGE);
  const currentGroup = data && selected && groupFor(data.items, selected.lesson.item);
  const lessonPage = paged(filtered, page, lessonSize), eventPage = paged(events, page, PAGE);
  const listing = (list: Summary[]) =>
    list.map((i) => (
      <button key={i.id} className="sh-row" onClick={() => open(i)}>
        <Badge track={i.track} />
        <span>
          <strong>{i.title}</strong>
          <small>
            {i.color && <i className="sh-subject-color" style={{ backgroundColor: i.color }} />}
            {placeOf(i)}
            {i.keyword && i.keyword !== i.title && " · " + i.keyword}
            {i.draft && " · Bản nháp"}
          </small>
        </span>
        {completed.has(i.id) ? (
          <span className="sh-finished">
            <Check size={16} /> Đã học
          </span>
        ) : (
          <small className="sh-time">{i.minutes} phút</small>
        )}
        <ChevronRight size={18} />
      </button>
    ));
  return (
    <div className="sh">
      <header className="sh-bar">
        <div>
          <button className="sh-brand" onClick={() => go(home.today)}>
            <span />
            Study Hub
          </button>
          <nav aria-label="Phần học">
            {navigation.map(({ id, label, icon: Icon }) => (
              <button
                aria-current={(view === "lesson" ? origin.view : view) === id ? "page" : undefined}
                key={id}
                onClick={() => go(home[id])}
              >
                <Icon size={18} />
                {label}
                {id === "practice" && due.length > 0 && (
                  <>
                    {" "}
                    <b className="sh-badge" aria-label={due.length + " thẻ đến hạn"}>
                      {due.length}
                    </b>
                  </>
                )}
              </button>
            ))}
          </nav>
          <aside>
            {data && !locked && (
              <Palette
                data={data}
                commands={[
                  ...(flow?.steps.length
                    ? [{ name: "Bắt đầu phiên hôm nay", icon: Sparkles, about: `~${flow.totalMinutes} phút`, run: () => { go(home.today); begin(flow); } }]
                    : []),
                  ...(due.length ? [{ name: "Ôn thẻ đến hạn", icon: Layers, about: due.length + " thẻ", run: () => go(home.practice) }] : []),
                  { name: "Luyện gõ theo chủ đề", icon: Keyboard, run: () => go({ view: "practice", tab: "typing" }) },
                ]}
                screens={[
                  ...navigation.map(({ id, label, icon }) => ({ name: label, icon, run: () => go(home[id]) })),
                  { name: "Theo kỹ năng", about: "Luyện tập", icon: Layers, run: () => go({ view: "practice", tab: "skills" }) },
                  { name: "Xếp câu & Trò chơi", about: "Luyện tập", icon: Layers, run: () => go({ view: "practice", tab: "more" }) },
                  { name: "Gói có sẵn", about: "Bài học", icon: BookOpen, run: () => go({ view: "library", tab: "packs" }) },
                  { name: "Bộ bài của tôi", about: "Bài học", icon: BookOpen, run: () => go({ view: "library", tab: "decks" }) },
                  { name: "Từ của tôi", about: "Bài học", icon: BookOpen, run: () => go({ view: "library", tab: "words" }) },
                  { name: "Ghi chú", about: "Bài học", icon: FileText, run: () => go({ view: "library", tab: "notes" }) },
                  { name: "Kỳ thi", about: "Tiến độ", icon: ChartColumn, run: () => go({ view: "report", tab: "exams" }) },
                  { name: "Lịch sử", about: "Tiến độ", icon: ChartColumn, run: () => go({ view: "report", tab: "history" }) },
                  { name: "Cài đặt", icon: Settings, run: () => go({ view: "settings", tab: "learning" }) },
                  { name: "Thiết bị & Dữ liệu", about: "Cài đặt", icon: Settings, run: () => go({ view: "settings", tab: "device" }) },
                  { name: "Phím tắt", icon: Keyboard, run: () => shortcuts.current?.showModal() },
                  // Only /hoc is kept for use without a network.
                  ...(device.offline ? [] : [
                    { name: "Hướng dẫn sử dụng", icon: CircleHelp, run: () => location.assign(GUIDE.href) },
                    { name: "Có gì mới", about: "Hướng dẫn", icon: CircleHelp, run: () => location.assign(GUIDE.href + "/co-gi-moi") },
                  ]),
                ]}
                lesson={(item) => void open(item)}
                practise={(item) => {
                  if (view !== "lesson") setOrigin(route);
                  go({ view: "lesson", topicId: item.id, mode: "practice" });
                }}
                word={(term) => go({ view: "library", tab: "words", lookup: term })}
                note={(key) => {
                  go({ view: "library", tab: "notes" });
                  setNotePicked(key);
                }}
              />
            )}
            <button
              className="sh-device"
              aria-label={
                "Cài đặt" +
                (device.waiting ? `, ${device.waiting} lượt chưa gửi` : "")
              }
              aria-current={view === "settings" ? "page" : undefined}
              onClick={() => go({ view: "settings", tab: device.waiting ? "device" : "learning" })}
            >
              <Settings size={18} />
              <span>Cài đặt</span>
              {device.waiting > 0 && <b>{device.waiting}</b>}
            </button>
            <Install />
            {demo ? (
              <span className="sh-demo">Bản thử</span>
            ) : (
              <>
                {hasLegacyLibrary && (
                  <Link className="sh-docs" href="/tai-lieu" aria-label="Tài liệu máy chủ" title="Tài liệu máy chủ">
                    <LibraryBig size={18} /> <span>Tài liệu máy chủ</span>
                  </Link>
                )}
                <button
                  aria-label="Đăng xuất"
                  onClick={() => void signOut()}
                >
                  <LogOut size={18} />
                </button>
              </>
            )}
          </aside>
        </div>
      </header>
      <main>
        {question}
        {locked ? (
          <LockScreen
            device={device}
            owner={currentOwner}
            opened={() => void refresh()}
            removed={() => void (demo ? refresh() : leave())}
          />
        ) : (
          <>
        <SyncBar device={device} />
        {data && (
          <Reminders
            data={data}
            device={device}
            refresh={refresh}
            study={() => (hero ? void open(hero) : go(LESSONS))}
          />
        )}
        {error && (
          <div role="alert" className="sh-error">
            {error}
            <button onClick={refresh}>Tải lại</button>
          </div>
        )}
        {!data && !error && (
          <div className="sh-loading">
            <LoaderCircle className="animate-spin" /> Đang tải kho bài…
          </div>
        )}
        {loading && (
          <div role="status" className="sh-toast">
            Đang mở bài…
          </div>
        )}
        {data && !items.length && (
          <Empty icon={BookOpen} title="Chưa có bài đã công bố" action={
            <button className="sh-primary" onClick={() => go({ view: "library", tab: "decks" })}>
              Tạo bộ bài của bạn <ArrowRight size={16} />
            </button>
          }>
            Duyệt và nhập một mốc học từ kho Markdown, hoặc tự tạo bộ bài đầu tiên.
          </Empty>
        )}
        {view === "today" && data && sitting && (
          <SmartSession
            flow={sitting}
            data={data}
            save={save}
            refresh={refresh}
            openLesson={open}
            exit={() => go(home.today)}
          />
        )}
        {view === "today" && data && flow && drive && !sitting && items.length > 0 && (
          <>
            <div className="sh-heading">
              <div>
                <p className="sh-date">{today}</p>
                <h1>Hôm nay</h1>
              </div>
              <button className="sh-search" onClick={() => go(LESSONS)}>
                <Search size={18} /> Tìm bài học
              </button>
            </div>
            {(() => {
              const weekKey = startOfWeek(data.today);
              if (weeklySeen === weekKey) return null;
              const prev = weeklyReport(data, -1);
              if (!prev.week.practiced) return null;
              return (
                <WeeklySummary
                  report={prev}
                  title="Tổng kết tuần trước"
                  onDismiss={() => {
                    setWeeklySeen(weekKey);
                    try {
                      window.localStorage.setItem("studyhub:weekly-seen", weekKey);
                    } catch {
                      // Ignore restricted storage
                    }
                  }}
                />
              );
            })()}
            <div className="sh-overview">
            <section className="sh-hero">
              <div className="sh-kicker">
                <Sparkles size={16} /> Chuỗi {drive.streak} ngày
                {drive.goal ? ` · Hôm nay ${drive.done}/${drive.goal} mục` : ""}
              </div>
              <h2>Phiên học hôm nay</h2>
              <p>
                {flow.summary}
                {flow.steps.length > 0 && (
                  <>
                    {" "}
                    <span className="sh-flow-time"><Clock3 size={15} /> ~{flow.totalMinutes} phút</span>
                  </>
                )}
              </p>
              {flow.steps.length > 0 ? (
                <>
                  <ol className="sh-flow-preview" aria-label="Các chặng của phiên">
                    {flow.steps.map((step) => (
                      <li key={step.kind}>
                        <strong>{step.title}</strong>
                        <small>
                          {step.kind === "review"
                            ? `${step.cardIds.length}${step.totalDue > step.cardIds.length ? "/" + step.totalDue : ""} thẻ`
                            : step.kind === "mistakes"
                              ? `${step.questions.length + step.cardIds.length} mục sai ở lần gần nhất`
                              : step.fromPlan
                                ? "Bài tiếp theo trong lộ trình"
                                : placeOf(step.item)}{" "}
                          · {step.minutes} phút
                        </small>
                      </li>
                    ))}
                  </ol>
                  <button
                    className="sh-primary"
                    onClick={() => begin(flow)}
                  >
                    Bắt đầu phiên hôm nay <ArrowRight size={18} />
                  </button>
                </>
              ) : (
                <button className="sh-primary" onClick={() => go(LESSONS)}>
                  Chọn bài để học thêm <ArrowRight size={18} />
                </button>
              )}
              <div className="sh-hero-links">
                {hero && !completed.has(hero.id) && (
                  <button onClick={() => open(hero)}>Chỉ mở bài: {hero.title}</button>
                )}
                {due.length > 0 && <button onClick={() => go(home.practice)}>Chỉ ôn thẻ</button>}
              </div>
            </section>
            <Activity data={data} report={() => go(home.report)} />
            </div>
            <FirstSteps data={data} go={{
              path: () => go(home.plan),
              lesson: () => (hero ? void open(hero) : go(LESSONS)),
              word: () => go({ view: "library", tab: "words" }),
              goal: () => go({ view: "settings", tab: "learning" }),
            }} />
            {data.plan && (
              <Agenda
                key={data.today}
                data={data}
                quiet={flow.steps.length > 0}
                save={savePlan}
                refresh={refresh}
                open={open}
                review={() => go(home.practice)}
                edit={() => go(home.plan)}
              />
            )}
            <div className="sh-section">
              <h2>Chương trình học</h2>
              <button onClick={() => go(LESSONS)}>
                Xem tất cả <ArrowRight size={16} />
              </button>
            </div>
            <div className="sh-courses">
              {courses.map((t) => {
                const set = items.filter((i) => i.track === t),
                  n = set.filter((i) => completed.has(i.id)).length;
                return (
                  <button
                    className="sh-course"
                    data-track={t}
                    key={t}
                    onClick={() => go({ view: "library", tab: "lessons", track: t })}
                  >
                    <div>
                      <Badge track={t} />
                      <span>
                        <strong>{t}</strong>
                        <small>{names[t]}</small>
                      </span>
                      <ChevronRight size={18} />
                    </div>
                    <progress max={set.length} value={n} data-done={n === set.length || undefined} aria-label={t} />
                    <div>
                      <small>
                        {n}/{set.length} bài
                      </small>
                      <small>{Math.round((100 * n) / set.length)}%</small>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="sh-section">
              <h2>{recent ? "Học gần đây" : withQuiz.length ? "Bài có trắc nghiệm" : "Bài gợi ý"}</h2>
            </div>
            <div className="sh-list">
              {listing(
                recent
                  ? [...new Set(events.map((e) => e.topicId))]
                      .map((id) => items.find((i) => i.id === id))
                      .filter((i): i is Summary => !!i)
                      .slice(0, 3)
                  : (withQuiz.length ? withQuiz : items).slice(0, 3),
              )}
            </div>
          </>
        )}
        {route.view === "library" && (
          <div className="sh-choicebar" role="group" aria-label="Phần kho">
            {(
              [
                ["lessons", "Kho bài học"],
                ["packs", "Gói có sẵn"],
                ["decks", "Bộ bài của tôi"],
                ["words", "Từ của tôi"],
                ["notes", "Ghi chú"],
                ...(data?.settings.drafts
                  ? ([["drafts", "Bản nháp"]] as const)
                  : []),
              ] as const
            ).map(([id, name]) => (
              <button key={id} aria-pressed={shelf === id} onClick={() => go({ view: "library", tab: id })}>
                {name}
              </button>
            ))}
          </div>
        )}
        {shelf === "packs" && data && (
          <PacksView
            data={data}
            offline={device.offline}
            refresh={refresh}
            openTrack={(t) => go({ view: "library", tab: "lessons", track: t })}
          />
        )}
        {shelf === "drafts" && <Drafts />}
        {shelf === "decks" && data && (
          <WebDecks draft={deckDraft} setDraft={setDeckDraft} refresh={refresh} study={openDeck} paging={paging} />
        )}
        {route.view === "library" && shelf === "words" && data && (
          <Words
            key={route.lookup ?? ""}
            lookup={route.lookup ?? ""}
            data={data}
            refresh={refresh}
            open={openId}
            paging={paging}
          />
        )}
        {shelf === "notes" && data && (
          <Notes key={notePicked} start={notePicked} data={data} open={openId} paging={paging} />
        )}
        {shelf === "lessons" && (
          <>
            <div className="sh-heading">
              <h1>Kho kiến thức</h1>
              <small role="status">{filtered.length} bài</small>
            </div>
            {!demo && !device.offline && <ReadingShelf />}
            <div className="kb-library">
            {!demo && !device.offline && <KnowledgeNav />}
            <div className="kb-catalog">
            <div className="sh-find">
            <label className="sh-query">
            <Search size={19} aria-hidden />
            <input
              className="sh-input"
              type="search"
              aria-label="Tìm bài học"
              value={query}
              placeholder="Tìm bài, từ khóa, nhãn…"
              onChange={(e) => {
                setQuery(e.target.value);
                refilter();
              }}
            />
            </label>
            <div className="sh-filters sh-tracks">
              <button aria-pressed={!track && !own} onClick={() => filter("")}>
                Tất cả
              </button>
              {byTrack.map((t) => (
                <button
                  key={t}
                  aria-pressed={track === t}
                  onClick={() => filter(t)}
                >
                  {t}
                </button>
              ))}
              {items.some((i) => i.level === OWN) && (
                <button aria-pressed={own} onClick={() => filter(OWN)}>{OWN}</button>
              )}
            </div>
            <div className="sh-filters sh-selectors">
              <select aria-label="Trạng thái học" value={progress}
                onChange={(e) => { setProgress(e.target.value); refilter(); }}>
                <option value="">Mọi trạng thái</option>
                <option value="new">Chưa học</option>
                <option value="done">Đã học</option>
              </select>
              <select aria-label="Thời lượng tối đa" value={duration}
                onChange={(e) => { setDuration(e.target.value); refilter(); }}>
                <option value="">Mọi thời lượng</option>
                {[10, 15, 30, 45, 60].map((n) => <option key={n} value={n}>Tối đa {n} phút</option>)}
              </select>
              {track && (
                <select
                  aria-label={track === "Kiến thức" ? "Lĩnh vực" : "Mốc học"}
                  value={level}
                  onChange={(e) => {
                    setLevel(e.target.value);
                    refilter();
                  }}
                >
                  <option value="">{track === "Kiến thức" ? "Mọi lĩnh vực" : "Tất cả mốc"}</option>
                  {[
                    ...new Set(
                      items
                        .filter((i) => i.track === track)
                        .map((i) => i.level),
                    ),
                  ].map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              )}
              {tags.length > 1 && (
                <select
                  aria-label="Nhãn"
                  value={tag}
                  onChange={(e) => {
                    setTag(e.target.value);
                    refilter();
                  }}
                >
                  <option value="">Mọi nhãn</option>
                  {tags.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              )}
            {Boolean(filtered.length && (duration || progress || tag || track || own || query)) &&
              <button className="sh-link" onClick={() => go(LESSONS)}><X size={14} /> Xóa bộ lọc</button>}
            </div>
            </div>
            {!demo && !device.offline && (
              <div className="sh-import">
                <a className="sh-link" href="/hoc/tai-lieu"><LibraryBig size={16} /> Duyệt và tìm trong toàn kho</a>
              </div>
            )}
            {demo && !device.offline && (track === "Kiến thức" || !track) && (
              <div className="sh-import">
                <button className="sh-link" disabled={importing} onClick={reloadKnowledge}>
                  <RotateCcw size={15} /> {importing ? "Đang đọc kho…" : "Nạp lại từ kho Markdown"}
                </button>
                <small role="status">{importMessage || "Chỉ cập nhật bản thử trên máy."}</small>
              </div>
            )}
            <div className="sh-list">{listing(lessonPage.rows)}</div>
            <Pager size={lessonSize} resize={n => {setLessonSize(n); refilter();}} at={lessonPage} onPage={(n) => turn(n, { filtered: !!(query || level || progress || duration || tag) })} />
            {!filtered.length && (
              <Empty icon={Search} title="Không có bài phù hợp" action={
                <button className="sh-search" onClick={() => go(LESSONS)}><X size={14} /> Xóa bộ lọc</button>
              }>
                Thử từ khóa khác hoặc bỏ bớt điều kiện lọc.
              </Empty>
            )}
            </div></div>
          </>
        )}
        {view === "plan" && data && items.length > 0 && (
          <PlanView
            data={data}
            draft={draft}
            setDraft={setDraft}
            save={savePlan}
            refresh={refresh}
            open={open}
          />
        )}
        {route.view === "practice" && data && (
          <PracticeHub
            data={data}
            tab={route.tab}
            paging={paging}
            go={go}
            save={save}
            refresh={refresh}
            open={open}
            sentences={sentenceLessons}
          />
        )}
        {route.view === "report" && data && (
            <div className="sh-choicebar" role="group" aria-label="Phần tiến độ">
              {(
                [
                  ["overview", "Báo cáo"],
                  ["exams", "Kỳ thi"],
                  ["history", "Lịch sử"],
                ] as const
              ).map(([id, name]) => (
                <button
                  key={id}
                  aria-pressed={route.tab === id}
                  onClick={() => go({ view: "report", tab: id })}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        {route.view === "report" && route.tab === "overview" && data && items.length > 0 && (
          <>
            <div className="sh-heading">
              <h1>Tiến độ</h1>
            </div>
            <ReportView data={data} open={open} commit={commit} save={save} refresh={refresh} />
          </>
        )}
        {route.view === "report" && route.tab === "exams" && data && (
          <Exams data={data} refresh={refresh} open={open} />
        )}
        {route.view === "report" && route.tab === "history" && (
          <>
            <div className="sh-heading">
              <h1>Lịch sử</h1>
              <button className="sh-search" onClick={refresh}>
                <RotateCcw size={16} /> Làm mới
              </button>
            </div>
            <p>
              {completed.size} bài đã học ·{" "}
              {events.filter((e) => e.kind === "quiz").length} lượt trắc nghiệm
              · {
                events.filter(
                  (e) => e.kind === "typing" || e.practice?.phase === "test",
                ).length
              }{" "}
              lượt luyện gõ ·{" "}
              {events.filter((e) => e.kind === "recall" && !e.replaces).length}{" "}
              lượt ôn thẻ
            </p>
            {!events.length && (
              <button className="sh-primary" onClick={() => go(LESSONS)}>
                Chọn bài đầu tiên <ArrowRight size={16} />
              </button>
            )}
            <div className="sh-list">
              {eventPage.rows.map((e) => (
                <details key={e.id}>
                  <summary className="sh-row">
                    <Badge track={e.track} />
                    <span>
                      <strong>{e.title}</strong>
                      <small>
                        {e.passage?.task === "order"
                          ? `Xếp câu · ${branchNames[e.passage.branch]} · Câu ${e.passage.index + 1}`
                          : kindNames[e.kind]} · {stamp(e.at)}
                      </small>
                    </span>
                    <b>
                      {outcome(e, corrected)}
                    </b>
                    <ChevronRight size={18} />
                  </summary>
                  <div className="sh-detail">
                    {e.replaces && <p>Lượt sửa của mã {e.replaces}</p>}
                    {e.kind !== "recall" && e.response && (
                      <p>
                        Đã trả lời <strong>{e.response}</strong>
                        {e.answer && <> · Đáp án <strong>{e.answer}</strong></>}
                        {e.passage?.hinted && " · Đã dùng gợi ý"}
                      </p>
                    )}
                    <small>
                      Phiên bản {e.version} · Mã lượt {e.id}
                    </small>
                  </div>
                </details>
              ))}
            </div>
            <Pager at={eventPage} onPage={turn} />
          </>
        )}
        {ordering && selected && (
          <>
            <button className="sh-back" onClick={() => navigate({ view: "lesson", topicId: selected.lesson.item.id })}>
              <ArrowLeft size={16} /> Về bài học
            </button>
            <SentenceOrder
              key={selected.lesson.item.id}
              lesson={selected.lesson}
              digest={selected.digest}
              lessons={sentenceLessons}
              events={events}
              save={save}
              change={(item) => open(item, true)}
              exit={() => navigate({ view: "lesson", topicId: selected.lesson.item.id })}
            />
          </>
        )}
        {typing && selected && data && (
          <LessonGroup
            key={selected.lesson.item.id}
            source={selected.lesson.item}
            data={data}
            save={save}
            refresh={refresh}
            back={() => navigate({ view: "lesson", topicId: selected.lesson.item.id })}
          />
        )}
        {view === "lesson" && absent && data && (
          <div className="sh-loading">
            {error ? (
              <button className="sh-primary" onClick={() => go(LESSONS)}>
                Chọn bài khác <ArrowRight size={16} />
              </button>
            ) : (
              <>
                <LoaderCircle className="animate-spin" /> Đang mở bài…
              </>
            )}
          </div>
        )}
        {view === "lesson" && selected && !absent && !ordering && !typing && (
          <div className={"sh-reader" + (focused ? " is-focused" : "") + (panel ? " has-panel" : "")} style={{ "--reader-size": fontSize + "px" } as React.CSSProperties}>
            <div className="sh-reader-tools">
            <button
              className="sh-back"
              onClick={() => {
                navigate(origin);
                setSelected(undefined);
                requestAnimationFrame(() => window.scrollTo(0, origin.view === "library" ? libraryPosition.current : 0));
              }}
            >
              <ArrowLeft size={16} /> {backNames[origin.view]}
            </button>
            <div role="group" aria-label="Ghi nhanh">
              {(
                [
                  ["note", "Ghi chú", FileText],
                  ["word", "Lưu từ", BookPlus],
                ] as const
              ).map(([mode, name, Icon]) => (
                <button key={mode} aria-label={name} title={name} aria-pressed={panel?.mode === mode}
                  onClick={() => setPanel(panel?.mode === mode ? undefined : { ...panel, mode })}>
                  <Icon size={16} /> <span>{name}</span>
                </button>
              ))}
            </div>
            <div role="group" aria-label="Cỡ chữ">
              <button aria-label="Giảm cỡ chữ" disabled={fontSize <= 15} onClick={() => setFontSize(fontSize - 2)}><Minus size={16} /></button>
              <button aria-label="Đặt lại cỡ chữ" title="Đặt lại cỡ chữ" onClick={() => setFontSize(17)}>{fontSize}px</button>
              <button aria-label="Tăng cỡ chữ" disabled={fontSize >= 23} onClick={() => setFontSize(fontSize + 2)}><Plus size={16} /></button>
            </div>
            <button aria-pressed={focused} aria-label="Đọc tập trung" title="Đọc tập trung" onClick={() => setFocused(!focused)}>
              {focused ? <Minimize2 size={16}/> : <Maximize2 size={16}/>} <span>{focused ? "Thu gọn" : "Đọc tập trung"}</span>
            </button>
            </div>
            {panel && data && (
              <QuickPanel
                key={"panel-" + selected.lesson.item.id}
                lesson={selected.lesson}
                data={data}
                mode={panel.mode}
                link={panel.link}
                seed={panel.seed}
                onMode={(mode) => setPanel({ ...panel, mode })}
                onClose={() => setPanel(undefined)}
                refresh={refresh}
              />
            )}
            <LessonView
              key={selected.lesson.item.id}
              nextLesson={data && lessonAfter(data, selected.lesson.item, origin.view === "plan")}
              onNextLesson={open}
              order={() => {
                navigate({ view: "lesson", topicId: selected.lesson.item.id, mode: "order" });
                window.scrollTo(0, 0);
              }}
              practise={currentGroup ? () => {
                navigate({ view: "lesson", topicId: selected.lesson.item.id, mode: "practice" });
                window.scrollTo(0, 0);
              } : undefined}
              inKnowledgeBase={!demo && !selected.lesson.item.packId && !selected.lesson.item.deckVersion && !selected.lesson.item.personal}
              practiceGroup={currentGroup}
              lesson={selected.lesson}
              digest={selected.digest}
              done={completed.has(selected.lesson.item.id)}
              events={events}
              save={save}
              missing={missingBefore(selected.lesson.item, items, completed)}
              open={open}
              note={(link) => setPanel({ mode: "note", link })}
              words={data?.words ?? []}
              take={(mode, seed) => setPanel({ ...panel, mode, seed })}
            />
          </div>
        )}
        {route.view === "settings" && data && (
          <SettingsHub
            data={data}
            device={device}
            tab={route.tab}
            onTab={(tab) => go({ view: "settings", tab })}
            refresh={refresh}
          />
        )}
        {data && (
          <footer>
            {demo
              ? "Kho thử trên máy · Bao gồm bài nháp và ví dụ FIFO"
              : "Study Hub · Kho cá nhân"}
            {loadedAt && (
              <small>Tải từ máy chủ lúc {loadedAt}</small>
            )}
            {!device.offline && (
              <nav aria-label="Trợ giúp">
                <a href={GUIDE.href}>{GUIDE.label}</a>
                <a href={GUIDE.href + "/co-gi-moi"}>Có gì mới</a>
                <button onClick={() => shortcuts.current?.showModal()}>Phím tắt</button>
              </nav>
            )}
          </footer>
        )}
        {/* Not while something is being practised, and not on top of what is being written. */}
        {!panel && !ordering && !typing && (view === "library" || view === "lesson" || view === "plan" || view === "report") && <ToTop />}
          </>
        )}
      </main>
      <Shortcuts dialog={shortcuts} />
    </div>
  );
}
