"use client";

import type { AudioMode, BilingualText, FlagDetail, Gender, Locale } from "@/types/api";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "/api/v1";

/**
 * Kid-friendly Kindergarten Teacher Neural Audio & Web Audio SFX Manager for Android TV.
 * - Uses Backend Rust `/api/v1/tts` (Edge Neural TTS + MP3 disk cache):
 *     * Girl / default -> Bu Guru TK (id-ID-GadisNeural / en-US-JennyNeural, warm 20-30yo)
 *     * Boy            -> Pak Guru TK (id-ID-ArdiNeural / en-US-AndrewNeural, warm 20-30yo)
 * - In-memory Blob URL cache for instant 0ms replay
 * - Instant cancellation via AbortController + audio.pause() on rapid D-Pad navigation
 * - Graceful automatic fallback to browser SpeechSynthesis if offline / uncached
 */
class TvAudioManager {
  private ctx: AudioContext | null = null;
  private sequenceToken = 0;
  private muted = false;
  private voiceGender: "boy" | "girl" = "girl";
  private speed: "slow" | "normal" = "slow";
  private currentAudio: HTMLAudioElement | null = null;
  private currentAbort: AbortController | null = null;
  private blobCache = new Map<string, string>();
  private inFlight = new Map<string, Promise<string>>();
  private prefetchQueue: Array<{ key: string; text: string; lang: "id-ID" | "en-US" }> = [];
  private queuedKeys = new Set<string>();
  private activePrefetches = 0;
  private static readonly MAX_CONCURRENT_PREFETCH = 2;
  private voices: SpeechSynthesisVoice[] = [];

