import { pageFrom } from "@/lib/paging";

// Which screen is open, kept in the part of the address after #. It never reaches the server.
// Nothing here touches the window, so the tests can call it directly.
export type PracticeTab = "due" | "typing" | "skills";
export type LibraryTab = "lessons" | "packs" | "decks" | "words" | "notes" | "drafts";
export type ReportTab = "overview" | "exams" | "history";
export type SettingsTab = "learning" | "device";
// What fills the screen instead of the text of a lesson.
export type LessonMode = "order" | "practice";

// `run` says that an exercise fills the screen. What it asks stays out of the address.
export type LessonStatus = "new" | "done";
export type LessonFilter = { track?: string; level?: string; status?: LessonStatus; max?: number; tag?: string };
export type RouteState =
  | { view: "today"; session?: true }
  | { view: "practice"; tab: PracticeTab; page?: number; topic?: string; run?: true }
  | ({ view: "library"; tab: LibraryTab; lookup?: string; page?: number } & LessonFilter)
  | { view: "plan" }
  | { view: "report"; tab: ReportTab; page?: number; run?: true }
  | { view: "settings"; tab: SettingsTab }
  | { view: "lesson"; topicId: string; mode?: LessonMode; run?: true };
export type MainView = RouteState["view"];
// An exercise that covers the screen it was started from. Back closes it like its own button does.
export type Runs = { on: boolean; start: () => void; stop: () => void };
// The page of the list on the screen. What is typed to search stays out of the address, so a page of
// a list filtered that way is marked: opening it again without the filter would show something else.
export type Paging = { page: number; turn: (page: number, how?: { replace?: boolean; filtered?: boolean }) => void };

// The first tab of a view is the one a bare address opens.
const practice = ["due", "typing", "skills"] as const;
const library = ["lessons", "packs", "decks", "words", "notes", "drafts"] as const;
const report = ["overview", "exams", "history"] as const;
const settings = ["learning", "device"] as const;
const lessonModes = ["order", "practice"] as const;
const statuses = ["new", "done"] as const;
// The choices of the longest lesson in minutes.
export const DURATIONS = [10, 15, 30, 45, 60];
const SUBJECTS = "Kiến thức";
// Tabs with a list long enough for pages.
const long: readonly string[] = ["due", "typing", "lessons", "decks", "words", "notes", "history"];

function decode(text: string) {
  try {
    return decodeURIComponent(text);
  } catch {
    // A damaged address is ignored.
    return "";
  }
}

export function parseHash(hash: string): RouteState {
  const today: RouteState = { view: "today" };
  // Addresses from before this format. The Windows helper still opens the second one.
  if (hash === "#kien-thuc") return { view: "library", tab: "lessons", track: SUBJECTS };
  if (hash.startsWith("#tra=")) {
    const lookup = decode(hash.slice("#tra=".length)).trim().slice(0, 120);
    return lookup ? { view: "library", tab: "words", lookup } : today;
  }
  const [path, query = ""] = hash.replace(/^#/, "").split("?");
  const [view, part, ...rest] = path.split("/");
  if (rest.length) return today;
  const options = new Map(query.split("&").map((pair) => [pair.split("=")[0], pair.split("=")[1] ?? ""]));
  const pick = <T extends string>(tabs: readonly T[]) =>
    part === undefined ? tabs[0] : tabs.find((tab) => tab === part);
  const at = (tab: string) => {
    const page = long.includes(tab) ? pageFrom(options.get("page")) : 1;
    return page > 1 ? { page } : {};
  };
  const run = options.get("run") === "1" ? { run: true as const } : {};
  switch (view) {
    case "today":
      return part === "session" ? { view, session: true } : today;
    case "plan":
      return part === undefined ? { view } : today;
    case "practice": {
      // Putting sentences together and the games had a tab of their own before.
      const tab = part === "more" ? "skills" : pick(practice);
      const topic = tab === "typing" ? decode(options.get("topic") ?? "") : "";
      return tab ? { view, tab, ...at(tab), ...(topic ? { topic } : {}), ...run } : today;
    }
    case "report": {
      const tab = pick(report);
      return tab ? { view, tab, ...at(tab), ...run } : today;
    }
    case "settings": {
      const tab = pick(settings);
      return tab ? { view, tab } : today;
    }
    case "library": {
      const tab = pick(library);
      if (tab !== "lessons") return tab ? { view, tab, ...at(tab) } : today;
      const text = (name: string) => decode(options.get(name) ?? "");
      const track = text("track"), level = text("level"), tag = text("tag");
      const status = statuses.find((s) => s === options.get("status"));
      const max = DURATIONS.find((n) => String(n) === options.get("max"));
      return {
        view, tab,
        ...(track ? { track } : {}),
        // A level belongs to a programme.
        ...(track && level ? { level } : {}),
        ...(status ? { status } : {}),
        ...(max ? { max } : {}),
        ...(tag ? { tag } : {}),
        ...at(tab),
      };
    }
    case "lesson": {
      const topicId = decode(part ?? "");
      const mode = lessonModes.find((m) => m === options.get("mode"));
      return topicId ? { view, topicId, ...(mode ? { mode } : {}), ...(mode === "practice" ? run : {}) } : today;
    }
    default:
      return today;
  }
}

/** The word being looked up is left out on purpose: it must not stay in the history of the browser. */
export function toHash(state: RouteState): string {
  const page = "page" in state && state.page && state.page > 1 ? "page=" + state.page : "";
  const run = "run" in state && state.run ? "run=1" : "";
  const text = (name: string, value?: string | number) => (value ? name + "=" + encodeURIComponent(value) : "");
  const query = (...parts: string[]) => {
    const kept = parts.filter(Boolean).join("&");
    return kept && "?" + kept;
  };
  switch (state.view) {
    case "practice":
      return "#practice" + (state.tab === practice[0] ? "" : "/" + state.tab) + query(text("topic", state.topic), page, run);
    case "report":
      return "#report" + (state.tab === report[0] ? "" : "/" + state.tab) + query(page, run);
    case "settings":
      return "#settings" + (state.tab === settings[0] ? "" : "/" + state.tab);
    case "library": {
      if (state.tab !== library[0]) return "#library/" + state.tab + query(page);
      const asked = query(
        text("track", state.track), text("level", state.level), text("status", state.status), text("max", state.max), text("tag", state.tag), page,
      );
      return asked === query(text("track", SUBJECTS)) ? "#kien-thuc" : "#library" + asked;
    }
    case "lesson":
      return "#lesson/" + encodeURIComponent(state.topicId) + query(text("mode", state.mode), run);
    case "today":
      return "#today" + (state.session ? "/session" : "");
    default:
      return "#" + state.view;
  }
}
