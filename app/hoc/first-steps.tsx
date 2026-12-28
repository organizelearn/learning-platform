import { useState } from "react";
import { ChevronRight, Circle, CircleCheck } from "lucide-react";
import { firstSteps, type FirstStep } from "@/lib/study/first-steps";
import type { Dashboard } from "@/lib/study/types";

const KEY = "studyhub:first-steps";
const about: Record<FirstStep["id"], [name: string, why: string]> = {
  path: ["Chọn thứ muốn học", "Đặt một lộ trình, hoặc bật một gói có sẵn"],
  lesson: ["Học xong bài đầu tiên", "Đọc bài rồi bấm Xác nhận đã học"],
  word: ["Lưu một từ của riêng bạn", "Từ này sẽ quay lại trong phiên ôn"],
  goal: ["Đặt mục tiêu cho mỗi ngày", "Bắt đầu với số nhỏ mà ngày bận vẫn làm được"],
};

export default function FirstSteps({ data, go }: { data: Dashboard; go: Record<FirstStep["id"], () => void> }) {
  const [hidden, setHidden] = useState(() => {
    try {
      return !!window.localStorage.getItem(KEY);
    } catch {
      // Storage is not allowed here.
      return false;
    }
  });
  const steps = firstSteps(data);
  if (hidden || !steps.length) return null;
  return (
    <section className="sh-box sh-gap sh-first" aria-label="Các bước bắt đầu">
      <div className="sh-section">
        <h2>Các bước bắt đầu <small>{steps.filter((s) => s.done).length}/{steps.length}</small></h2>
        <button onClick={() => {
          setHidden(true);
          try {
            window.localStorage.setItem(KEY, "hidden");
          } catch {
            // Ignore restricted storage
          }
        }}>Ẩn</button>
      </div>
      <ol>
        {steps.map(({ id, done }) => {
          const [name, why] = about[id];
          return (
            <li key={id} data-done={done || undefined}>
              {done ? (
                <div><CircleCheck size={20} aria-hidden /><span><strong>{name}</strong><small>Đã xong</small></span></div>
              ) : (
                <button onClick={go[id]}><Circle size={20} aria-hidden /><span><strong>{name}</strong><small>{why}</small></span><ChevronRight size={17} aria-hidden /></button>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
