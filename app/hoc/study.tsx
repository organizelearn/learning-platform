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
  Dumbbell,
  Gamepad2,
  GraduationCap,
  Keyboard,
  Languages,
  Layers,
  LayoutGrid,
  LoaderCircle,
  LogOut,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Monitor,
  MonitorSmartphone,
  RotateCcw,
  Route,
  Search,
  Shuffle,
  Sparkles,
  X,
} from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import {
  cardItems,
  completedTopics,
  placeOf,
  type Dashboard,
  type Lesson,
  type Receipt,
  type Summary,
  type Track,
} from "@/lib/study/types";
import { buildDeck, dayFormatter } from "@/lib/study/review";
import { branchNames } from "@/lib/study/passage";
import { missingBefore, PAGE, searchLessons } from "@/lib/study/search";
import type { Link as NoteLink } from "@/lib/study/words";
import {
  addGoal,
  addTopics,
  emptyPlan,
  nextStep,
  type Revision,
} from "@/lib/study/plan";
import { request } from "./request";
import LessonView from "./lesson";
import Review from "./review";
import PlanView, { type Draft } from "./plan";
import Agenda from "./agenda";
import Activity from "./activity";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import Drafts from "./draft";
import Exams from "./exam";
import Game from "./game";
import { Notes, Words } from "./notebook";
import ReportView from "./report";
import Practice from "./practice";
import Skills from "./skills";
import SentenceOrder from "./order";
import { Reminders } from "./settings";
import { DevicePanel, kindNames, LockScreen, stamp, SyncBar, useDevice } from "./device";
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

type View =
  | "today"
  | "library"
  | "words"
  | "notes"
  | "drafts"
  | "game"
  | "plan"
  | "review"
  | "practice"
  | "skills"
  | "order"
  | "report"
  | "exams"
  | "history"
  | "device"
  | "lesson";
type InstallEvent = Event & { prompt: () => Promise<void> };
const tracks: Track[] = ["TOEIC", "IELTS", "HSK", "Kiến thức", "FIFO"];
const navigation = [
  { id: "today", label: "Hôm nay", icon: LayoutGrid },
  { id: "library", label: "Kho bài học", icon: BookOpen },
  { id: "plan", label: "Lộ trình", icon: Route },
  { id: "review", label: "Ôn thẻ", icon: Layers },
  { id: "report", label: "Tiến độ", icon: ChartColumn },
] as const;
const names: Partial<Record<Track, string>> = {
  TOEIC: "Tiếng Anh công sở",
  IELTS: "Tiếng Anh học thuật",
  HSK: "Tiếng Trung",
  "Kiến thức": "Các lĩnh vực của tôi",
  FIFO: "Ví dụ kỹ thuật",
};
const shelves: View[] = ["library", "words", "notes", "drafts"];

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
          Muốn học khi mất mạng, mở mục Thiết bị, tin cậy máy này rồi tải bài về.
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

