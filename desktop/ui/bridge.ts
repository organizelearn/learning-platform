import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type { BoardData } from "@/components/detail/canvas-board";
import type { Deck } from "@/lib/study/deck";

export type Anchor = { page?: number; seconds?: number };
export type Note = { id: string; text: string; anchor?: Anchor; createdAt: string; updatedAt: string };
export type Position = Anchor & { scroll?: number; total?: number };
export type Item = {
  id: string;
  kind: "file" | "link" | "note" | "canvas";
  title?: string;
  description?: string;
  url?: string;
  notes?: Note[];
  tags?: string[];
  position?: Position;
  canvas?: BoardData;
  favorite?: boolean;
  archived?: boolean;
  trashed?: boolean;
  createdAt: string;
  updatedAt: string;
  openedAt?: string;
  // Files only. `path` is relative to the library.
  path?: string;
  name?: string;
  folder?: string;
  view?: "pdf" | "markdown" | "text" | "image" | "video" | "audio" | "other";
  size?: number;
  mtime?: number;
  missing?: boolean;
  candidates?: string[];
};
export type DeckState = "draft" | "waiting" | "synced" | "error" | "conflict";
export type DeckRow = {
  key: string; title: string; cards: number; questions: number; state: DeckState; message?: string; code?: string;
  updatedAt: string; version?: number; archived: boolean; edited: boolean; newer?: number;
};
/** One file of .study-hub/drafts. */
export type Draft = {
  key: string; value: Deck; approved?: Deck; state: DeckState; source?: { snippet: string; sourceDocId: string; headingContext?: string };
  synced?: { version: number; value: Deck }; theirs?: { version: number; value: Deck };
};
export type Open = {
  status: "open";
  connected: boolean;
  recovered: boolean;
  root: string;
  name: string;
  folders: string[];
  tags: Record<string, { color: string }>;
  collections: { id: string; name: string; items: string[] }[];
  items: Item[];
  move?: { revision: number; running?: { name: "move" | "check" | "clean"; done: number; total: number } };
  decks?: { broken: number; account?: { ai: boolean; demo: boolean }; decks: DeckRow[]; elsewhere: { key: string; title: string; version: number }[] };
};
export type State = Open | { status: "none" | "gone" | "new" | "damaged"; folder?: string; message?: string };
export type Added = { added: number; skipped: number; renamed: string[]; failed: { name: string; reason: string }[] };

type Reply<T> = { ok: true; value: T } | { ok: false; error: string; code?: string };
type Bridge = {
  call: (name: string, ...args: unknown[]) => Promise<Reply<unknown>>;
  // An array: a FileList does not survive the way into the preload.
  drop: (files: File[], folder: string) => Promise<Reply<Added>>;
  onChange: (run: (state: State) => void) => () => void;
};
const bridge = () => (window as unknown as { library: Bridge }).library;

export class CallError extends Error {
  constructor(message: string, public code?: string) {
    super(message);
  }
}
const open = <T>(reply: Reply<T>) => {
  if (!reply.ok) throw new CallError(reply.error, reply.code);
  return reply.value;
};
export const call = async <T = void>(name: string, ...args: unknown[]) => open((await bridge().call(name, ...args)) as Reply<T>);
export const drop = async (files: FileList, folder: string) => open(await bridge().drop([...files], folder));

/** Runs one action and says so when it did not work. Nothing changes on screen before Windows did it. */
export async function attempt<T>(work: () => Promise<T>): Promise<T | undefined> {
  try {
    return await work();
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Chưa làm được việc này.");
  }
}
export function reportAdded(done?: Added) {
  if (!done) return;
  if (done.added) toast.success(`Đã chép ${done.added} tệp vào thư viện`);
  if (done.renamed.length) toast.info("Trùng tên nên đã đổi thành " + done.renamed.slice(0, 5).join(", "));
  for (const f of done.failed.slice(0, 5)) toast.error(f.name + ": " + f.reason);
}

export function useLibrary() {
  const [state, setState] = useState<State>();
  const refresh = useCallback(async () => {
    const next = await attempt(() => call<State>("state"));
    if (next) setState(next);
  }, []);
  useEffect(() => {
    const stop = bridge().onChange(setState);
    const timer = setTimeout(() => void refresh(), 0);
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [refresh]);
  return { state, refresh };
}

export const fileUrl = (item: Item) => `study-local://item/${item.id}?v=${item.mtime ?? 0}`;
export const titleOf = (item: Item) => item.title || item.name || "Chưa đặt tên";
