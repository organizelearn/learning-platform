"use client";

import { useState } from "react";
import { ImagePlus, X } from "lucide-react";

async function prepareImage(file: File) {
  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type))
    throw Error("Chọn ảnh JPG, PNG, WebP hoặc GIF.");
  if (file.size > 5 * 1024 * 1024) throw Error("Chọn ảnh tối đa 5 MB.");
  // Leave room for the multipart boundary on Vercel.
  if (file.size <= 4_000_000) return file;
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 800 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw Error("Không thể thu nhỏ ảnh.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const data = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.85));
    if (!data || data.size > 4_000_000) throw Error("Không thể thu nhỏ ảnh.");
    return new File([data], "word.webp", { type: data.type });
  } finally {
    image.close();
  }
}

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
  const [broken, setBroken] = useState<string>();
  const dim = size === "sm" ? 32 : size === "lg" ? 72 : 44;
  const fontSize = size === "sm" ? 20 : size === "lg" ? 42 : 26;

  if (imageUrl && imageUrl !== broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imageUrl}
        alt={alt}
        width={dim}
        height={dim}
        onError={() => setBroken(imageUrl)}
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
      form.append("file", await prepareImage(file));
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
