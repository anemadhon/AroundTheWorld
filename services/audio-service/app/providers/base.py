from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass


class TtsError(RuntimeError):
    """Base error for TTS synthesis failures."""


class TtsTimeoutError(TtsError):
    """Raised when an upstream TTS provider exceeds the configured timeout."""


class TtsSynthesisError(TtsError):
    """Raised when an upstream TTS provider returns an error or invalid audio payload."""


@dataclass(frozen=True)
class VoiceProfile:
    voice: str
    rate: str
    pitch: str


class TtsProvider(ABC):
    """Pluggable provider interface so TTS engines (Edge, Google, Azure, OpenAI, Piper) can be swapped freely."""

    name: str

    @abstractmethod
    def resolve_voice(self, lang: str, gender: str, speed: str) -> VoiceProfile:
        """Map (lang, gender, speed) to provider-specific voice settings."""

    @abstractmethod
    async def synthesize(
        self,
        text: str,
        profile: VoiceProfile,
        timeout_secs: float,
    ) -> bytes:
        """Synthesize spoken MP3 bytes for the normalized text."""
