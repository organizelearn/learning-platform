import { useEffect, useState } from "react";
import type { PersonalInput } from "@/lib/study/personal-store";
import { shuffle, type Dashboard, type Lesson } from "@/lib/study/types";
import { request } from "./request";
import { useSubmit } from "./use-submit";

type Card = NonNullable<Lesson["card"]>;
const PAIRS = 6;
// One pair per word and per meaning, so every match has a single right answer.
function deal(cards: Card[], seed: string) {
  const terms = new Set<string>(),
    meanings = new Set<string>();
  return shuffle(cards, seed)
    .filter((c) => {
      if (terms.has(c.term) || meanings.has(c.meaning)) return false;
      terms.add(c.term);
      meanings.add(c.meaning);
      return true;
    })
    .slice(0, PAIRS);
}

export default function Game({
  data,
  refresh,
  back,
}: {
  data: Dashboard;
  refresh: () => void;
  back: () => void;
}) {
  const [cards, setCards] = useState<Card[]>();
  const [round, setRound] = useState(() => crypto.randomUUID());
  const [picked, setPicked] = useState("");
  const [found, setFound] = useState<string[]>([]);
  const [misses, setMisses] = useState(0);
  const [failed, setFailed] = useState("");
  const { pending, busy, error, send } = useSubmit<PersonalInput, { xp: number }>(
    refresh,
    "?my",
  );
  useEffect(() => {
    let current = true;
    request<{ cards: { card: Card }[] }>("?review=1").then(
      (r) => current && setCards(r.cards.map((c) => c.card)),
      (e: Error) => current && setFailed(e.message),
    );
    return () => {
      current = false;
    };
  }, []);
  const pairs = deal(cards ?? [], round);
  const over = pairs.length > 1 && found.length === pairs.length;
  function match(id: string) {
    if (!picked) return;
    if (picked === id) {
      const next = [...found, id];
      setFound(next);
      if (next.length === pairs.length)
        void send({ op: "game", baseVersion: data.game.version, pairs: next.length, misses });
    } else setMisses(misses + 1);
    setPicked("");
  }
  return (
    <>
      <div className="sh-heading">
        <h1>Ghép cặp</h1>
        <small>
          {data.game.xp} điểm chơi · {data.game.plays} ván
        </small>
      </div>
      <p>Chọn từ rồi chọn nghĩa. Ván chơi không đổi lịch ôn, điểm thi hay báo cáo.</p>
      {failed && <p role="alert">{failed}</p>}
      {cards && pairs.length < 2 && <p>Cần ít nhất hai thẻ đã học hoặc từ của bạn.</p>}
      {pairs.length > 1 && (
        <div className="sh-match">
          <div>
            {pairs.map((c) => (
              <button
                key={c.id}
                className="sh-option"
                aria-pressed={picked === c.id}
                disabled={found.includes(c.id)}
                onClick={() => setPicked(c.id)}
              >
                {c.term}
              </button>
            ))}
          </div>
          <div>
            {shuffle(pairs, "m" + round).map((c) => (
              <button
                key={c.id}
                className="sh-option"
                disabled={found.includes(c.id) || !picked}
                onClick={() => match(c.id)}
              >
                {c.meaning}
              </button>
            ))}
          </div>
        </div>
      )}
      <p role="status">
        {over ? `Xong ván, chọn sai ${misses} lần.` : misses > 0 && `Chọn sai ${misses} lần.`}
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="sh-start">
        {over && !pending && (
          <button
            className="sh-primary"
            disabled={busy}
            onClick={() => {
              setRound(crypto.randomUUID());
              setFound([]);
              setMisses(0);
            }}
          >
            Ván mới
          </button>
        )}
        <button className="sh-search" onClick={back}>
          Đóng trò chơi
        </button>
      </div>
    </>
  );
}