export default function Study({ demo }: { demo: boolean }) {
  const [view, setView] = useState<View>("today");
  const [data, setData] = useState<Dashboard>();
  const [selected, setSelected] = useState<{
    lesson: Lesson;
    digest: string;
  }>();
  const [track, setTrack] = useState<Track | "">("");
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
  const [noteLink, setNoteLink] = useState<NoteLink>();
  const [limit, setLimit] = useState(PAGE);
  const [draft, setDraft] = useState<Draft>();
  const [origin, setOrigin] = useState<"library" | "plan">("library");
  const [asking, setAsking] = useState(false);
  const [lookup, setLookup] = useState("");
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
  // The Windows helper opens /hoc#tra=term. The part after # never leaves this machine.
  useEffect(() => {
    const take = () => {
      if (location.hash === "#kien-thuc") {
        history.replaceState(null, "", location.pathname);
        setView("library");
        setTrack("Kiến thức");
        setProgress("");
        setDuration("");
        setLevel("");
        setTag("");
        setQuery("");
        setLimit(PAGE);
        return;
      }
      const term = /^#tra=(.+)$/.exec(location.hash)?.[1];
      if (!term) return;
      history.replaceState(null, "", location.pathname);
      try {
        setLookup(decodeURIComponent(term).slice(0, 120));
        setView("words");
      } catch {
        // A damaged address is ignored.
      }
    };
    const first = setTimeout(take, 0);
    window.addEventListener("hashchange", take);
    return () => {
      clearTimeout(first);
      window.removeEventListener("hashchange", take);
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
  function go(next: View) {
    ++activity.current;
    setLoading(false);
    setView(next);
    setSelected(undefined);
    setLimit(PAGE);
    setQuery("");
    setLevel("");
    setTrack("");
    setProgress("");
    setDuration("");
    setTag("");
    setNoteLink(undefined);
    setLookup("");
    window.scrollTo(0, 0);
  }
  function filter(t: Track | "") {
    setTrack(t);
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
        if (view !== "order" && view !== "lesson") {
          setOrigin(view === "plan" ? "plan" : "library");
          libraryPosition.current = view === "library" ? window.scrollY : 0;
          setFocused(false);
        }
        setView(order && next.lesson.item.revision === item.revision ? "order" : "lesson");
        window.scrollTo(0, 0);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể mở bài.");
    } finally {
      if (version === activity.current) setLoading(false);
    }
  }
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
    go("plan");
  }
  function savePlan(plan: Revision) {
    ++generation.current;
    setData((prev) => prev && { ...prev, plan });
  }
  const items = data?.items ?? [],
    events = data?.events ?? [];
  const completed = completedTopics(items, events);
  const cards = data ? cardItems(data).length : 0;
  const byTrack = tracks.filter((t) => items.some((i) => i.track === t));
  const courses = byTrack.filter((t) => t !== "FIFO");
  const withQuiz = items.filter((i) => i.quiz && i.track !== "FIFO");
  const recent = items.find((i) => i.id === events[0]?.topicId);
  const planned = data?.plan && nextStep(data.plan.plan, items, events);
  const hero =
    planned ??
    items.find((i) => i.track === recent?.track && !completed.has(i.id)) ??
    items.find((i) => !completed.has(i.id)) ??
    items[0];
  const studied = items.some((i) => i.cardId && completed.has(i.id));
  const sentenceLessons = items.filter((i) => i.lines && completed.has(i.id));
  const lastOrder = events.find((e) => e.passage?.task === "order");
  const forOrder = sentenceLessons.find((i) => i.id === lastOrder?.topicId)
    ?? sentenceLessons.find((i) => i.id === recent?.id)
    ?? sentenceLessons[0];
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
  const filtered = searchLessons(items, { query, track, level, tag }).filter(
    (i) => (!progress || completed.has(i.id) === (progress === "done")) &&
      (!duration || i.minutes <= Number(duration)),
  );
  const tags = [
    ...new Set(
      items
        .filter((i) => !track || i.track === track)
        .flatMap((i) => i.tags ?? []),
    ),
  ].sort();
  const openId = (id: string) => {
    const item = items.find((i) => i.id === id);
    if (item) void open(item);
    else go("words");
  };
  const takeNote = (link: NoteLink) => {
    go("notes");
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
          <button className="sh-brand" onClick={() => go("today")}>
            <span />
            Study Hub
          </button>
          <nav>
            {navigation.map(({ id, label, icon: Icon }) => (
              <button
                aria-current={
                  view === id ||
                  (view === "lesson" && id === origin) ||
                  ((view === "practice" || view === "skills" || view === "game" || view === "order") && id === "review") ||
                  (shelves.includes(view) && id === "library") ||
                  ((view === "history" || view === "exams") && id === "report")
                    ? "page"
                    : undefined
                }
                key={id}
                onClick={() => go(id)}
              >
                <Icon size={18} />
                {label}
              </button>
            ))}
          </nav>
          <aside>
            <button
              className="sh-device"
              aria-label={
                "Thiết bị" +
                (device.waiting ? `, ${device.waiting} lượt chưa gửi` : "")
              }
              aria-current={view === "device" ? "page" : undefined}
              onClick={() => go("device")}
            >
              <MonitorSmartphone size={18} />
              {device.waiting > 0 && <b>{device.waiting}</b>}
            </button>
            <Install />
            {demo ? (
              <span className="sh-demo">Bản thử</span>
            ) : (
              <>
                <Link href="/tai-lieu">Thư viện</Link>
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
            study={() => (hero ? void open(hero) : go("library"))}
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
        {view === "today" && hero && (
          <>
            <div className="sh-heading">
              <div>
                <p className="sh-date">{today}</p>
                <h1>Hôm nay</h1>
              </div>
              <button className="sh-search" onClick={() => go("library")}>
                <Search size={18} /> Tìm bài học
              </button>
            </div>
            <div className="sh-overview">
            <section className="sh-hero">
              <div className="sh-kicker">
                <Sparkles size={16} />{" "}
                {planned
                  ? "Bài tiếp theo trong lộ trình"
                  : recent
                    ? "Bài tiếp theo"
                    : "Bắt đầu học"}
              </div>
              <h2>{hero.title}</h2>
              <p>
                {placeOf(hero)}
                <span>·</span> <Clock3 size={15} />{" "}
                {hero.minutes} phút
              </p>
              <button className="sh-primary" onClick={() => open(hero)}>
                Vào bài học <ArrowRight size={18} />
              </button>
            </section>
            {data && <Activity data={data} report={() => go("report")} />}
            </div>
            <div className="sh-day-actions">
            {data?.plan && (
              <Agenda
                key={data.today}
                data={data}
                save={savePlan}
                refresh={refresh}
                open={open}
                review={() => go("review")}
                edit={() => go("plan")}
              />
            )}
            <div className="sh-drills">
            {!data?.plan && due.length > 0 && (
              <button className="sh-due" onClick={() => go("review")}>
                <Layers size={19} />
                <span>
                  <strong>{due.length} thẻ đến hạn ôn</strong>
                  <small>
                    {due
                      .slice(0, 3)
                      .map((d) => d.item.keyword)
                      .join(" · ")}
                  </small>
                </span>
                <ArrowRight size={18} />
              </button>
            )}
              <button className="sh-due" onClick={() => go("skills")}>
                <Dumbbell size={19} />
                <span>
                  <strong>Luyện theo kỹ năng</strong>
                  <small>Từ vựng, gõ, nghe, đọc và ôn lỗi sai</small>
                </span>
                <ArrowRight size={18} />
              </button>
              {studied && (
                <button className="sh-due" onClick={() => go("practice")}>
                  <Keyboard size={19} />
                  <span>
                    <strong>Luyện gõ</strong>
                    <small>Che đáp án, tự gõ lại từ đã học</small>
                  </span>
                  <ArrowRight size={18} />
                </button>
              )}
              {forOrder && (
                <button className="sh-due" onClick={() => open(forOrder, true)}>
                  <Shuffle size={19} />
                  <span>
                    <strong>Xếp câu</strong>
                    <small>{forOrder.track} · {forOrder.title}</small>
                  </span>
                  <ArrowRight size={18} />
                </button>
              )}
            </div>
            </div>
            <div className="sh-section">
              <h2>Chương trình học</h2>
              <button onClick={() => go("library")}>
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
                    onClick={() => {
                      go("library");
                      filter(t);
                    }}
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
                      .slice(0, 4)
                  : (withQuiz.length ? withQuiz : items).slice(0, 3),
              )}
            </div>
          </>
        )}
        {shelves.includes(view) && (
          <div className="sh-choicebar" role="group" aria-label="Phần kho">
            {(
              [
                ["library", "Bài học"],
                ["words", "Từ của tôi"],
                ["notes", "Ghi chú"],
                ...(data?.settings.drafts
                  ? ([["drafts", "Bản nháp"]] as const)
                  : []),
              ] as const
            ).map(([id, name]) => (
              <button key={id} aria-pressed={view === id} onClick={() => go(id)}>
                {name}
              </button>
            ))}
          </div>
        )}
        {view === "drafts" && data?.settings.drafts && <Drafts />}
        {view === "words" && data && (
          <Words
            key={lookup}
            lookup={lookup}
            data={data}
            refresh={refresh}
            open={openId}
            note={takeNote}
          />
        )}
        {view === "notes" && data && (
          <Notes
            key={noteLink?.id ?? ""}
            data={data}
            start={noteLink}
            open={openId}
          />
        )}
        {view === "library" && (
          <>
            <div className="sh-heading">
              <h1>Kho bài học</h1>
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
              <button aria-pressed={!track} onClick={() => filter("")}>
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
            {Boolean(filtered.length && (duration || progress || tag || track || query)) &&
              <button className="sh-link" onClick={() => go("library")}><X size={14} /> Xóa bộ lọc</button>}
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
                <button onClick={() => go("library")}>Xóa bộ lọc</button>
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
        {view === "review" && data && (
          <button className="sh-back" onClick={() => go("skills")}>
            <Dumbbell size={16} /> Luyện theo kỹ năng
          </button>
        )}
        {view === "skills" && data && (
          <Skills data={data} save={save} refresh={refresh} open={open} go={go} />
        )}
        {view === "review" && data?.settings.games && (
          <button className="sh-back" onClick={() => go("game")}>
            <Gamepad2 size={16} /> Chơi ghép cặp
          </button>
        )}
        {view === "game" && data?.settings.games && (
          <Game data={data} refresh={refresh} back={() => go("review")} />
        )}
        {view === "review" && data && cards > 0 && (
          <Review
            data={data}
            save={save}
            browse={() => go("library")}
            refresh={refresh}
            practice={() => go("practice")}
          />
        )}
        {view === "practice" && data && cards > 0 && (
          <Practice
            data={data}
            save={save}
            refresh={refresh}
            browse={() => go("library")}
          />
        )}
        {(view === "report" || view === "exams" || view === "history") &&
          data && (
            <div className="sh-choicebar" role="group" aria-label="Phần tiến độ">
              {(
                [
                  ["report", "Báo cáo"],
                  ["exams", "Kỳ thi"],
                  ["history", "Lịch sử"],
                ] as const
              ).map(([id, name]) => (
                <button
                  key={id}
                  aria-pressed={view === id}
                  onClick={() => go(id)}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        {view === "report" && data && items.length > 0 && (
          <>
            <div className="sh-heading">
              <h1>Tiến độ</h1>
            </div>
            <ReportView data={data} open={open} commit={commit} />
          </>
        )}
        {view === "exams" && data && (
          <Exams data={data} refresh={refresh} open={open} />
        )}
        {view === "history" && (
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
              <button className="sh-primary" onClick={() => go("library")}>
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
        {view === "order" && selected && (
          <>
            <button className="sh-back" onClick={() => setView("lesson")}>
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
              exit={() => setView("lesson")}
            />
          </>
        )}
        {view === "lesson" && selected && (
          <div className={focused ? "sh-reader is-focused" : "sh-reader"} style={{ "--reader-size": fontSize + "px" } as React.CSSProperties}>
            <div className="sh-reader-tools">
            <button
              className="sh-back"
              onClick={() => {
                setView(origin);
                setSelected(undefined);
                if (origin === "library") requestAnimationFrame(() => window.scrollTo(0, libraryPosition.current));
              }}
            >
              <ArrowLeft size={16} />{" "}
              {origin === "plan" ? "Lộ trình" : "Kho bài học"}
            </button>
            <div role="group" aria-label="Cỡ chữ">
              <button aria-label="Giảm cỡ chữ" disabled={fontSize <= 15} onClick={() => setFontSize(fontSize - 2)}><Minus size={16} /></button>
              <button aria-label="Đặt lại cỡ chữ" title="Đặt lại cỡ chữ" onClick={() => setFontSize(17)}>{fontSize}px</button>
              <button aria-label="Tăng cỡ chữ" disabled={fontSize >= 23} onClick={() => setFontSize(fontSize + 2)}><Plus size={16} /></button>
            </div>
            <button aria-pressed={focused} aria-label="Đọc tập trung" title="Đọc tập trung" onClick={() => setFocused(!focused)}>
              {focused ? <Minimize2 size={16}/> : <Maximize2 size={16}/>} <span>{focused ? "Thu gọn" : "Đọc tập trung"}</span>
            </button>
            </div>
            <LessonView
              key={selected.lesson.item.id}
              order={() => {
                setView("order");
                window.scrollTo(0, 0);
              }}
              lesson={selected.lesson}
              digest={selected.digest}
              done={completed.has(selected.lesson.item.id)}
              events={events}
              save={save}
              missing={missingBefore(selected.lesson.item, items, completed)}
              open={open}
              note={takeNote}
            />
          </div>
        )}
        {view === "device" && data && (
          <>
            <div className="sh-theme">Giao diện <ThemeToggle /></div>
            <DevicePanel data={data} device={device} refresh={refresh} />
          </>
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
