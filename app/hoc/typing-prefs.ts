"use client";

import { useSyncExternalStore } from "react";

/**
 * Tùy chọn lưu cục bộ trên từng máy (không đồng bộ server, không vào file backup JSON):
 * - UX luyện gõ (autoAdvance, hideLength, soundEffects, showWordImage)
 * - Phát âm TTS (autoSpeak, voiceURI, speechRate)
 * - Gemini AI key cá nhân (geminiApiKey, aiClassify)
 */
export interface LocalPrefs {
  autoAdvance: boolean;
  hideLength: boolean;
  soundEffects: boolean;
  autoSpeak: boolean;
  voiceURI: string;
  speechRate: number;
  showWordImage: boolean;
  geminiApiKey: string;
  aiClassify: boolean;
}

export const DEFAULT_LOCAL_PREFS: LocalPrefs = {
  autoAdvance: false,
  hideLength: false,
  soundEffects: true,
  autoSpeak: true,
  voiceURI: "",
  speechRate: 0.95,
  showWordImage: true,
  geminiApiKey: "",
  aiClassify: true,
};

const STORAGE_KEY = "studyhub:local-prefs:v1";
const listeners = new Set<() => void>();
let cached: LocalPrefs = DEFAULT_LOCAL_PREFS;
let loaded = false;

function readStorage(): LocalPrefs {
  if (typeof window === "undefined") return DEFAULT_LOCAL_PREFS;
  if (loaded) return cached;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return cached;
    const parsed = JSON.parse(raw) as Partial<LocalPrefs>;
    cached = {
      ...DEFAULT_LOCAL_PREFS,
      ...(typeof parsed.autoAdvance === "boolean" ? { autoAdvance: parsed.autoAdvance } : {}),
      ...(typeof parsed.hideLength === "boolean" ? { hideLength: parsed.hideLength } : {}),
      ...(typeof parsed.soundEffects === "boolean" ? { soundEffects: parsed.soundEffects } : {}),
      ...(typeof parsed.autoSpeak === "boolean" ? { autoSpeak: parsed.autoSpeak } : {}),
      ...(typeof parsed.voiceURI === "string" ? { voiceURI: parsed.voiceURI } : {}),
      ...(typeof parsed.speechRate === "number" && parsed.speechRate >= 0.5 && parsed.speechRate <= 1.5
        ? { speechRate: parsed.speechRate }
        : {}),
      ...(typeof parsed.showWordImage === "boolean" ? { showWordImage: parsed.showWordImage } : {}),
      ...(typeof parsed.geminiApiKey === "string" ? { geminiApiKey: parsed.geminiApiKey } : {}),
      ...(typeof parsed.aiClassify === "boolean" ? { aiClassify: parsed.aiClassify } : {}),
    };
  } catch {
    // Ignore restricted storage
  }
  return cached;
}

export function getLocalPrefs(): LocalPrefs {
  return readStorage();
}

export function setLocalPrefs(patch: Partial<LocalPrefs>): void {
  cached = { ...readStorage(), ...patch };
  loaded = true;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cached));
  } catch {
    // Ignore storage quota / private mode errors
  }
  for (const fn of listeners) fn();
}

export function resetLocalPrefs(): void {
  const key = readStorage().geminiApiKey;
  setLocalPrefs({ ...DEFAULT_LOCAL_PREFS, geminiApiKey: key });
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useLocalPrefs(): LocalPrefs {
  return useSyncExternalStore(subscribe, readStorage, () => DEFAULT_LOCAL_PREFS);
}

let serverGeminiReady = false;
const serverGeminiListeners = new Set<() => void>();

export function setServerGeminiReady(ready: boolean): void {
  if (serverGeminiReady === ready) return;
  serverGeminiReady = ready;
  for (const fn of serverGeminiListeners) fn();
}

function subscribeServerGemini(cb: () => void) {
  serverGeminiListeners.add(cb);
  return () => {
    serverGeminiListeners.delete(cb);
  };
}

export function useServerGeminiReady(): boolean {
  return useSyncExternalStore(
    subscribeServerGemini,
    () => serverGeminiReady,
    () => false,
  );
}
