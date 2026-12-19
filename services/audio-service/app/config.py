from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

SERVICE_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = (
    SERVICE_ROOT.parents[1]
    if SERVICE_ROOT.parent.name == "services"
    else SERVICE_ROOT.parent
)


def _resolve_default_cache_dir() -> Path:
    env_dir = os.environ.get("AUDIO_CACHE_DIR", "").strip()
    if env_dir:
        return Path(env_dir)
    # In the monorepo layout, share <repo>/data/audio_cache for seamless existing cache reuse.
    if (REPO_ROOT / "apps" / "frontend").exists() and (
        REPO_ROOT / "services" / "main-service"
    ).exists():
        return REPO_ROOT / "data" / "audio_cache"
    return SERVICE_ROOT / "data" / "audio_cache"


def _resolve_default_seed_path() -> Path | None:
    env_seed = os.environ.get("SEED_FLAGS_PATH", "").strip()
    if env_seed:
        return Path(env_seed)
    monorepo_seed = REPO_ROOT / "services" / "main-service" / "seed" / "world_flags_195.json"
    if monorepo_seed.exists():
        return monorepo_seed
    local_seed = SERVICE_ROOT / "config" / "world_flags_195.json"
    if local_seed.exists():
        return local_seed
    return None


def _resolve_default_state_paths() -> list[Path]:
    env_state = os.environ.get("RUNTIME_STATE_PATH", "").strip()
    if env_state:
        return [Path(env_state)]
    return [
        REPO_ROOT / "data" / "runtime_state.json",
        REPO_ROOT / "services" / "main-service" / "data" / "runtime_state.json",
    ]


def _resolve_auto_prewarm() -> bool:
    if os.environ.get("DISABLE_AUTO_PREWARM", "").strip() == "1":
        return False
    auto_val = os.environ.get("AUTO_PREWARM", "1").strip().lower()
    return auto_val not in {"0", "false", "no", "off"}


@dataclass(frozen=True)
class Settings:
    host: str = field(default_factory=lambda: os.environ.get("HOST", "0.0.0.0"))
    port: int = field(default_factory=lambda: int(os.environ.get("PORT", "8788")))
    provider: str = field(
        default_factory=lambda: os.environ.get("TTS_PROVIDER", "edge").strip().lower()
    )
    cache_dir: Path = field(default_factory=_resolve_default_cache_dir)
    pronunciation_path: Path = field(
        default_factory=lambda: Path(
            os.environ.get(
                "PRONUNCIATION_DICT_PATH",
                str(SERVICE_ROOT / "config" / "tts_pronunciation_id.json"),
            )
        )
    )
    seed_flags_path: Path | None = field(default_factory=_resolve_default_seed_path)
    runtime_state_paths: list[Path] = field(default_factory=_resolve_default_state_paths)
    synthesis_timeout_secs: float = field(
        default_factory=lambda: float(os.environ.get("TTS_TIMEOUT_SECS", "12.0"))
    )
    auto_prewarm: bool = field(default_factory=_resolve_auto_prewarm)
    prewarm_concurrency: int = field(
        default_factory=lambda: int(os.environ.get("PREWARM_CONCURRENCY", "8"))
    )
    max_text_chars: int = field(
        default_factory=lambda: int(os.environ.get("MAX_TTS_TEXT_CHARS", "1000"))
    )
    min_valid_mp3_bytes: int = 256
