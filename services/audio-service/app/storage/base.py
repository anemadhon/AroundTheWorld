from __future__ import annotations

from abc import ABC, abstractmethod


class AudioCacheStore(ABC):
    """Pluggable cache abstraction (local disk today, S3/R2/GCS tomorrow without changing service logic)."""

    backend_name: str

    @abstractmethod
    async def get(self, key: str) -> bytes | None:
        """Return cached MP3 bytes if present and valid, else None."""

    @abstractmethod
    async def put(self, key: str, data: bytes) -> None:
        """Persist MP3 bytes atomically under the given cache key."""

    @abstractmethod
    async def exists(self, key: str) -> bool:
        """Fast check whether a valid cached file already exists."""

    @abstractmethod
    async def count(self) -> int:
        """Return approximate number of cached audio clips."""
