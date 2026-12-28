"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChartColumn,
  ChevronRight,
  CircleHelp,
  Download,
  FileText,
  Layers,
  LayoutGrid,
  LoaderCircle,
  LogOut,
  BookPlus,
  Monitor,
  RotateCcw,
  Route,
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
  type Dashboard,
  type Lesson,
  type Receipt,
  type Summary,
  type Track,
} from "@/lib/study/types";
import { buildDeck, dayFormatter } from "@/lib/study/review";
import { buildSmartFlow, lessonAfter, nextLesson, type SmartFlow } from "@/lib/study/session-flow";
import { branchNames } from "@/lib/study/passage";
import { missingBefore, PAGE } from "@/lib/study/search";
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
import Drafts from "./draft";
import { useConfirm } from "./confirm";
import { Empty } from "./empty";
import Exams from "./exam";
import Shortcuts from "./shortcuts";
import { Notes, Words } from "./notebook";
import PacksView from "./packs";
import Palette from "./palette";
import ReportView from "./report";
import PracticeHub from "./practice-hub";
import { parseHash, toHash, type LessonFilter, type Paging, type RouteState, type Runs } from "./route-state";
import SentenceOrder from "./order";
import SettingsHub from "./settings-hub";
import SmartSession from "./smart-session";
import { canResume, readSitting, startSitting, writeSitting, type Sitting } from "./session-store";
import Today from "./today";
import LessonLibrary from "./lesson-library";
import { Badge } from "./lesson-list";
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
const backName = (to: RouteState) => (to.view === "today" && to.session ? "Phiên hôm nay" : backNames[to.view]);
// Kept with each place in the history of this tab: where it was opened from, how far down it was, and what was typed to search.
type Entry = { prev?: string; from?: string; q?: string; y?: number; filtered?: boolean };
const entry = () => (window.history.state ?? {}) as Entry;
// The same list on another page is still the same place.
const place = (state: RouteState) => toHash("page" in state ? { ...state, page: undefined } : state);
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
  writeSitting();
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
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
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
  // Today's sitting, as it was put together at the start and how far it has come.
  const [sitting, setSitting] = useState(readSitting);
  function keep(next?: Sitting) {
    setSitting(next);
    writeSitting(next);
  }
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
  // A step back was asked for and has not arrived yet.
  const leaving = useRef(false);
  // Back, Forward, F5 and a link from outside all arrive here.
  useEffect(() => {
    const read = () => {
      const { hash } = location;
      leaving.current = false;
      if (hash === address.current) return;
      // An address opened by hand or by a plain link carries no state. Next reloads the whole page
      // on the way back to such an entry once anything is written there, so it takes the entry over first.
      if (!history.state) history.replaceState(null, "", location.href);
      // F5 forgets the filter, so page 3 of the filtered list is not page 3 of this one.
      const stale = address.current === undefined && history.state?.filtered;
      address.current = hash;
      const next = parseHash(hash);
      const { from, q = "", y } = entry();
      if (from) setOrigin(parseHash(from));
      setQuery(q);
      // A lesson finds its own place again.
      if (y !== undefined && next.view !== "lesson") requestAnimationFrame(() => window.scrollTo(0, y));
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
  function navigate(next: RouteState, replace = false, from = origin) {
    const hash = toHash(next);
    if (hash !== address.current) {
      const source = next.view === "lesson" ? { from: toHash(from) } : {};
      if (replace) history.replaceState({ ...entry(), ...source }, "", hash);
      else {
        history.replaceState({ ...entry(), y: window.scrollY }, "");
        history.pushState({ prev: toHash(route), ...source } satisfies Entry, "", hash);
        setQuery("");
      }
      address.current = hash;
    }
    leaving.current = false;
    setPanel(undefined);
    setNotePicked("");
    setRoute(next);
  }
  // Leaves for the place this one was opened from. When that is what Back would show, it is a step back,
  // so the two never send each other round in a circle.
  function back(to: RouteState, replace = false) {
    if (leaving.current) return;
    const { prev } = entry();
    if (prev === undefined || place(parseHash(prev)) !== place(to)) {
      navigate(to, replace);
      window.scrollTo(0, 0);
      return;
    }
    leaving.current = true;
    history.back();
  }
  const runs: Runs = {
    on: "run" in route && !!route.run,
    start: () => {
      if (route.view === "practice" || route.view === "report" || route.view === "lesson") navigate({ ...route, run: true });
      window.scrollTo(0, 0);
    },
    stop: () => {
      if ("run" in route) back({ ...route, run: undefined }, true);
    },
  };
  // Another page of the same list. Unlike a new screen, whatever is open or typed stays.
  const page = ("page" in route && route.page) || 1;
  const turn: Paging["turn"] = (to, { replace = false, filtered = false } = {}) => {
    if (route.view !== "library" && route.view !== "practice" && route.view !== "report") return;
    const next: RouteState = { ...route, page: to > 1 ? to : undefined };
    const hash = toHash(next);
    if (hash !== address.current) {
      const { prev, q } = entry();
      history[replace ? "replaceState" : "pushState"]({ prev, q, ...(filtered ? { filtered } : {}) } satisfies Entry, "", hash);
    }
    address.current = hash;
    setRoute(next);
  };
  const paging = { page, turn };
  function begin(next: SmartFlow) {
    if (!data) return;
    ++activity.current;
    setLoading(false);
    keep(startSitting(next, data));
    navigate({ view: "today", session: true });
    window.scrollTo(0, 0);
  }
  // Stays with this place in the history and out of the address.
  function search(q: string) {
    setQuery(q);
    history.replaceState({ ...entry(), q }, "");
  }
  // A new screen from its beginning.
  function go(next: RouteState) {
    ++activity.current;
    setLoading(false);
    setSelected(undefined);
    if (toHash(next) === address.current) search("");
    navigate(next);
    window.scrollTo(0, 0);
  }
  function filter(next: LessonFilter) {
    navigate({ view: "library", tab: "lessons", ...next }, true);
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
        const from = view === "lesson" ? origin : route;
        if (view !== "lesson") {
          setOrigin(from);
          setFocused(false);
        }
        navigate({
          view: "lesson",
          topicId: item.id,
          ...(order && next.lesson.item.revision === item.revision ? { mode: "order" as const } : {}),
        }, false, from);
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
  // The owner may have signed in again as someone else.
  const running = data && sitting?.owner === data.owner && sitting.steps.length > 0 ? sitting : undefined;
  const inSession = route.view === "today" && !!route.session;
  // An address of a sitting that is no longer there shows today instead.
  useEffect(() => {
    if (!data || !inSession || running) return;
    address.current = toHash({ view: "today" });
    history.replaceState({ ...entry() }, "", address.current);
    const later = setTimeout(() => setRoute({ view: "today" }), 0);
    return () => clearTimeout(later);
  }, [data, inSession, running]);
  // A locked pack leaves nothing readable behind.
  const packed = device.status === "locked";
  useEffect(() => {
    if (packed) writeSitting();
  }, [packed]);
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
  const currentGroup = data && selected && groupFor(data.items, selected.lesson.item);
  const eventPage = paged(events, page, PAGE);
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
                    ? [{ name: "Bắt đầu phiên hôm nay", icon: Sparkles, about: `~${flow.totalMinutes} phút`, run: () => begin(flow) }]
                    : []),
                  ...(due.length ? [{ name: "Ôn thẻ đến hạn", icon: Layers, about: due.length + " thẻ", run: () => go(home.practice) }] : []),
                  { name: "Luyện gõ theo chủ đề", icon: Keyboard, run: () => go({ view: "practice", tab: "typing" }) },
                ]}
                screens={[
                  ...navigation.map(({ id, label, icon }) => ({ name: label, icon, run: () => go(home[id]) })),
                  { name: "Kỹ năng & Trò chơi", about: "Luyện tập", icon: Layers, run: () => go({ view: "practice", tab: "skills" }) },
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
                  const from = view === "lesson" ? origin : route;
                  setOrigin(from);
                  setSelected(undefined);
                  navigate({ view: "lesson", topicId: item.id, mode: "practice" }, false, from);
                  window.scrollTo(0, 0);
                }}
                word={(term) => go({ view: "library", tab: "words", lookup: term })}
                note={(key) => {
                  go({ view: "library", tab: "notes" });
                  setNotePicked(key);
                }}
              />
            )}
            <button
              className="sh-device" title="Cài đặt"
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
                  className="sh-device sh-signout" title="Đăng xuất" aria-label="Đăng xuất"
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
        {inSession && data && running && (
          <SmartSession
            key={running.id}
            sitting={running}
            keep={keep}
            data={data}
            save={save}
            refresh={refresh}
            openLesson={open}
            begin={begin}
            go={go}
            exit={() => {
              // Nothing is left of a finished sitting but the fact that there was one today.
              if (running.at >= running.steps.length) keep({ ...running, steps: [], at: 0, skipped: [] });
              else if (!canResume(running, data)) keep();
              back(home.today);
            }}
          />
        )}
        {view === "today" && data && flow && !(inSession && running) && items.length > 0 && (
          <Today
            data={data}
            courses={courses}
            completed={completed}
            flow={flow}
            sitting={sitting}
            hero={hero}
            due={due.length}
            begin={begin}
            resume={() => {
              navigate({ view: "today", session: true });
              window.scrollTo(0, 0);
            }}
            go={go}
            open={open}
            savePlan={savePlan}
            refresh={refresh}
          />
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
        {route.view === "library" && shelf === "lessons" && (
          <LessonLibrary
            items={items}
            tracks={byTrack}
            completed={completed}
            demo={demo}
            offline={device.offline}
            filter={{ track: route.track, level: route.level, status: route.status, max: route.max, tag: route.tag }}
            change={filter}
            clear={() => go(LESSONS)}
            query={query}
            search={search}
            paging={paging}
            open={open}
            refresh={refresh}
          />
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
            runs={runs}
            topic={route.topic}
            pick={(topic) => {
              navigate({ view: "practice", tab: "typing", topic });
              window.scrollTo(0, 0);
            }}
            leave={() => back({ view: "practice", tab: "typing" })}
          />
        )}
        {route.view === "report" && data && (
            <div className="sh-choicebar" role="group" aria-label="Phần tiến độ">
              {(
                [
                  ["overview", "Tổng quan"],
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
            <ReportView data={data} open={open} commit={commit} save={save} refresh={refresh} runs={runs} />
          </>
        )}
        {route.view === "report" && route.tab === "exams" && data && (
          <Exams data={data} refresh={refresh} open={open} runs={runs} />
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
            <button className="sh-back" onClick={() => back({ view: "lesson", topicId: selected.lesson.item.id })}>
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
              exit={() => back({ view: "lesson", topicId: selected.lesson.item.id })}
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
            runs={runs}
            back={() => back({ view: "lesson", topicId: selected.lesson.item.id })}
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
              reader={{
                size: fontSize, resize: setFontSize, focused, toggleFocus: () => setFocused(!focused),
                back: (
                  <button
                    className="sh-back" aria-label={backName(origin)} title={backName(origin)}
                    onClick={() => back(origin)}
                  >
                    <ArrowLeft size={16} /> <span>{backName(origin)}</span>
                  </button>
                ),
                quick: (
                  <div className="sh-reader-tools" role="group" aria-label="Ghi nhanh">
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
                ),
              }}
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
                <Install />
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
