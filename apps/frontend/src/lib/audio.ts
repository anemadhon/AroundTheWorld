"use client";

import type { AudioMode, BilingualText, FlagDetail, Gender, Locale } from "@/types/api";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "/api/v1";
const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
const MIN_VALID_AUDIO_BYTES = 256;
const FETCH_NETWORK_TIMEOUT_MS = 16_000;
const INTERACTIVE_WAIT_TIMEOUT_MS = 13_500;

/**
 * Kid-friendly Kindergarten Teacher Neural Audio & Web Audio SFX Manager for Android TV,
 * Tablet, and Mobile browsers.
 * - Uses Backend Rust `/api/v1/tts` (Edge Neural TTS + MP3 disk cache):
 *     * Girl / default -> Bu Guru TK (id-ID-GadisNeural / en-US-JennyNeural, warm 20-30yo)
 *     * Boy            -> Pak Guru TK (id-ID-ArdiNeural / en-US-AndrewNeural, warm 20-30yo)
 * - Persistent unlocked HTMLAudioElement so async TTS fetches never hit autoplay NotAllowedError
 * - Shared in-flight network fetches decoupled from per-playback cancellation (no double-tap AbortError)
 * - Automatic timeout + guaranteed fallback to hardened browser SpeechSynthesis if offline/blocked
 */
class TvAudioManager {
  private ctx: AudioContext | null = null;
  private sequenceToken = 0;
  private muted = false;
  private muteListeners = new Set<(muted: boolean) => void>();
  private voiceGender: "boy" | "girl" = "girl";
  private speed: "slow" | "normal" = "slow";

  private player: HTMLAudioElement | null = null;
  private audioUnlocked = false;
  private cancelActiveWait: (() => void) | null = null;
  private activeSpeechCleanup: (() => void) | null = null;
  private currentUtterance: SpeechSynthesisUtterance | null = null;

  private blobCache = new Map<string, string>();
  private inFlight = new Map<string, Promise<string>>();
  private prefetchQueue: Array<{ key: string; text: string; lang: "id-ID" | "en-US" }> = [];
  private queuedKeys = new Set<string>();
  private activePrefetches = 0;
  private interactiveBusy = false;
  private static readonly MAX_CONCURRENT_PREFETCH = 2;
  private voices: SpeechSynthesisVoice[] = [];

  constructor() {
    if (typeof window !== "undefined") {
      if ("speechSynthesis" in window) {
        const loadVoices = () => {
          const v = window.speechSynthesis.getVoices();
          if (v.length > 0) this.voices = v;
        };
        loadVoices();
        window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
      }

      const handleFirstGesture = () => {
        this.unlockAudio();
        if (this.audioUnlocked) {
          window.removeEventListener("pointerdown", handleFirstGesture, true);
          window.removeEventListener("keydown", handleFirstGesture, true);
        }
      };
      window.addEventListener("pointerdown", handleFirstGesture, {
        capture: true,
        passive: true,
      });
      window.addEventListener("keydown", handleFirstGesture, {
        capture: true,
        passive: true,
      });
    }
  }

  public setVoiceProfile(gender: Gender, ageYears?: number) {
    this.voiceGender = gender === "boy" ? "boy" : "girl";
    if (typeof ageYears === "number") {
      this.speed = ageYears <= 4 ? "slow" : "normal";
    }
  }

  private ensurePlayer(): HTMLAudioElement | null {
    if (typeof window === "undefined") return null;
    if (!this.player) {
      const audio = new Audio();
      audio.preload = "auto";
      this.player = audio;
    }
    return this.player;
  }

