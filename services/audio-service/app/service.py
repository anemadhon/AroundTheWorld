from __future__ import annotations

import asyncio
import hashlib
import logging
from dataclasses import dataclass

from .normalizer import PronunciationNormalizer
from .providers.base import TtsProvider, TtsSynthesisError, VoiceProfile
from .storage.base import AudioCacheStore

logger = logging.getLogger("audio-service.tts")


def compute_cache_key(profile: VoiceProfile, spoken_text: str) -> str:
    """SHA-256 cache key matching legacy `<repo>/data/audio_cache` layout."""
    raw = f"{profile.voice}|{profile.rate}|{profile.pitch}|{spoken_text}".encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


@dataclass(frozen=True)
class SynthesisResult:
    audio_bytes: bytes
    cache_hit: bool
    provider: str
    cache_key: str
    normalized_text: str


class AudioTtsService:
    """Orchestrates text normalization, cache lookup, in-flight deduplication, and provider synthesis."""

    def __init__(
        self,
        provider: TtsProvider,
        cache: AudioCacheStore,
        normalizer: PronunciationNormalizer,
        timeout_secs: float = 12.0,
        max_text_chars: int = 1000,
        min_valid_mp3_bytes: int = 256,
    ):
        self.provider = provider
        self.cache = cache
        self.normalizer = normalizer
        self.timeout_secs = timeout_secs
        self.max_text_chars = max_text_chars
        self.min_valid_mp3_bytes = min_valid_mp3_bytes
        self._in_flight: dict[str, asyncio.Task[bytes]] = {}

    def prepare(
        self,
        text: str,
        lang: str = "id",
        gender: str = "girl",
        speed: str = "slow",
    ) -> tuple[VoiceProfile, str, str]:
        trimmed = text.strip()
        if not trimmed or len(trimmed) > self.max_text_chars:
            raise ValueError(f"Text must be 1..{self.max_text_chars} chars")

        spoken_text = self.normalizer.normalize(trimmed, lang)
        profile = self.provider.resolve_voice(lang, gender, speed)
        key = compute_cache_key(profile, spoken_text)
        return profile, spoken_text, key

    async def speak(
        self,
        text: str,
        lang: str = "id",
        gender: str = "girl",
        speed: str = "slow",
    ) -> SynthesisResult:
        profile, spoken_text, key = self.prepare(text, lang, gender, speed)

        cached = await self.cache.get(key)
        if cached is not None:
            return SynthesisResult(
                audio_bytes=cached,
                cache_hit=True,
                provider=self.provider.name,
                cache_key=key,
                normalized_text=spoken_text,
            )

        task = self._in_flight.get(key)
        if task is None:
            task = asyncio.create_task(
                self._synthesize_and_cache(key, spoken_text, profile)
            )
            self._in_flight[key] = task

            def _cleanup(done_task: asyncio.Task[bytes], k: str = key) -> None:
                if self._in_flight.get(k) is done_task:
                    self._in_flight.pop(k, None)
                # Retrieve any exception when no callers remain so asyncio doesn't warn
                if not done_task.cancelled():
                    done_task.exception()

            task.add_done_callback(_cleanup)

        audio_bytes = await asyncio.shield(task)
        return SynthesisResult(
            audio_bytes=audio_bytes,
            cache_hit=False,
            provider=self.provider.name,
            cache_key=key,
            normalized_text=spoken_text,
        )

    async def _synthesize_and_cache(
        self,
        key: str,
        spoken_text: str,
        profile: VoiceProfile,
    ) -> bytes:
        audio = await self.provider.synthesize(
            text=spoken_text,
            profile=profile,
            timeout_secs=self.timeout_secs,
        )
        if len(audio) <= self.min_valid_mp3_bytes:
            raise TtsSynthesisError(
                f"Provider {self.provider.name} returned invalid/too-small audio ({len(audio)} bytes)"
            )
        try:
            await self.cache.put(key, audio)
        except Exception as exc:
            logger.warning("Failed to persist TTS cache key=%s: %s", key, exc)
        return audio
