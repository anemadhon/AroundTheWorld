import asyncio
from pathlib import Path

import pytest

from app.normalizer import PronunciationNormalizer
from app.providers.base import TtsProvider, TtsSynthesisError, TtsTimeoutError, VoiceProfile
from app.service import AudioTtsService, compute_cache_key
from app.storage.disk_cache import DiskAudioCacheStore


class FakeProvider(TtsProvider):
    name = "fake-tts"

    def __init__(self, delay: float = 0.0, fail_exc: Exception | None = None):
        self.delay = delay
        self.fail_exc = fail_exc
        self.calls: list[tuple[str, VoiceProfile]] = []

    def resolve_voice(self, lang: str, gender: str, speed: str) -> VoiceProfile:
        is_en = lang.lower() == "en"
        is_boy = gender.lower() == "boy"
        rate = "-7%" if speed.lower() == "slow" else "-2%"
        if not is_en and not is_boy:
            return VoiceProfile("id-ID-GadisNeural", rate, "+5Hz")
        if not is_en and is_boy:
            return VoiceProfile("id-ID-ArdiNeural", rate, "+7Hz")
        if is_en and not is_boy:
            return VoiceProfile("en-US-JennyNeural", rate, "+4Hz")
        return VoiceProfile("en-US-AndrewNeural", rate, "+5Hz")

    async def synthesize(self, text: str, profile: VoiceProfile, timeout_secs: float) -> bytes:
        self.calls.append((text, profile))
        if self.delay:
            await asyncio.sleep(self.delay)
        if self.fail_exc:
            raise self.fail_exc
        return b"ID3" + (f"{profile.voice}:{text}".encode("utf-8") * 40)


@pytest.mark.asyncio
async def test_service_normalizes_caches_and_deduplicates(tmp_path: Path):
    provider = FakeProvider(delay=0.05)
    cache = DiskAudioCacheStore(tmp_path)
    norm = PronunciationNormalizer(exact={"Malaysia": "Malaisya"}, words={"Malaysia": "Malaisya"})
    svc = AudioTtsService(provider=provider, cache=cache, normalizer=norm)

    # Two concurrent misses for the exact same text should synthesize only ONCE
    r1, r2 = await asyncio.gather(
        svc.speak("Malaysia", lang="id", gender="girl", speed="slow"),
        svc.speak("Malaysia", lang="id", gender="girl", speed="slow"),
    )
    assert len(provider.calls) == 1
    assert provider.calls[0][0] == "Malaisya"
    assert r1.cache_hit is False
    assert r1.audio_bytes == r2.audio_bytes
    assert r1.normalized_text == "Malaisya"

    # Subsequent request should be a disk cache HIT without calling provider
    r3 = await svc.speak("Malaysia", lang="id", gender="girl", speed="slow")
    assert len(provider.calls) == 1
    assert r3.cache_hit is True
    assert r3.audio_bytes == r1.audio_bytes


@pytest.mark.asyncio
async def test_service_propagates_timeout_and_clears_inflight(tmp_path: Path):
    provider = FakeProvider(fail_exc=TtsTimeoutError("boom"))
    cache = DiskAudioCacheStore(tmp_path)
    svc = AudioTtsService(provider=provider, cache=cache, normalizer=PronunciationNormalizer())

    with pytest.raises(TtsTimeoutError):
        await svc.speak("Indonesia", lang="id", gender="girl", speed="slow")

    # Next call should retry cleanly (not stuck in _in_flight)
    provider.fail_exc = None
    res = await svc.speak("Indonesia", lang="id", gender="girl", speed="slow")
    assert res.cache_hit is False
    assert len(provider.calls) == 2


@pytest.mark.asyncio
async def test_service_rejects_empty_or_oversized_text(tmp_path: Path):
    svc = AudioTtsService(
        provider=FakeProvider(),
        cache=DiskAudioCacheStore(tmp_path),
        normalizer=PronunciationNormalizer(),
        max_text_chars=20,
    )
    with pytest.raises(ValueError):
        await svc.speak("   ")
    with pytest.raises(ValueError):
        await svc.speak("x" * 21)


def test_cache_key_matches_legacy_sha256_formula():
    profile = VoiceProfile("id-ID-GadisNeural", "-7%", "+5Hz")
    k1 = compute_cache_key(profile, "Indonesia")
    assert len(k1) == 64
    assert k1 == "607b086332ebc83b6cf53f528cea7043c15faa798705b67122e4c3bb34fc5bd4"


@pytest.mark.asyncio
async def test_service_rejects_tiny_invalid_audio(tmp_path: Path):
    class TinyProvider(FakeProvider):
        async def synthesize(self, text: str, profile: VoiceProfile, timeout_secs: float) -> bytes:
            return b"tiny"

    svc = AudioTtsService(
        provider=TinyProvider(),
        cache=DiskAudioCacheStore(tmp_path),
        normalizer=PronunciationNormalizer(),
    )
    with pytest.raises(TtsSynthesisError):
        await svc.speak("Indonesia")