  constructor() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const loadVoices = () => {
        const v = window.speechSynthesis.getVoices();
        if (v.length > 0) this.voices = v;
      };
      loadVoices();
      window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    }
  }

  public setVoiceProfile(gender: Gender, ageYears?: number) {
    this.voiceGender = gender === "boy" ? "boy" : "girl";
    if (typeof ageYears === "number") {
      this.speed = ageYears <= 4 ? "slow" : "normal";
    }
  }

  private getFallbackVoice(lang: "id-ID" | "en-US"): SpeechSynthesisVoice | null {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
    if (this.voices.length === 0) {
      this.voices = window.speechSynthesis.getVoices();
    }
    const prefix = lang.slice(0, 2).toLowerCase();
    const matching = this.voices.filter((v) =>
      v.lang.toLowerCase().startsWith(prefix)
    );
    return matching[0] || null;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (m) this.stopSpeech();
  }

  public isMuted() {
    return this.muted;
  }

  public playSfx(kind: "tick" | "pop" | "ding" | "boing" | "fanfare") {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const tone = (
      freq: number,
      start: number,
      dur: number,
      type: OscillatorType = "sine",
      vol = 0.14
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(vol, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };

    switch (kind) {
      case "tick":
        tone(620, now, 0.045, "triangle", 0.08);
        break;
      case "pop":
        tone(440, now, 0.07, "sine", 0.14);
        tone(660, now + 0.04, 0.08, "sine", 0.12);
        break;
      case "ding":
        // Bright rising xylophone sparkle chime (C5 -> E5 -> G5 -> C6)
        tone(523.25, now, 0.11, "triangle", 0.22);
        tone(659.25, now + 0.08, 0.11, "triangle", 0.22);
        tone(783.99, now + 0.16, 0.13, "triangle", 0.23);
        tone(1046.5, now + 0.24, 0.28, "sine", 0.24);
        break;
      case "boing":
        tone(280, now, 0.12, "sine", 0.13);
        tone(210, now + 0.09, 0.18, "sine", 0.11);
        break;
      case "fanfare":
        // Joyful victory arpeggio + warm celebratory major chord
        tone(523.25, now, 0.12, "triangle", 0.2);
        tone(659.25, now + 0.1, 0.12, "triangle", 0.2);
        tone(783.99, now + 0.2, 0.14, "triangle", 0.22);
        tone(1046.5, now + 0.32, 0.45, "triangle", 0.24);
        tone(659.25, now + 0.34, 0.42, "sine", 0.14);
        tone(783.99, now + 0.34, 0.42, "sine", 0.14);
        break;
    }
  }

  public stopSpeech() {
    this.sequenceToken++;
    if (this.currentAbort) {
      this.currentAbort.abort();
      this.currentAbort = null;
    }
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.currentTime = 0;
      this.currentAudio = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  private speakFallbackBrowser(
    text: string,
    lang: "id-ID" | "en-US",
    token: number
  ): Promise<void> {
    return new Promise((resolve) => {
      if (this.muted || token !== this.sequenceToken) return resolve();
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return resolve();
      }
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      const v = this.getFallbackVoice(lang);
      if (v) utter.voice = v;
      utter.rate = 0.88;
      utter.pitch = 1.06;
      utter.onend = () => resolve();
      utter.onerror = () => resolve();
      window.speechSynthesis.speak(utter);
    });
  }

  private fetchAudioBlob(
    text: string,
    lang: "id-ID" | "en-US",
    signal?: AbortSignal
  ): Promise<string> {
    const shortLang = lang === "en-US" ? "en" : "id";
    const cacheKey = `${shortLang}|${this.voiceGender}|${this.speed}|${text}`;

    const cached = this.blobCache.get(cacheKey);
    if (cached) return Promise.resolve(cached);

    const existing = this.inFlight.get(cacheKey);
    if (existing) return existing;

    const params = new URLSearchParams({
      text,
      lang: shortLang,
      gender: this.voiceGender,
      speed: this.speed,
    });

    const promise = fetch(`${API_BASE}/tts?${params.toString()}`, { signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        if (this.blobCache.size > 100) {
          const oldestKey = this.blobCache.keys().next().value;
          if (oldestKey) {
            const oldUrl = this.blobCache.get(oldestKey);
            if (oldUrl) URL.revokeObjectURL(oldUrl);
            this.blobCache.delete(oldestKey);
          }
        }
        this.blobCache.set(cacheKey, url);
        return url;
      })
      .finally(() => {
        this.inFlight.delete(cacheKey);
      });

    this.inFlight.set(cacheKey, promise);
    return promise;
  }

  /**
   * Silently preloads Neural MP3 into Rust disk cache + browser RAM so playback is 0ms instant.
   * Uses a max-2 concurrent background queue so active user clicks & API calls always win priority.
   */
  public prefetchText(text: string, lang: "id-ID" | "en-US") {
    const clean = text.trim();
    if (typeof window === "undefined" || !clean) return;
    const shortLang = lang === "en-US" ? "en" : "id";
    const key = `${shortLang}|${this.voiceGender}|${this.speed}|${clean}`;

    if (
      this.blobCache.has(key) ||
      this.inFlight.has(key) ||
      this.queuedKeys.has(key)
    ) {
      return;
    }

    // Cap backlog to avoid stale prefetches piling up across rapid screen switches
    if (this.prefetchQueue.length >= 24) {
      const dropped = this.prefetchQueue.shift();
      if (dropped) this.queuedKeys.delete(dropped.key);
    }

    this.queuedKeys.add(key);
    this.prefetchQueue.push({ key, text: clean, lang });
    this.pumpPrefetchQueue();
  }

  private pumpPrefetchQueue() {
    while (
      this.activePrefetches < TvAudioManager.MAX_CONCURRENT_PREFETCH &&
      this.prefetchQueue.length > 0
    ) {
      const item = this.prefetchQueue.shift();
      if (!item) break;
      this.queuedKeys.delete(item.key);
      if (this.blobCache.has(item.key) || this.inFlight.has(item.key)) {
        continue;
      }
      this.activePrefetches++;
      this.fetchAudioBlob(item.text, item.lang)
        .catch(() => {})
        .finally(() => {
          this.activePrefetches = Math.max(0, this.activePrefetches - 1);
          this.pumpPrefetchQueue();
        });
    }
  }

  public prefetchBilingual(
    text: BilingualText,
    audioMode: AudioMode,
    uiLocale: Locale
  ) {
    if (audioMode === "id") {
      this.prefetchText(text.id, "id-ID");
    } else if (audioMode === "en") {
      this.prefetchText(text.en, "en-US");
    } else {
      if (uiLocale === "id") {
        this.prefetchText(text.id, "id-ID");
        if (text.id.trim().toLowerCase() !== text.en.trim().toLowerCase()) {
          this.prefetchText(text.en, "en-US");
        }
      } else {
        this.prefetchText(text.en, "en-US");
        if (text.id.trim().toLowerCase() !== text.en.trim().toLowerCase()) {
          this.prefetchText(text.id, "id-ID");
        }
      }
    }
  }

  public prefetchFlagStory(
    flag: Pick<FlagDetail, "name" | "capital" | "mnemonic">,
    audioMode: AudioMode
  ) {
    const idStory = `Ini adalah bendera ${flag.name.id}. Ibu kotanya adalah ${flag.capital.id}. ${flag.mnemonic.id}`;
    const enStory = `This is the flag of ${flag.name.en}. Its capital is ${flag.capital.en}. ${flag.mnemonic.en}`;
    if (audioMode === "id" || audioMode === "bilingual") {
      this.prefetchText(idStory, "id-ID");
    }
    if (audioMode === "en" || audioMode === "bilingual") {
      this.prefetchText(enStory, "en-US");
    }
  }

  private async speakSingle(
    text: string,
    lang: "id-ID" | "en-US",
    token: number
  ): Promise<void> {
    if (this.muted || token !== this.sequenceToken) return;
    if (typeof window === "undefined") return;

    try {
      const controller = new AbortController();
      this.currentAbort = controller;
      const blobUrl = await this.fetchAudioBlob(text, lang, controller.signal);

      if (this.muted || token !== this.sequenceToken) return;

      await new Promise<void>((resolve) => {
        const audio = new Audio(blobUrl);
        this.currentAudio = audio;
        audio.onended = () => {
          if (this.currentAudio === audio) this.currentAudio = null;
          resolve();
        };
        audio.onerror = () => {
          if (this.currentAudio === audio) this.currentAudio = null;
          resolve();
        };
        audio.play().catch(() => resolve());
      });
    } catch (err) {
      if ((err as Error)?.name === "AbortError" || token !== this.sequenceToken) {
        return;
      }
      // Seamless fallback to OS speechSynthesis if Neural TTS is temporarily unreachable
      await this.speakFallbackBrowser(text, lang, token);
    }
  }

  public async speakBilingual(
    text: BilingualText,
    audioMode: AudioMode,
    uiLocale: Locale
  ) {
    this.stopSpeech();
    if (this.muted) return;
    const token = this.sequenceToken;

    if (audioMode === "id") {
      await this.speakSingle(text.id, "id-ID", token);
    } else if (audioMode === "en") {
      await this.speakSingle(text.en, "en-US", token);
    } else {
      const first: [string, "id-ID" | "en-US"] =
        uiLocale === "id" ? [text.id, "id-ID"] : [text.en, "en-US"];
      const second: [string, "id-ID" | "en-US"] =
        uiLocale === "id" ? [text.en, "en-US"] : [text.id, "id-ID"];

      await this.speakSingle(first[0], first[1], token);
      if (token !== this.sequenceToken) return;
      if (first[0].trim().toLowerCase() !== second[0].trim().toLowerCase()) {
        await new Promise((r) => setTimeout(r, 380));
        if (token !== this.sequenceToken) return;
        await this.speakSingle(second[0], second[1], token);
      }
    }
  }

  /**
   * Full flag story narration:
   * 1. Country name -> 2. Capital city -> 3. Flag visual characteristics (mnemonic)
   */
  public async speakFlagStory(
    flag: Pick<FlagDetail, "name" | "capital" | "mnemonic">,
    audioMode: AudioMode,
    uiLocale: Locale
  ) {
    this.stopSpeech();
    if (this.muted) return;
    const token = this.sequenceToken;

    const idStory = `Ini adalah bendera ${flag.name.id}. Ibu kotanya adalah ${flag.capital.id}. ${flag.mnemonic.id}`;
    const enStory = `This is the flag of ${flag.name.en}. Its capital is ${flag.capital.en}. ${flag.mnemonic.en}`;

    if (audioMode === "id") {
      await this.speakSingle(idStory, "id-ID", token);
    } else if (audioMode === "en") {
      await this.speakSingle(enStory, "en-US", token);
    } else {
      const first: [string, "id-ID" | "en-US"] =
        uiLocale === "id" ? [idStory, "id-ID"] : [enStory, "en-US"];
      const second: [string, "id-ID" | "en-US"] =
        uiLocale === "id" ? [enStory, "en-US"] : [idStory, "id-ID"];

      await this.speakSingle(first[0], first[1], token);
      if (token !== this.sequenceToken) return;
      await new Promise((r) => setTimeout(r, 450));
      if (token !== this.sequenceToken) return;
      await this.speakSingle(second[0], second[1], token);
    }
  }

  public async speakQuizPrompt(
    targetName: BilingualText,
    audioMode: AudioMode,
    uiLocale: Locale
  ) {
    this.stopSpeech();
    if (this.muted) return;
    const token = this.sequenceToken;

    const idQ = `Yang mana bendera ${targetName.id}?`;
    const enQ = `Which flag is ${targetName.en}?`;

    if (audioMode === "id") {
      await this.speakSingle(idQ, "id-ID", token);
    } else if (audioMode === "en") {
      await this.speakSingle(enQ, "en-US", token);
    } else {
      const first: [string, "id-ID" | "en-US"] =
        uiLocale === "id" ? [idQ, "id-ID"] : [enQ, "en-US"];
      const second: [string, "id-ID" | "en-US"] =
        uiLocale === "id" ? [enQ, "en-US"] : [idQ, "id-ID"];

      await this.speakSingle(first[0], first[1], token);
      if (token !== this.sequenceToken) return;
      await new Promise((r) => setTimeout(r, 360));
      if (token !== this.sequenceToken) return;
      await this.speakSingle(second[0], second[1], token);
    }
  }

  private static readonly QUIZ_PRAISES: BilingualText[] = [
    { id: "Yeay, benar! Hebat sekali!", en: "Yay, correct! Awesome job!" },
    { id: "Pintar banget!", en: "You're so smart!" },
    { id: "Hore, betul! Keren!", en: "Hooray! Great job!" },
  ];

  private static readonly MATCH_PRAISES: BilingualText[] = [
    { id: "Yeay, cocok!", en: "Yay, it's a match!" },
    { id: "Hebat, pasangannya sama!", en: "Awesome match!" },
    { id: "Pintar, cocok sekali!", en: "Great job, they match!" },
  ];

  /**
   * Pre-warms short universal cheers + victory message so right-answer audio plays with 0ms delay.
   */
  public prefetchGamePraises(
    audioMode: AudioMode,
    uiLocale: Locale,
    childName?: string
  ) {
    for (const p of TvAudioManager.QUIZ_PRAISES) {
      this.prefetchBilingual(p, audioMode, uiLocale);
    }
    for (const p of TvAudioManager.MATCH_PRAISES) {
      this.prefetchBilingual(p, audioMode, uiLocale);
    }
    const cleanName = childName?.trim();
    const victory: BilingualText = cleanName
      ? {
          id: `Hore! Hebat sekali, ${cleanName}!`,
          en: `Hooray! Awesome job, ${cleanName}!`,
        }
      : {
          id: "Hore! Hebat sekali!",
          en: "Hooray! Awesome job!",
        };
    this.prefetchBilingual(victory, audioMode, uiLocale);
  }

  public async speakCorrectPraise(audioMode: AudioMode, uiLocale: Locale) {
    const idx = Math.floor(Math.random() * TvAudioManager.QUIZ_PRAISES.length);
    const chosen = TvAudioManager.QUIZ_PRAISES[idx];
    await this.speakBilingual(chosen, audioMode, uiLocale);
  }

  public async speakMatchPraise(audioMode: AudioMode, uiLocale: Locale) {
    const idx = Math.floor(Math.random() * TvAudioManager.MATCH_PRAISES.length);
    const chosen = TvAudioManager.MATCH_PRAISES[idx];
    await this.speakBilingual(chosen, audioMode, uiLocale);
  }

  public async speakVictoryCheer(
    childName: string | undefined,
    audioMode: AudioMode,
    uiLocale: Locale
  ) {
    const cleanName = childName?.trim();
    const victory: BilingualText = cleanName
      ? {
          id: `Hore! Hebat sekali, ${cleanName}!`,
          en: `Hooray! Awesome job, ${cleanName}!`,
        }
      : {
          id: "Hore! Hebat sekali!",
          en: "Hooray! Awesome job!",
        };
    await this.speakBilingual(victory, audioMode, uiLocale);
  }

  public async speakPraiseAndName(
    _targetName: BilingualText,
    audioMode: AudioMode,
    uiLocale: Locale
  ) {
    await this.speakCorrectPraise(audioMode, uiLocale);
  }
}

export const audioManager = new TvAudioManager();
