from __future__ import annotations

from .base import TtsError, TtsProvider, TtsSynthesisError, TtsTimeoutError, VoiceProfile
from .edge_tts_provider import EdgeTtsProvider

PROVIDER_REGISTRY: dict[str, type[TtsProvider]] = {
    "edge": EdgeTtsProvider,
    "edge-tts": EdgeTtsProvider,
}


def create_provider(provider_name: str) -> TtsProvider:
    key = provider_name.strip().lower()
    provider_cls = PROVIDER_REGISTRY.get(key)
    if provider_cls is None:
        supported = ", ".join(sorted(PROVIDER_REGISTRY.keys()))
        raise ValueError(
            f"Unsupported TTS_PROVIDER '{provider_name}'. Supported providers: {supported}"
        )
    return provider_cls()


__all__ = [
    "EdgeTtsProvider",
    "PROVIDER_REGISTRY",
    "TtsError",
    "TtsProvider",
    "TtsSynthesisError",
    "TtsTimeoutError",
    "VoiceProfile",
    "create_provider",
]
