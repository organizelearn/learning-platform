import { useState } from "react";
import { ArrowRight, Check, Package } from "lucide-react";
import { PACK_INFOS, type PackId } from "@/lib/study/packs";
import type { PersonalInput } from "@/lib/study/personal-store";
import type { Dashboard } from "@/lib/study/types";
import { useSubmit } from "./use-submit";

export default function PacksView({
  data,
  offline,
  refresh,
  openTrack,
}: {
  data: Dashboard;
  offline: boolean;
  refresh: () => void;
  openTrack: (track: string) => void;
}) {
  const enabled = new Set<PackId>(data.settings.enabledPacks ?? []);
  const [busyId, setBusyId] = useState<PackId | "">("");
  const { busy, error, send } = useSubmit<PersonalInput, unknown>(() => {
    setBusyId("");
    refresh();
  }, "?my");

  async function toggle(id: PackId) {
    setBusyId(id);
    const next = new Set(enabled);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    await send({
      op: "settings",
      baseVersion: data.settingsVersion,
      value: {
        ...data.settings,
        enabledPacks: [...next],
      },
    });
    setBusyId("");
  }

  const vocab = PACK_INFOS.filter((p) => p.kind === "vocab");
  const texts = PACK_INFOS.filter((p) => p.kind === "texts");

  const renderGroup = (title: string, list: typeof PACK_INFOS) => (
    <section className="sh-gap" aria-label={title}>
      <h2>{title}</h2>
      <div className="sh-cards">
        {list.map((pack) => {
          const on = enabled.has(pack.id);
          const count = data.items.filter((i) => i.packId === pack.id).length;
          return (
            <div key={pack.id} className="sh-box" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div className="sh-heading" style={{ marginBottom: 0 }}>
                <strong style={{ fontSize: 16 }}>
                  {pack.emoji} {pack.name}
                </strong>
                {on && (
                  <span className="sh-demo" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <Check size={13} /> Đang bật
                  </span>
                )}
              </div>
              <p style={{ margin: 0 }}>{pack.description}</p>
              <small style={{ color: "var(--muted-foreground)" }}>
                {pack.topics} chủ đề · {pack.items.toLocaleString("vi-VN")} {pack.unit} · {pack.highlights}
              </small>
              <div className="sh-start" style={{ marginTop: "auto", paddingTop: 6 }}>
                <button
                  className={on ? "sh-search" : "sh-primary"}
                  disabled={offline || busy}
                  onClick={() => void toggle(pack.id)}
                >
                  <Package size={15} />{" "}
                  {busyId === pack.id ? "Đang lưu…" : on ? "Tắt gói" : "Bật gói"}
                </button>
                {on && count > 0 && (
                  <button className="sh-link" onClick={() => openTrack(pack.track)}>
                    Mở {count} chủ đề <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );

  return (
    <>
      <div className="sh-heading">
        <h1>Gói dữ liệu có sẵn</h1>
        <small>{enabled.size}/{PACK_INFOS.length} gói đang bật</small>
      </div>
      <p>
        Các bộ từ vựng, thành ngữ, câu song ngữ và đoạn văn đọc hiểu kế thừa từ LearnAndType. Bật gói để học ngay trong Bài học và mở khóa thêm dạng bài trong Luyện theo kỹ năng; tắt gói chỉ ẩn khỏi danh sách, không mất lịch sử đã học.
      </p>
      {offline && <p role="status">Cần nối mạng để bật hoặc tắt gói có sẵn.</p>}
      {error && <p role="alert">{error}</p>}
      {renderGroup("Từ vựng & Luyện thi (1.716 từ)", vocab)}
      {renderGroup("Câu song ngữ & Đoạn văn đọc hiểu (360 mục)", texts)}
    </>
  );
}
