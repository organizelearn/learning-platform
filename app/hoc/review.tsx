import { useState } from "react";
import { ArrowRight, Keyboard, Layers, PencilLine, RotateCcw } from "lucide-react";
import { useHotkeys } from "react-hotkeys-hook";
import {
  buildDeck,
  flips,
  type CardState,
  type DeckItem,
  type ReviewCard,
} from "@/lib/study/review";
import { shortDay } from "@/lib/study/plan";
import { algorithmNames, type Algorithm } from "@/lib/study/srs";
import {
  cardItems,
  isChinese,
  termPattern,
  type Dashboard,
  type Receipt,
} from "@/lib/study/types";
import { Pager } from "@/components/pager";
import { paged } from "@/lib/paging";
import { request } from "./request";
import type { Paging, RouteState, Runs } from "./route-state";
import { useRun } from "./use-run";
import { useSubmit } from "./use-submit";

type Save = (r: Receipt) => void;
export type Deck = { digest: string; cards: ReviewCard[] };

// Stable, so React calls it on mount only and later renders keep the focus.
const focusOnMount = (node: HTMLElement | null) => node?.focus();
const answerName = (response?: string) =>
  response === "remember" ? "Nhớ" : "Quên";
const byTyping = (a?: Algorithm) => a === "leitner" || a === "fsrs";
const reason = (state: CardState) =>
  state.algorithm
    ? `${algorithmNames[state.algorithm]}, hộp ${state.srs!.box}`
    : state.streak
    ? `Nhớ ${state.streak} ngày ôn liên tiếp, cách ${state.interval} ngày`
    : "Quên ở lượt cuối, ôn lại sau 1 ngày";

// Flips one saved self-assessment by adding an event that refers to it.
function Correct({
  event,
  digest,
  save,
}: {
  event: Receipt;
  digest: string;
  save: Save;
}) {
  const { pending, busy, error, send } = useSubmit(save);
  const response = event.response === "remember" ? "forget" : "remember";
  return (
    <>
      <button
        className="sh-link"
        disabled={busy}
        onClick={() =>
          send({
            topicId: event.topicId,
            ...(event.named ? { cardId: event.cardId } : {}),
            deckVersion: event.deckVersion,
            digest,
            kind: "recall",
            response,
            replaces: event.id,
          })
        }
      >
        <PencilLine size={14} />
        {busy
          ? "Đang lưu…"
          : pending
            ? "Gửi lại"
            : "Sửa thành " + answerName(response)}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

export function ReviewSession({
  deck,
  data,
  save,
  exit,
  next,
}: {
  deck: Deck;
  data: Dashboard;
  save: Save;
  exit: () => void;
  // Names what follows when this is one step of a longer sitting, which has its own way to stop.
  next?: string;
}) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  // One receipt per card, replaced in place by a correction.
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const { pending, busy, error, send } = useSubmit(save);
  const current = deck.cards[index];
  const receipt = receipts[index];
  function keep(saved?: Receipt) {
    if (saved)
      setReceipts((list) => {
        const next = [...list];
        next[index] = saved;
        return next;
      });
  }
  async function answer(response: "remember" | "forget") {
    if (!current || !flipped || receipt) return;
    keep(
      await send({
        topicId: current.topicId,
        cardId: current.card.id,
        deckVersion: current.deckVersion,
        digest: deck.digest,
        kind: "recall",
        response,
      }),
    );
  }
  const ready = !!current && flipped && !receipt && !pending;
  useHotkeys("1", () => void answer("forget"), { enabled: ready });
  useHotkeys("2", () => void answer("remember"), { enabled: ready });

  if (!current) {
    const remembered = receipts.filter((r) => r.response === "remember").length;
    return (
      <section className="sh-box sh-card">
        <h2>Xong phiên ôn</h2>
        <p>
          Nhớ {remembered}/{receipts.length} thẻ. Thẻ đã quên hẹn lại sau 1
          ngày.
        </p>
        <button className="sh-primary" autoFocus onClick={exit}>
          {next ?? "Về danh sách thẻ"} <ArrowRight size={17} />
        </button>
      </section>
    );
  }
  const { card, title } = current;
  const item = cardItems(data).find((i) => i.id === current.topicId);
  const lang = isChinese(item?.track) ? "zh" : "en";
  const deckNow = buildDeck(
    cardItems(data),
    data.events,
    data.today,
    data.timezone,
    data.rules,
  );
  const state =
    receipt &&
    [...deckNow.due, ...deckNow.fresh, ...deckNow.later].find(
      (d) => d.cardId === card.id,
    )?.state;
  return (
    <section className="sh-box sh-card" key={card.id} data-focus>
      <div className="sh-kicker">
        <Layers size={16} /> Thẻ {index + 1}/{deck.cards.length}
        {!next && (
          <button className="sh-link" onClick={exit}>
            Dừng ôn
          </button>
        )}
      </div>
      <h2 lang={lang}>{card.term}</h2>
      <p className="sh-context" lang={lang}>
        {card.context
          .split(termPattern(card.term))
          .map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part))}
      </p>
      {!flipped ? (
        <button
          className="sh-primary"
          autoFocus
          onClick={() => setFlipped(true)}
        >
          Lật thẻ <RotateCcw size={16} />
        </button>
      ) : (
        <>
          {/* Focus moves to the meaning, not to an answer, so a second Enter cannot grade. */}
          <div
            className="sh-meaning"
            tabIndex={-1}
            ref={focusOnMount}
          >
            <strong>{card.meaning}</strong>
            {card.pronunciation && <span>{card.pronunciation}</span>}
            <small>{title}</small>
          </div>
          {!receipt && !pending && (
            <div className="sh-answers">
              <button onClick={() => answer("forget")}>
                Quên <kbd>1</kbd>
              </button>
              <button onClick={() => answer("remember")}>
                Nhớ <kbd>2</kbd>
              </button>
            </div>
          )}
          {!receipt && pending && (
            <button
              className="sh-primary"
              disabled={busy}
              onClick={() =>
                answer(pending.response === "remember" ? "remember" : "forget")
              }
            >
              {busy ? "Đang lưu…" : "Gửi lại"}
            </button>
          )}
          {error && <p role="alert">{error}</p>}
          {receipt && state && (
            <>
              <div className="sh-feedback" role="status">
                <strong>
                  {answerName(receipt.response)} · Ôn lại{" "}
                  {shortDay(state.dueOn)}
                </strong>
                <p>{reason(state)}</p>
              </div>
              <Correct
                key={receipt.id}
                event={receipt}
                digest={deck.digest}
                save={(saved) => {
                  save(saved);
                  keep(saved);
                }}
              />
              <button
                className="sh-primary"
                autoFocus
                onClick={() => {
                  setIndex(index + 1);
                  setFlipped(false);
                }}
              >
                {index + 1 < deck.cards.length ? "Thẻ tiếp theo" : "Xem kết quả"}{" "}
                <ArrowRight size={17} />
              </button>
            </>
          )}
        </>
      )}
    </section>
  );
}