  /**
   * Synchronously primes AudioContext + reusable HTMLAudioElement inside a user-gesture tick
   * so delayed async TTS playback is never blocked by mobile/Safari/WebView autoplay policies.
   */
  public unlockAudio() {
    this.ensureContext();
    if (this.audioUnlocked) return;
    const player = this.ensurePlayer();
    if (!player || this.activeSpeechCleanup) return;

    try {
      player.muted = true;
      player.src = SILENT_WAV_DATA_URI;
      const playAttempt = player.play();
      if (playAttempt && typeof playAttempt.then === "function") {
        playAttempt
          .then(() => {
            this.audioUnlocked = true;
            if (!this.activeSpeechCleanup && player.src === SILENT_WAV_DATA_URI) {
              player.pause();
              player.currentTime = 0;
              player.muted = false;
            }
          })
          .catch(() => {
            if (!this.activeSpeechCleanup) {
              player.muted = false;
            }
          });
      } else {
        this.audioUnlocked = true;
        player.muted = false;
      }
    } catch {
      player.muted = false;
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
    if (this.muted === m) return;
    this.muted = m;
    if (m) this.stopSpeech();
    this.muteListeners.forEach((fn) => fn(m));
  }

  public isMuted() {
    return this.muted;
  }

  public subscribeMute(listener: (muted: boolean) => void): () => void {
    this.muteListeners.add(listener);
    return () => {
      this.muteListeners.delete(listener);
    };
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

    if (this.cancelActiveWait) {
      const cancel = this.cancelActiveWait;
      this.cancelActiveWait = null;
      cancel();
    }

    if (this.activeSpeechCleanup) {
      const cleanup = this.activeSpeechCleanup;
      this.activeSpeechCleanup = null;
      cleanup();
    } else if (this.player) {
      this.player.onended = null;
      this.player.onerror = null;
      this.player.pause();
      try {
        this.player.currentTime = 0;
      } catch {
        // Ignore if media not yet seekable
      }
    }

    this.currentUtterance = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    }
  }

