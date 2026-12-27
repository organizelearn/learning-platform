"use client";

/** Hiệu ứng âm thanh nhẹ bằng Web Audio API (không cần file mp3, tự bỏ qua nếu trình duyệt chặn). */
let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx ??= new Ctor();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, duration: number, startOffset = 0, type: OscillatorType = "sine", gain = 0.08) {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime + startOffset;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  g.gain.setValueAtTime(gain, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(g);
  g.connect(c.destination);
  osc.start(now);
  osc.stop(now + duration);
}

export const sfx = {
  correct() {
    tone(587.33, 0.09, 0, "sine", 0.07);
    tone(880, 0.14, 0.06, "sine", 0.08);
  },
  wrong() {
    tone(220, 0.14, 0, "triangle", 0.09);
    tone(175, 0.18, 0.09, "triangle", 0.07);
  },
  done() {
    tone(523.25, 0.12, 0, "sine", 0.07);
    tone(659.25, 0.12, 0.09, "sine", 0.07);
    tone(783.99, 0.22, 0.18, "sine", 0.08);
  },
};