function Row({
  entry: { item, term, state, recalls },
  data,
  save,
}: {
  entry: DeckItem;
  data: Dashboard;
  save: Save;
}) {
  const when = (at: string) =>
    new Date(at).toLocaleString("vi-VN", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: data.timezone,
    });
  return (
    <details>
      <summary className="sh-row">
        <span className="sh-word">
          <strong>{term}</strong>
          <small>
            {item.track} {item.level} · {item.title}
          </small>
        </span>
        <b>
          {!state
            ? "Thẻ mới"
            : state.dueOn <= data.today
              ? "Đến hạn"
              : shortDay(state.dueOn)}
        </b>
      </summary>
      <div className="sh-detail">
        {state ? (
          <p>
            Hạn {shortDay(state.dueOn)} · {reason(state)}
          </p>
        ) : (
          <p>Chưa ôn lần nào.</p>
        )}
        <ul>
          {recalls.toReversed().map(({ at, event, first }) => (
            <li key={first.id}>
              <span>
                {when(at)} · {answerName(event.response)}
                {event !== first &&
                  ` (đã sửa ${when(event.at)}, ban đầu ${answerName(first.response)})`}
              </span>
              <Correct
                key={event.id}
                event={event}
                digest={data.digest}
                save={save}
              />
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}

// Enough to see what comes next. The rest is one press away.
const PAGE = 20;
type Shown = "all" | "due" | "fresh" | "later";
const filters: [Shown, string][] = [
  ["all", "Tất cả"],
  ["due", "Đến hạn"],
  ["fresh", "Thẻ mới"],
  ["later", "Chưa đến hạn"],
];

export default function Review({
  data,
  save,
  refresh,
  go,
  paging,
  runs,
}: {
  data: Dashboard;
  save: Save;
  refresh: () => void;
  go: (to: RouteState) => void;
  paging: Paging;
  runs: Runs;
}) {
  const practice = () => go({ view: "practice", tab: "typing" });
  const [deck, setDeck, close] = useRun<Deck>(runs);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [shown, setShown] = useState<Shown>("all");
  const deckNow = buildDeck(
    cardItems(data),
    data.events,
    data.today,
    data.timezone,
    data.rules,
  );
  const due = deckNow.due.filter((d) => flips(d, data.rules)),
    fresh = deckNow.fresh.filter((d) => flips(d, data.rules));
  const typing = deckNow.due.filter((d) => byTyping(d.state?.algorithm));
  const waiting = deckNow.due.filter((d) => d.state?.algorithm === "keep");
  const { later } = deckNow;
  async function start(entries: DeckItem[]) {
    setLoading(true);
    setError("");
    try {
      const { digest, cards } = await request<Deck>("?review=1");
      const byCard = new Map(cards.map((c) => [c.card.id, c]));
      // The list order is the schedule order: most overdue first.
      const ordered = entries.flatMap(
        ({ cardId }) => byCard.get(cardId) ?? [],
      );
      if (!ordered.length) throw Error("Nội dung đã đổi. Hãy tải lại trang.");
      setDeck({ digest, cards: ordered });
      window.scrollTo(0, 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể mở thẻ.");
    } finally {
      setLoading(false);
    }
  }
  if (deck)
    return (
      <ReviewSession
        deck={deck}
        data={data}
        save={save}
        exit={() => {
          close();
          // An answer whose response was lost may already be saved.
          refresh();
        }}
      />
    );
  const all = [...deckNow.due, ...deckNow.fresh, ...later];
  const lists: Record<Shown, DeckItem[]> = { all, due: deckNow.due, fresh: deckNow.fresh, later };
  const list = lists[shown], at = paged(list, paging.page, PAGE);
  return (
    <>
      <div className="sh-heading">
        <h1>Ôn thẻ</h1>
        <small>{all.length} thẻ</small>
      </div>
      {!all.length ? (
        <>
          <p>Thẻ từ xuất hiện ở đây khi bạn luyện gõ theo chủ đề hoặc xác nhận đã học một bài.</p>
          <div className="sh-start">
            {data.items.some((item) => item.cardId) && (
              <button className="sh-primary" onClick={practice}>
                <Keyboard size={16} /> Luyện gõ
              </button>
            )}
            <button className="sh-search" onClick={() => go({ view: "library", tab: "lessons" })}>
              Chọn bài học <ArrowRight size={16} />
            </button>
          </div>
        </>
      ) : (
        <>
          <p>
            {deckNow.due.length} đến hạn · {deckNow.fresh.length} thẻ mới ·{" "}
            {later.length} chưa đến hạn
          </p>
          {waiting.length > 0 && (
            <p>
              {waiting.length} thẻ chuyển từ app cũ đã đến hạn. Chọn cách tính lịch
              trong Cài đặt để ôn tiếp.
            </p>
          )}
          {!deckNow.due.length && !deckNow.fresh.length && (
            <p>
              Hôm nay đã ôn xong. Thẻ gần nhất hẹn{" "}
              {shortDay(later[0].state!.dueOn)}.
            </p>
          )}
          <div className="sh-start">
            {due.length > 0 && (
              <button
                className="sh-primary"
                disabled={loading}
                onClick={() => start(due)}
              >
                Ôn {due.length} thẻ đến hạn <ArrowRight size={16} />
              </button>
            )}
            {fresh.length > 0 && (
              <button
                className={due.length ? "sh-search" : "sh-primary"}
                disabled={loading}
                onClick={() => start(fresh)}
              >
                Ôn {fresh.length} thẻ mới <ArrowRight size={16} />
              </button>
            )}
            <button className="sh-search" onClick={practice}>
              <Keyboard size={16} />{" "}
              {typing.length ? `Gõ ôn ${typing.length} thẻ đến hạn` : "Luyện gõ"}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          <div className="sh-filters sh-gap" role="group" aria-label="Lọc thẻ">
            {filters.map(([id, name]) => (
              <button key={id} aria-pressed={shown === id} onClick={() => { setShown(id); paging.turn(1, { replace: true }); }}>
                {name} ({lists[id].length})
              </button>
            ))}
          </div>
          {!list.length && <p>Không có thẻ nào trong nhóm này.</p>}
          <div className="sh-list">
            {at.rows.map((entry) => (
              <Row
                key={entry.cardId}
                entry={entry}
                data={data}
                save={save}
              />
            ))}
          </div>
          <Pager at={at} onPage={(n) => paging.turn(n, { filtered: shown !== "all" })} />
          <button className="sh-link sh-gap" onClick={() => go({ view: "settings", tab: "learning" })}>
            Chỉnh cách tính lịch (FSRS / Leitner)
          </button>
        </>
      )}
    </>
  );
}
