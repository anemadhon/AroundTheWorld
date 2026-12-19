from __future__ import annotations

import asyncio

import edge_tts

from .base import TtsProvider, TtsSynthesisError, TtsTimeoutError, VoiceProfile


class EdgeTtsProvider(TtsProvider):
    """Free Microsoft Edge Neural TTS adapter (warm kindergarten teacher voices)."""

    name = "edge-tts"

    def resolve_voice(self, lang: str, gender: str, speed: str) -> VoiceProfile:
        is_en = lang.strip().lower() == "en"
        is_boy = gender.strip().lower() == "boy"
        is_slow = speed.strip().lower() == "slow"
        rate = "-7%" if is_slow else "-2%"

        if not is_en and not is_boy:
            return VoiceProfile("id-ID-GadisNeural", rate, "+5Hz")
        if not is_en and is_boy:
            return VoiceProfile("id-ID-ArdiNeural", rate, "+7Hz")
        if is_en and not is_boy:
            return VoiceProfile("en-US-JennyNeural", rate, "+4Hz")
        return VoiceProfile("en-US-AndrewNeural", rate, "+5Hz")

    async def synthesize(
        self,
        text: str,
        profile: VoiceProfile,
        timeout_secs: float,
    ) -> bytes:
        async def _stream_audio() -> bytes:
            comm = edge_tts.Communicate(
                text=text,
                voice=profile.voice,
                rate=profile.rate,
                pitch=profile.pitch,
            )
            chunks = bytearray()
            async for chunk in comm.stream():
                if chunk.get("type") == "audio":
                    data = chunk.get("data")
                    if data:
                        chunks.extend(data)
            return bytes(chunks)

        try:
            audio = await asyncio.wait_for(_stream_audio(), timeout=timeout_secs)
        except asyncio.TimeoutError as exc:
            raise TtsTimeoutError(
                f"edge-tts timed out after {timeout_secs:.1f}s for voice={profile.voice}"
            ) from exc
        except Exception as exc:
            raise TtsSynthesisError(f"edge-tts synthesis failed: {exc}") from exc

        if not audio:
            raise TtsSynthesisError("edge-tts returned empty audio payload")
        return audio
