import { Volume2 } from "lucide-react";
import type { Lang, Question, QuestionKind } from "@/lib/study/types";
import { langNames, useVoice } from "./practice";

export const questionNames: Record<QuestionKind, string> = {
  reading: "Đọc hiểu", fill: "Điền khuyết", grammar: "Ngữ pháp", error: "Tìm lỗi", listening: "Nghe hiểu",
};
/** One question of any kind. The text of a listening question appears only after the answer. */
export function QuestionView({ question, lang, value, change, locked, answered, submit }: {
  question: Question;
  lang: Lang;
  value: string;
  change: (value: string) => void;
  locked: boolean;
  answered: boolean;
  submit: React.HTMLAttributes<HTMLInputElement>;
}) {
  const speak = useVoice(lang);
  const silent = !!question.listen && !speak && !answered;
  return (
    <>
      <h2>{question.prompt}</h2>
      {question.skill === "error" && <p>Chọn phần sai trong câu.</p>}
      {question.listen && (
        <>
          {speak ? (
            <button className="sh-search" onClick={() => speak(question.listen!)}><Volume2 size={16} /> Nghe</button>
          ) : (
            <p role="status">Máy này chưa có giọng đọc {langNames[lang].replace("T", "t")} nên chưa nghe được câu này. Cài giọng đọc trong phần ngôn ngữ của hệ điều hành, hoặc luyện dạng khác.</p>
          )}
          {answered && <p className="sh-line" lang={lang}>{question.listen}</p>}
        </>
      )}
      {question.type === "fill" && (
        <input className="sh-input" aria-label="Từ còn thiếu" autoComplete="off" spellCheck={false}
          placeholder="Gõ từ còn thiếu" value={value} disabled={locked}
          onChange={(e) => change(e.target.value)} {...submit} />
      )}
      {question.choices.map((choice, i) => (
        <button key={choice} className="sh-option" aria-pressed={value === choice} disabled={locked || silent} onClick={() => change(choice)}>
          <b>{String.fromCharCode(65 + i)}</b>
          {choice}
        </button>
      ))}
    </>
  );
}
