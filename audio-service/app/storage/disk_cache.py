from __future__ import annotations

import asyncio
import os
import uuid
from pathlib import Path

from .base import AudioCacheStore


class DiskAudioCacheStore(AudioCacheStore):
    """Atomic local disk cache compatible with `<repo>/data/audio_cache/<sha256>.mp3`."""

    backend_name = "disk"

    def __init__(self, cache_dir: Path, min_valid_bytes: int = 256):
        self.cache_dir = cache_dir
        self.min_valid_bytes = min_valid_bytes
        self.cache_dir.mkdir(parents=True, exist_ok=True)

    def _path_for(self, key: str) -> Path:
        return self.cache_dir / f"{key}.mp3"

    def _read_sync(self, key: str) -> bytes | None:
        path = self._path_for(key)
        if not path.exists():
            return None
        try:
            data = path.read_bytes()
        except OSError:
            return None
        if len(data) <= self.min_valid_bytes:
            return None
        return data

    def _write_sync(self, key: str, data: bytes) -> None:
        if len(data) <= self.min_valid_bytes:
            return
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        final_path = self._path_for(key)
        tmp_path = self.cache_dir / f"{key}.tmp.{uuid.uuid4().hex}.mp3"
        try:
            tmp_path.write_bytes(data)
            os.replace(tmp_path, final_path)
        except Exception:
            tmp_path.unlink(missing_ok=True)
            raise

    def _exists_sync(self, key: str) -> bool:
        path = self._path_for(key)
        try:
            return path.exists() and path.stat().st_size > self.min_valid_bytes
        except OSError:
            return False

    def _count_sync(self) -> int:
        if not self.cache_dir.exists():
            return 0
        return sum(1 for p in self.cache_dir.glob("*.mp3") if ".tmp." not in p.name)

    async def get(self, key: str) -> bytes | None:
        return await asyncio.to_thread(self._read_sync, key)

    async def put(self, key: str, data: bytes) -> None:
        await asyncio.to_thread(self._write_sync, key, data)

    async def exists(self, key: str) -> bool:
        return await asyncio.to_thread(self._exists_sync, key)

    async def count(self) -> int:
        return await asyncio.to_thread(self._count_sync)
