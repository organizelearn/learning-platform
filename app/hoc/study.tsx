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
import type { Link as NoteLink } from "@/lib/study/words";
import {
  addGoal,
  addTopics,
  emptyPlan,
  type Revision,
} from "@/lib/study/plan";
import { request } from "./request";
import LessonView from "./lesson";
import PlanView, { type Draft } from "./plan";
import Agenda from "./agenda";
import Activity from "./activity";
import Drafts from "./draft";
import Exams from "./exam";
import { Notes, Words } from "./notebook";
import PacksView from "./packs";
import ReportView from "./report";
import { WeeklySummary } from "./weekly-summary";
import { startOfWeek, weeklyReport } from "@/lib/study/analytics/series";
import PracticeHub from "./practice-hub";
import { parseHash, toHash, type RouteState } from "./route-state";
import SentenceOrder from "./order";
import SettingsHub from "./settings-hub";
import SmartSession from "./smart-session";
import TopicDetail from "./topic-detail";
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
  const [fontSize, setFontSize] = useState(17);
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
  const [noteLink, setNoteLink] = useState<NoteLink>();
  const [limit, setLimit] = useState(PAGE);
  const [draft, setDraft] = useState<Draft>();
  const [deckDraft, setDeckDraft] = useState<DeckDraft>();
  // Writing something down next to the open lesson.
  const [panel, setPanel] = useState<{ mode: PanelMode; link?: NoteLink }>();
  // Where the open lesson was opened from.
  const [origin, setOrigin] = useState<RouteState>(LESSONS);
  const [asking, setAsking] = useState(false);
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
  const trusted = device.status === "open";
  // Back, Forward, F5 and a link from outside all arrive here.
  useEffect(() => {
    const read = () => {
      const { hash } = location;
      if (hash === address.current) return;
      address.current = hash;
      const next = parseHash(hash);
      // The Windows helper opens /hoc#tra=term. The part after # never leaves this machine,
      // and it does not stay in the history either.
      if (hash.startsWith("#tra=")) {
        history.replaceState(null, "", location.pathname);
        address.current = "";
      }
      ++activity.current;
      setLoading(false);
      setNoteLink(undefined);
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
    setRoute(next);
  }
  function clearFilters() {
    setLimit(PAGE);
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
    setNoteLink(undefined);
    navigate(next);
    window.scrollTo(0, 0);
  }
  function filter(t: Track | typeof OWN | "") {
    navigate({ view: "library", tab: "lessons", ...(t ? { track: t } : {}) }, true);
    setTag("");
    setLevel("");
    setLimit(PAGE);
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
          setOrigin(view === "plan" || view === "library" ? route : LESSONS);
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
  // A lesson that came from the address and not from a click still has to be fetched.
  const wanted = route.view === "lesson" ? route.topicId : undefined;
  const absent = !!wanted && selected?.lesson.item.id !== wanted;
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
  const byTrack = tracks.filter((t) => items.some((i) => i.track === t));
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
  const takeNote = (link: NoteLink) => {
    go({ view: "library", tab: "notes" });
    setNoteLink(link);
  };
  const today = data && new Date(data.today + "T00:00:00Z").toLocaleDateString("vi-VN", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  });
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
          <nav>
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
                {hasLegacyLibrary && <Link href="/tai-lieu">Tài liệu máy chủ</Link>}
                <button
                  aria-label="Đăng xuất"
                  onClick={() =>
                    device.waiting ? setAsking(true) : void leave()
                  }
                >
                  <LogOut size={18} />
                </button>
              </>
            )}
          </aside>
        </div>
      </header>
      <main>
        {asking && (
          <div role="alert" className="sh-error">
            Còn {device.waiting} lượt chưa gửi. Đăng xuất thì các lượt này vẫn
            nằm trong gói đã mã hóa và gửi khi bạn đăng nhập lại.
            <button onClick={() => void leave()}>Đăng xuất</button>
            <button onClick={() => setAsking(false)}>Ở lại</button>
          </div>
        )}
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
          <div className="sh-box">
            <h2>Chưa có bài đã công bố</h2>
            <p>Hãy duyệt và nhập một mốc học từ kho Markdown.</p>
          </div>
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
                    onClick={() => {
                      ++activity.current;
                      setLoading(false);
                      setSitting(flow);
                      window.scrollTo(0, 0);
                    }}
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
            {data.plan && (
              <Agenda
                key={data.today}
                data={data}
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
                    <progress max={set.length} value={n} aria-label={t} />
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
                ["lessons", "Tất cả"],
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
          <WebDecks draft={deckDraft} setDraft={setDeckDraft} refresh={refresh} study={openDeck} />
        )}
        {route.view === "library" && shelf === "words" && data && (
          <Words
            key={route.lookup ?? ""}
            lookup={route.lookup ?? ""}
            data={data}
            refresh={refresh}
            open={openId}
            note={takeNote}
          />
        )}
        {shelf === "notes" && data && (
          <Notes
            key={noteLink?.id ?? ""}
            data={data}
            start={noteLink}
            open={openId}
          />
        )}
        {shelf === "lessons" && (
          <>
            <div className="sh-heading">
              <h1>Bài học</h1>
              <small role="status">{filtered.length} bài</small>
            </div>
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
                setLimit(PAGE);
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
                onChange={(e) => { setProgress(e.target.value); setLimit(PAGE); }}>
                <option value="">Mọi trạng thái</option>
                <option value="new">Chưa học</option>
                <option value="done">Đã học</option>
              </select>
              <select aria-label="Thời lượng tối đa" value={duration}
                onChange={(e) => { setDuration(e.target.value); setLimit(PAGE); }}>
                <option value="">Mọi thời lượng</option>
                {[10, 15, 30, 45, 60].map((n) => <option key={n} value={n}>Tối đa {n} phút</option>)}
              </select>
              {track && (
                <select
                  aria-label={track === "Kiến thức" ? "Lĩnh vực" : "Mốc học"}
                  value={level}
                  onChange={(e) => {
                    setLevel(e.target.value);
                    setLimit(PAGE);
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
                    setLimit(PAGE);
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
            {demo && !device.offline && (track === "Kiến thức" || !track) && (
              <div className="sh-import">
                <button className="sh-link" disabled={importing} onClick={reloadKnowledge}>
                  <RotateCcw size={15} /> {importing ? "Đang đọc kho…" : "Nạp lại từ kho Markdown"}
                </button>
                <small role="status">{importMessage || "Chỉ cập nhật bản thử trên máy."}</small>
              </div>
            )}
            <div className="sh-list">{listing(filtered.slice(0, limit))}</div>
            {!filtered.length && (
              <p>
                Không có bài phù hợp.{" "}
                <button onClick={() => go(LESSONS)}>Xóa bộ lọc</button>
              </p>
            )}
            {filtered.length > limit && (
              <button className="sh-more" onClick={() => setLimit(limit + PAGE)}>
                Xem thêm
              </button>
            )}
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
              {events.slice(0, limit).map((e) => (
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
            {events.length > limit && (
              <button className="sh-more" onClick={() => setLimit(limit + PAGE)}>
                Xem thêm
              </button>
            )}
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
          <TopicDetail
            key={selected.lesson.item.id}
            item={selected.lesson.item}
            deck={{
              digest: selected.digest,
              cards: cardsOf(selected.lesson).map((card) => ({
                topicId: selected.lesson.item.id,
                title: selected.lesson.item.title,
                deckVersion: selected.lesson.item.deckVersion,
                card,
              })),
            }}
            data={data}
            save={save}
            refresh={refresh}
            back={() => navigate({ view: "lesson", topicId: selected.lesson.item.id })}
            backName="Về bài học"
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
          <div className={focused ? "sh-reader is-focused" : "sh-reader"} style={{ "--reader-size": fontSize + "px" } as React.CSSProperties}>
            <div className="sh-reader-tools">
            <button
              className="sh-back"
              onClick={() => {
                navigate(origin);
                setSelected(undefined);
                if (origin.view === "library") requestAnimationFrame(() => window.scrollTo(0, libraryPosition.current));
              }}
            >
              <ArrowLeft size={16} />{" "}
              {origin.view === "plan" ? "Lộ trình" : "Bài học"}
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
              practise={() => {
                navigate({ view: "lesson", topicId: selected.lesson.item.id, mode: "practice" });
                window.scrollTo(0, 0);
              }}
              lesson={selected.lesson}
              digest={selected.digest}
              done={completed.has(selected.lesson.item.id)}
              events={events}
              save={save}
              missing={missingBefore(selected.lesson.item, items, completed)}
              open={open}
              note={(link) => setPanel({ mode: "note", link })}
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
          </footer>
        )}
          </>
        )}
      </main>
    </div>
  );
}
