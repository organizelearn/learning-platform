// Which screen is open, kept in the part of the address after #. It never reaches the server.
// Nothing here touches the window, so the tests can call it directly.
export type PracticeTab = "due" | "typing" | "skills" | "more";
export type LibraryTab = "lessons" | "packs" | "decks" | "words" | "notes" | "drafts";
export type ReportTab = "overview" | "exams" | "history";
export type SettingsTab = "learning" | "device";
// What fills the screen instead of the text of a lesson.
export type LessonMode = "order" | "practice";

export type RouteState =
  | { view: "today" }
  | { view: "practice"; tab: PracticeTab }
  | { view: "library"; tab: LibraryTab; track?: string; lookup?: string }
  | { view: "plan" }
  | { view: "report"; tab: ReportTab }
  | { view: "settings"; tab: SettingsTab }
  | { view: "lesson"; topicId: string; mode?: LessonMode };
export type MainView = RouteState["view"];

// The first tab of a view is the one a bare address opens.
const practice = ["due", "typing", "skills", "more"] as const;
const library = ["lessons", "packs", "decks", "words", "notes", "drafts"] as const;
const report = ["overview", "exams", "history"] as const;
const settings = ["learning", "device"] as const;
const lessonModes = ["order", "practice"] as const;
const SUBJECTS = "Kiến thức";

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
  switch (view) {
    case "plan":
      return part === undefined ? { view } : today;
    case "practice": {
      const tab = pick(practice);
      return tab ? { view, tab } : today;
    }
    case "report": {
      const tab = pick(report);
      return tab ? { view, tab } : today;
    }
    case "settings": {
      const tab = pick(settings);
      return tab ? { view, tab } : today;
    }
    case "library": {
      const tab = pick(library);
      const track = decode(options.get("track") ?? "");
      return tab ? { view, tab, ...(tab === "lessons" && track ? { track } : {}) } : today;
    }
    case "lesson": {
      const topicId = decode(part ?? "");
      const mode = lessonModes.find((m) => m === options.get("mode"));
      return topicId ? { view, topicId, ...(mode ? { mode } : {}) } : today;
    }
    default:
      return today;
  }
}

/** The word being looked up is left out on purpose: it must not stay in the history of the browser. */
export function toHash(state: RouteState): string {
  switch (state.view) {
    case "practice":
      return "#practice" + (state.tab === practice[0] ? "" : "/" + state.tab);
    case "report":
      return "#report" + (state.tab === report[0] ? "" : "/" + state.tab);
    case "settings":
      return "#settings" + (state.tab === settings[0] ? "" : "/" + state.tab);
    case "library":
      if (state.tab !== library[0]) return "#library/" + state.tab;
      if (state.track === SUBJECTS) return "#kien-thuc";
      return "#library" + (state.track ? "?track=" + encodeURIComponent(state.track) : "");
    case "lesson":
      return "#lesson/" + encodeURIComponent(state.topicId) + (state.mode ? "?mode=" + state.mode : "");
    default:
      return "#" + state.view;
  }
}
