"use client";

import { useState } from "react";
import { ImagePlus, X } from "lucide-react";

export function WordImage({
  emoji,
  imageUrl,
  alt,
  size = "md",
}: {
  emoji?: string;
  imageUrl?: string;
  alt: string;
  size?: "sm" | "md" | "lg";
}) {
  const [broken, setBroken] = useState(false);
  const dim = size === "sm" ? 32 : size === "lg" ? 72 : 44;
  const fontSize = size === "sm" ? 20 : size === "lg" ? 42 : 26;

  if (imageUrl && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imageUrl}
        alt={alt}
        width={dim}
        height={dim}
        onError={() => setBroken(true)}
        style={{
          width: dim,
          height: dim,
          objectFit: "cover",
          borderRadius: 10,
          border: "1px solid var(--border)",
          flexShrink: 0,
        }}
      />
    );
  }
  if (emoji?.trim()) {
    return (
      <span
        aria-hidden
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: dim,
          height: dim,
          fontSize,
          lineHeight: 1,
          borderRadius: 10,
          background: "var(--accent)",
          flexShrink: 0,
        }}
      >
        {emoji}
      </span>
    );
  }
  return null;
}

export function WordImagePicker({
  emoji,
  imageUrl,
  onChange,
  disabled,
}: {
  emoji: string;
  imageUrl: string;
  onChange: (next: { emoji?: string; imageUrl?: string }) => void;
  disabled?: boolean;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function upload(file: File) {
    setUploading(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/study/image", { method: "POST", body: form });
      const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!res.ok || !data?.url) throw new Error(data?.error || "Không tải lên được ảnh.");
      onChange({ imageUrl: data.url });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tải lên được ảnh.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div className="sh-fields">
        <label>
          Emoji (tùy chọn)
          <input
            className="sh-input"
            maxLength={16}
            placeholder="VD: 💼"
            value={emoji}
            disabled={disabled}
            onChange={(e) => onChange({ emoji: e.target.value })}
          />
        </label>
        <label>
          URL ảnh (https://) hoặc tải từ máy
          <input
            className="sh-input"
            maxLength={500}
            placeholder="https://… hoặc bấm Tải ảnh"
            value={imageUrl}
            disabled={disabled || uploading}
            onChange={(e) => onChange({ imageUrl: e.target.value })}
          />
        </label>
      </div>
      <div className="sh-start" style={{ alignItems: "center" }}>
        <WordImage emoji={emoji} imageUrl={imageUrl} alt="Xem trước" size="md" />
        <label className="sh-search sh-file">
          <ImagePlus size={15} /> {uploading ? "Đang tải ảnh…" : "Tải ảnh từ máy"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            disabled={disabled || uploading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
              e.target.value = "";
            }}
          />
        </label>
        {(imageUrl || emoji) && (
          <button
            type="button"
            className="sh-link"
            disabled={disabled}
            onClick={() => onChange({ emoji: "", imageUrl: "" })}
          >
            <X size={14} /> Xóa ảnh/emoji
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
