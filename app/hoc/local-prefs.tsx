"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, RotateCcw, Sparkles, Volume2 } from "lucide-react";
import { geminiErrorMessage, testGeminiKey } from "@/lib/study/vocab/gemini";
import { testServerGemini } from "./gemini-client";
import { resetLocalPrefs, setLocalPrefs, useLocalPrefs, useServerGeminiReady } from "./typing-prefs";

export function LocalPrefsPanel() {
  const prefs = useLocalPrefs();
  const serverGemini = useServerGeminiReady();
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [keyDraft, setKeyDraft] = useState(prefs.geminiApiKey);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [keyMsg, setKeyMsg] = useState("");
  const [keyErr, setKeyErr] = useState("");

  // The key can change elsewhere, such as another tab. The field then follows it.
  const [seenKey, setSeenKey] = useState(prefs.geminiApiKey);
  if (seenKey !== prefs.geminiApiKey) {
    setSeenKey(prefs.geminiApiKey);
    setKeyDraft(prefs.geminiApiKey);
  }

  useEffect(() => {
    const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    if (!synth) return;
    const load = () => {
      const list = synth
        .getVoices()
        .filter((v) => /^(en|zh)/i.test(v.lang))
        .sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
      setVoices(list);
    };
    load();
    synth.addEventListener("voiceschanged", load);
    return () => synth.removeEventListener("voiceschanged", load);
  }, []);

  function testSpeech() {
    const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    if (!synth) return;
    const u = new SpeechSynthesisUtterance("Hello! Welcome to Study Hub.");
    const picked = voices.find((v) => v.voiceURI === prefs.voiceURI);
    if (picked) {
      u.voice = picked;
      u.lang = picked.lang;
    } else {
      u.lang = "en-US";
    }
    u.rate = prefs.speechRate;
    synth.cancel();
    synth.speak(u);
  }

  async function verifyKey() {
    setTesting(true);
    setKeyMsg("");
    setKeyErr("");
    try {
      if (keyDraft.trim()) {
        await testGeminiKey(keyDraft);
        setLocalPrefs({ geminiApiKey: keyDraft.trim() });
        setKeyMsg("Gemini API key hợp lệ — đã lưu cục bộ trên máy này.");
      } else if (serverGemini) {
        await testServerGemini();
        setKeyMsg("GEMINI_API_KEY trong file .env hoạt động bình thường.");
      }
    } catch (e) {
      setKeyErr(geminiErrorMessage(e));
    } finally {
      setTesting(false);
    }
  }

  return (
    <>
      <section className="sh-box sh-form sh-gap">
        <div className="sh-heading" style={{ marginBottom: 4 }}>
          <h2>Luyện gõ &amp; Phát âm (trên máy này)</h2>
          <button type="button" className="sh-link" onClick={resetLocalPrefs}>
            <RotateCcw size={14} /> Khôi phục mặc định
          </button>
        </div>
        <p style={{ marginTop: 0 }}>
          Các tùy chọn này chỉ lưu trên trình duyệt/máy hiện tại, không ảnh hưởng dữ liệu đồng bộ.
        </p>

        <label className="sh-check">
          <input
            type="checkbox"
            checked={prefs.autoAdvance}
            onChange={(e) => setLocalPrefs({ autoAdvance: e.target.checked })}
          />{" "}
          Tự nộp &amp; chuyển sang từ tiếp theo khi gõ đúng (tiếng Anh)
        </label>
        <label className="sh-check">
          <input
            type="checkbox"
            checked={prefs.hideLength}
            onChange={(e) => setLocalPrefs({ hideLength: e.target.checked })}
          />{" "}
          Ẩn số ô chữ cái khi nhớ / nghe / điền câu (khó hơn)
        </label>
        <label className="sh-check">
          <input
            type="checkbox"
            checked={prefs.soundEffects}
            onChange={(e) => setLocalPrefs({ soundEffects: e.target.checked })}
          />{" "}
          Âm thanh phản hồi đúng / sai / hoàn thành phiên
        </label>
        <label className="sh-check">
          <input
            type="checkbox"
            checked={prefs.showWordImage}
            onChange={(e) => setLocalPrefs({ showWordImage: e.target.checked })}
          />{" "}
          Hiển thị ảnh &amp; emoji của từ khi luyện gõ (tắt để gõ chỉ chữ)
        </label>
        <label className="sh-check">
          <input
            type="checkbox"
            checked={prefs.autoSpeak}
            onChange={(e) => setLocalPrefs({ autoSpeak: e.target.checked })}
          />{" "}
          Tự động phát âm khi chép từ và khi hiện đáp án
        </label>

        <div className="sh-fields">
          <label>
            Giọng đọc ưu tiên
            <select
              className="sh-input"
              value={prefs.voiceURI}
              onChange={(e) => setLocalPrefs({ voiceURI: e.target.value })}
            >
              <option value="">Tự động theo ngôn ngữ</option>
              {voices.map((v, i) => (
                <option key={i} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </label>
          <label>
            Tốc độ đọc: {prefs.speechRate.toFixed(2)}×
            <input
              type="range"
              min={0.5}
              max={1.4}
              step={0.05}
              value={prefs.speechRate}
              onChange={(e) => setLocalPrefs({ speechRate: Number(e.target.value) })}
              style={{ width: "100%", marginTop: 8 }}
            />
          </label>
        </div>
        <div>
          <button type="button" className="sh-search" onClick={testSpeech}>
            <Volume2 size={15} /> Nghe thử
          </button>
        </div>
      </section>

      <section className="sh-box sh-form sh-gap">
        <h2 style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Sparkles size={19} /> Gemini AI (phân loại &amp; giải thích từ)
        </h2>
        {serverGemini && !prefs.geminiApiKey.trim() && (
          <p role="status" style={{ marginTop: 0 }}>
            Đang sử dụng <code>GEMINI_API_KEY</code> cấu hình trong file <code>.env</code> trên máy chủ (key không gửi ra trình duyệt). Bạn vẫn có thể nhập key riêng bên dưới để ghi đè trên máy này.
          </p>
        )}
        <p style={{ marginTop: 0 }}>
          Key nhập ở đây chỉ lưu trong <code>localStorage</code> trên máy này, <strong>không</strong> gửi lên máy chủ Study Hub và{" "}
          <strong>không</strong> có trong bản sao lưu JSON. Dùng cho nút Phân loại AI khi nhập từ và Giải thích sâu trong Từ của tôi.
        </p>
        <label>
          Gemini API key
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input
              className="sh-input"
              style={{ flex: 1, minWidth: 220, fontFamily: "var(--font-mono)" }}
              type={showKey ? "text" : "password"}
              placeholder="Dán API key từ Google AI Studio…"
              autoComplete="off"
              spellCheck={false}
              value={keyDraft}
              onChange={(e) => {
                setKeyDraft(e.target.value);
                setKeyMsg("");
                setKeyErr("");
              }}
            />
            <button type="button" className="sh-search" onClick={() => setShowKey((v) => !v)}>
              {showKey ? <EyeOff size={15} /> : <Eye size={15} />} {showKey ? "Ẩn" : "Hiện"}
            </button>
            <button
              type="button"
              className="sh-primary"
              disabled={keyDraft.trim() === prefs.geminiApiKey}
              onClick={() => {
                setLocalPrefs({ geminiApiKey: keyDraft.trim() });
                setKeyMsg(keyDraft.trim() ? "Đã lưu API key trên máy này." : "Đã xóa API key.");
                setKeyErr("");
              }}
            >
              Lưu key
            </button>
            <button
              type="button"
              className="sh-search"
              disabled={(!keyDraft.trim() && !serverGemini) || testing}
              onClick={() => void verifyKey()}
            >
              {testing ? "Đang kiểm tra…" : !keyDraft.trim() && serverGemini ? "Kiểm tra key .env" : "Kiểm tra key"}
            </button>
          </div>
        </label>
        <label className="sh-check">
          <input
            type="checkbox"
            checked={prefs.aiClassify}
            onChange={(e) => setLocalPrefs({ aiClassify: e.target.checked })}
          />{" "}
          Gợi ý phân loại bằng Gemini AI khi nhập danh sách từ
        </label>
        {keyMsg && <p role="status">{keyMsg}</p>}
        {keyErr && <p role="alert">{keyErr}</p>}
      </section>
    </>
  );
}