  private async speakFallbackBrowser(
    text: string,
    lang: "id-ID" | "en-US",
    token: number
  ): Promise<void> {
    if (this.muted || token !== this.sequenceToken) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }

    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) {
      synth.cancel();
      // Brief tick prevents Chrome/Safari/WebView from dropping the next speak() right after cancel()
      await new Promise<void>((r) => window.setTimeout(r, 50));
      if (this.muted || token !== this.sequenceToken) return;
    }

    if (synth.paused) {
      synth.resume();
    }

    await new Promise<void>((resolve) => {
      let settled = false;
      let keepAliveTimer: number | null = null;
      let safetyTimer: number | null = null;

      const finish = () => {
        if (settled) return;
        settled = true;
        if (keepAliveTimer !== null) window.clearInterval(keepAliveTimer);
        if (safetyTimer !== null) window.clearTimeout(safetyTimer);
        if (this.activeSpeechCleanup === cancelCleanup) {
          this.activeSpeechCleanup = null;
        }
        if (this.currentUtterance === utter) {
          this.currentUtterance = null;
        }
        resolve();
      };

      const cancelCleanup = () => {
        if (synth.speaking || synth.pending) {
          synth.cancel();
        }
        finish();
      };

      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      const v = this.getFallbackVoice(lang);
      if (v) utter.voice = v;
      utter.rate = this.speed === "slow" ? 0.86 : 0.94;
      utter.pitch = 1.06;
      utter.onend = finish;
      utter.onerror = finish;

      this.currentUtterance = utter;
      this.activeSpeechCleanup = cancelCleanup;

      // Guard against Chrome's ~15s speechSynthesis pause quirk on longer flag stories
      keepAliveTimer = window.setInterval(() => {
        if (!settled && synth.speaking) {
          synth.resume();
        }
      }, 8000);

      // Guarantee the promise settles even if the OS TTS engine never emits onend
      const maxDurationMs = Math.max(10_000, text.length * 160);
      safetyTimer = window.setTimeout(finish, maxDurationMs);

      try {
        synth.speak(utter);
      } catch {
        finish();
      }
    });
  }

  private fetchAudioBlob(
    text: string,
    lang: "id-ID" | "en-US"
  ): Promise<string> {
    const clean = text.trim();
    const shortLang = lang === "en-US" ? "en" : "id";
    const cacheKey = `${shortLang}|${this.voiceGender}|${this.speed}|${clean}`;

    const cached = this.blobCache.get(cacheKey);
    if (cached) return Promise.resolve(cached);

    const existing = this.inFlight.get(cacheKey);
    if (existing) return existing;

    const params = new URLSearchParams({
      text: clean,
      lang: shortLang,
      gender: this.voiceGender,
      speed: this.speed,
      app: "aroundtheworld",
    });

    // Each network fetch owns its own timeout AbortController and is NEVER aborted by
    // stopSpeech() — preventing double-tap AbortError races and warming blobCache cleanly.
    const controller = new AbortController();
    const timeoutId =
      typeof window !== "undefined"
        ? window.setTimeout(() => controller.abort(), FETCH_NETWORK_TIMEOUT_MS)
        : null;

    const promise = fetch(`${API_BASE}/tts?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);
        const blob = await res.blob();
        if (blob.size < MIN_VALID_AUDIO_BYTES) {
          throw new Error("Empty TTS audio payload");
        }
        const url = URL.createObjectURL(blob);
        if (this.blobCache.size > 120) {
          const oldestKey = this.blobCache.keys().next().value;
          if (oldestKey) {
            const oldUrl = this.blobCache.get(oldestKey);
            if (oldUrl && this.player?.src !== oldUrl) {
              URL.revokeObjectURL(oldUrl);
            }
            this.blobCache.delete(oldestKey);
          }
        }
        this.blobCache.set(cacheKey, url);
        return url;
      })
      .finally(() => {
        if (timeoutId !== null) window.clearTimeout(timeoutId);
        this.inFlight.delete(cacheKey);
      });

    this.inFlight.set(cacheKey, promise);
    return promise;
  }

  private waitForBlobUrl(
    text: string,
    lang: "id-ID" | "en-US",
    token: number
  ): Promise<string | null> {
    return new Promise((resolve, reject) => {
      let settled = false;

      const cleanup = () => {
        if (this.cancelActiveWait === onCancel) {
          this.cancelActiveWait = null;
        }
        window.clearTimeout(waitTimer);
      };

      const onCancel = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(null);
      };

      this.cancelActiveWait = onCancel;

      const waitTimer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("TTS wait timeout"));
      }, INTERACTIVE_WAIT_TIMEOUT_MS);

      this.fetchAudioBlob(text, lang)
        .then((url) => {
          if (settled) return;
          settled = true;
          cleanup();
          if (this.muted || token !== this.sequenceToken) {
            resolve(null);
          } else {
            resolve(url);
          }
        })
        .catch((err) => {
          if (settled) return;
          settled = true;
          cleanup();
          if (this.muted || token !== this.sequenceToken) {
            resolve(null);
          } else {
            reject(err);
          }
        });
    });
  }

  private playBlobUrl(blobUrl: string, token: number): Promise<void> {
    const player = this.ensurePlayer();
    if (!player) return Promise.reject(new Error("Audio element unavailable"));

    return new Promise<void>((resolve, reject) => {
      let settled = false;

      const detach = () => {
        player.onended = null;
        player.onerror = null;
        if (this.activeSpeechCleanup === cancelCleanup) {
          this.activeSpeechCleanup = null;
        }
      };

      const finishOk = () => {
        if (settled) return;
        settled = true;
        detach();
        resolve();
      };

      const finishErr = (err: unknown) => {
        if (settled) return;
        settled = true;
        detach();
        if (token !== this.sequenceToken || this.muted) {
          resolve();
        } else {
          reject(err);
        }
      };

      const cancelCleanup = () => {
        player.onended = null;
        player.onerror = null;
        player.pause();
        try {
          player.currentTime = 0;
        } catch {
          // Ignore seek errors on unloaded media
        }
        finishOk();
      };

      this.activeSpeechCleanup = cancelCleanup;

      player.pause();
      player.muted = false;
      player.src = blobUrl;
      try {
        player.currentTime = 0;
      } catch {
        // Ignore seek errors before metadata loads
      }

      player.onended = finishOk;
      player.onerror = () => finishErr(new Error("Audio element playback error"));

      const playPromise = player.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            this.audioUnlocked = true;
          })
          .catch((err) => {
            finishErr(err);
          });
      }
    });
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
    if (this.interactiveBusy) return;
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
    const clean = text.trim();
    if (!clean || this.muted || token !== this.sequenceToken) return;
    if (typeof window === "undefined") return;

    this.interactiveBusy = true;
    try {
      const blobUrl = await this.waitForBlobUrl(clean, lang, token);
      if (!blobUrl || this.muted || token !== this.sequenceToken) return;
      await this.playBlobUrl(blobUrl, token);
    } catch (err) {
      if (this.muted || token !== this.sequenceToken) return;
      console.warn("[AroundTheWorld Audio] Falling back to browser speechSynthesis:", err);
      // Guaranteed fallback to browser speechSynthesis if Neural TTS fails, times out, or is blocked
      await this.speakFallbackBrowser(clean, lang, token);
    } finally {
      this.interactiveBusy = false;
      this.pumpPrefetchQueue();
    }
  }

  private beginSpeech(): number | null {
    this.stopSpeech();
    if (this.muted) return null;
    this.unlockAudio();
    return this.sequenceToken;
  }

  public async speakBilingual(
    text: BilingualText,
    audioMode: AudioMode,
    uiLocale: Locale
  ) {
    const token = this.beginSpeech();
    if (token === null) return;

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
   * Speaks multiple short, cache-friendly bilingual phrases seamlessly in sequence
   * while pre-warming upcoming phrases so Neural TTS never times out on long dynamic strings.
   */
  public async speakBilingualSequence(
    items: BilingualText[],
    audioMode: AudioMode,
    uiLocale: Locale
  ) {
    const token = this.beginSpeech();
    if (token === null) return;

    const segments: Array<[string, "id-ID" | "en-US"]> = [];
    for (const item of items) {
      if (audioMode === "id") {
        segments.push([item.id, "id-ID"]);
      } else if (audioMode === "en") {
        segments.push([item.en, "en-US"]);
      } else {
        const first: [string, "id-ID" | "en-US"] =
          uiLocale === "id" ? [item.id, "id-ID"] : [item.en, "en-US"];
        const second: [string, "id-ID" | "en-US"] =
          uiLocale === "id" ? [item.en, "en-US"] : [item.id, "id-ID"];
        segments.push(first);
        if (first[0].trim().toLowerCase() !== second[0].trim().toLowerCase()) {
          segments.push(second);
        }
      }
    }

    for (let i = 0; i < segments.length; i++) {
      if (token !== this.sequenceToken || this.muted) return;
      const next = segments[i + 1];
      if (next) {
        this.prefetchText(next[0], next[1]);
      }
      await this.speakSingle(segments[i][0], segments[i][1], token);
      if (token !== this.sequenceToken || this.muted) return;
      if (next) {
        await new Promise((r) => setTimeout(r, 260));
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
    const token = this.beginSpeech();
    if (token === null) return;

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

      // Pre-warm the second language story while the first language is playing
      this.prefetchText(second[0], second[1]);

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
    const token = this.beginSpeech();
    if (token === null) return;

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

      this.prefetchText(second[0], second[1]);

      await this.speakSingle(first[0], first[1], token);
      if (token !== this.sequenceToken) return;
      await new Promise((r) => setTimeout(r, 360));
      if (token !== this.sequenceToken) return;
      await this.speakSingle(second[0], second[1], token);
    }
  }

  private static readonly QUIZ_PRAISES: BilingualText[] = [
    { id: "Hore, benar! Hebat sekali!", en: "Hooray, correct! Awesome job!" },
    { id: "Pintar banget!", en: "You're so smart!" },
    { id: "Hore, betul! Keren!", en: "Hooray! Great job!" },
  ];

  private static readonly MATCH_PRAISES: BilingualText[] = [
    { id: "Hore, cocok!", en: "Hooray, it's a match!" },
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
