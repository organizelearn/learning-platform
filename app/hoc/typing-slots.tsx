"use client";

import { normalizeTyping } from "@/lib/study/types";

function charEq(a: string, b: string, exact: boolean): boolean {
  return normalizeTyping(a, exact) === normalizeTyping(b, exact);
}

/**
 * Hiển thị từng ô chữ cái cho từ tiếng Anh:
 * - `live`: hiện đáp án mờ, tô xanh ký tự đúng, đỏ ký tự sai (pha Chép / Gõ sửa).
 * - `blind`: chỉ hiện chữ đã gõ trong ô trống (pha Nhớ / Nghe / Điền câu); ẩn số ô nếu bật `hideLength`.
 */
export function TypingSlots({
  target,
  typed,
  variant,
  hideLength = false,
  exact = false,
}: {
  target: string;
  typed: string;
  variant: "live" | "blind";
  hideLength?: boolean;
  exact?: boolean;
}) {
  if (variant === "blind" && hideLength) {
    return (
      <div
        aria-hidden
        style={{
          display: "flex",
          minHeight: 46,
          alignItems: "center",
          justifyContent: "center",
          padding: "8px 14px",
          borderRadius: 10,
          border: "1px dashed var(--border)",
          fontFamily: "var(--font-mono)",
          fontSize: 22,
          letterSpacing: "0.06em",
          marginBottom: 10,
        }}
      >
        {typed || <span style={{ opacity: 0.35 }}>…</span>}
      </div>
    );
  }

  const expected = [...target];
  const input = [...typed];
  const extra = input.length > expected.length ? input.slice(expected.length) : [];

  return (
    <div
      aria-hidden
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: 6,
        justifyContent: "center",
        marginBottom: 12,
        fontFamily: "var(--font-mono)",
      }}
    >
      {expected.map((ch, i) => {
        const has = i < input.length;
        const cur = i === input.length;
        const ok = has && charEq(ch, input[i], exact);
        if (ch === " ") {
          return (
            <span
              key={i}
              style={{
                width: 14,
                height: 42,
                display: "inline-flex",
                alignItems: "flex-end",
                justifyContent: "center",
                borderBottom: cur ? "2px solid var(--primary)" : "2px solid transparent",
              }}
            >
              {has && !ok ? <span style={{ color: "var(--destructive)", fontSize: 18 }}>{input[i]}</span> : ""}
            </span>
          );
        }
        const border =
          variant === "live" && has
            ? ok
              ? "var(--success)"
              : "var(--destructive)"
            : cur
              ? "var(--primary)"
              : "var(--border)";
        const color =
          variant === "live" && has
            ? ok
              ? "var(--success)"
              : "var(--destructive)"
            : has
              ? "var(--foreground)"
              : "var(--muted-foreground)";
        return (
          <span
            key={i}
            style={{
              minWidth: 32,
              height: 42,
              padding: "0 4px",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 8,
              border: `1.5px solid ${border}`,
              background: variant === "live" && has && !ok ? "color-mix(in srgb, var(--destructive) 10%, var(--card))" : "var(--card)",
              fontSize: 20,
              fontWeight: 600,
              color,
              opacity: !has && variant === "live" ? 0.45 : 1,
            }}
          >
            {has ? input[i] : variant === "live" ? ch : ""}
          </span>
        );
      })}
      {extra.map((ch, idx) => (
        <span
          key={`extra-${idx}`}
          style={{
            minWidth: 32,
            height: 42,
            padding: "0 4px",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 8,
            border: "1.5px solid var(--destructive)",
            background: "color-mix(in srgb, var(--destructive) 10%, var(--card))",
            fontSize: 20,
            fontWeight: 600,
            color: "var(--destructive)",
          }}
        >
          {ch}
        </span>
      ))}
    </div>
  );
}
