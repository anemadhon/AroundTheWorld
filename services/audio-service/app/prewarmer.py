from __future__ import annotations

import asyncio
import logging
from dataclasses import dataclass

from .catalog_client import MainServiceCatalogClient, PrewarmCatalogSnapshot
from .service import AudioTtsService

logger = logging.getLogger("audio-service.prewarmer")

UNIVERSAL_ID_PHRASES = [
    "Yeay, benar! Hebat sekali!",
    "Pintar banget!",
    "Hore, betul! Keren!",
    "Yeay, cocok!",
    "Hebat, pasangannya sama!",
    "Pintar, cocok sekali!",
    "Hore! Hebat sekali!",
    "Ayo keliling dunia!",
]

UNIVERSAL_EN_PHRASES = [
    "Yay, correct! Awesome job!",
    "You're so smart!",
    "Hooray! Great job!",
    "Yay, it's a match!",
    "Awesome match!",
    "Great job, they match!",
    "Hooray! Awesome job!",
    "Let's explore the world!",
]


@dataclass(frozen=True)
class PrewarmChildInput:
    nickname: str | None = None
    gender: str | None = None
    age_years: int | None = None


class AudioPrewarmer:
    """Non-blocking background pre-warmer sourcing curriculum & profiles over HTTP (zero DB/file coupling)."""

    def __init__(
        self,
        tts_service: AudioTtsService,
        catalog_client: MainServiceCatalogClient,
        concurrency: int = 8,
    ):
        self.tts_service = tts_service
        self.catalog_client = catalog_client
        self.concurrency = max(1, concurrency)
        self._bulk_task: asyncio.Task[None] | None = None
        self._quick_tasks: set[asyncio.Task[None]] = set()

    @property
    def is_running(self) -> bool:
        return self._bulk_task is not None and not self._bulk_task.done()

    def _collect_profiles_and_names(
        self,
        snapshot: PrewarmCatalogSnapshot,
        extra: PrewarmChildInput | None = None,
    ) -> tuple[list[tuple[str, str]], list[str]]:
        profiles: set[tuple[str, str]] = {("boy", "normal"), ("girl", "slow")}
        child_names: set[str] = set()

        for c in snapshot.children:
            if c.nickname:
                child_names.add(c.nickname)
            g = "boy" if c.gender == "boy" else "girl"
            sp = "slow" if c.age_years <= 4 else "normal"
            profiles.add((g, sp))

        if extra is not None:
            if extra.nickname and extra.nickname.strip():
                child_names.add(extra.nickname.strip())
            if extra.gender or extra.age_years is not None:
                g = "boy" if (extra.gender or "").lower() == "boy" else "girl"
                sp = (
                    "slow"
                    if (extra.age_years if extra.age_years is not None else 4) <= 4
                    else "normal"
                )
                profiles.add((g, sp))

        return sorted(profiles), sorted(n for n in child_names if n)

    def _collect_jobs(
        self,
        snapshot: PrewarmCatalogSnapshot,
        profiles: list[tuple[str, str]],
        child_names: list[str],
    ) -> list[tuple[str, str, str, str]]:
        id_core: set[str] = set(UNIVERSAL_ID_PHRASES)
        en_core: set[str] = set(UNIVERSAL_EN_PHRASES)
        id_stories: set[str] = set()
        en_stories: set[str] = set()

        for f in snapshot.flags:
            id_core.add(f.name_id)
            en_core.add(f.name_en)
            id_core.add(f"Yang mana bendera {f.name_id}?")
            en_core.add(f"Which flag is {f.name_en}?")
            id_stories.add(
                f"Ini adalah bendera {f.name_id}. Ibu kotanya adalah {f.capital_id}. {f.mnemonic_id}"
            )
            en_stories.add(
                f"This is the flag of {f.name_en}. Its capital is {f.capital_en}. {f.mnemonic_en}"
            )

        for lv in snapshot.levels:
            id_core.add(lv.title_id)
            en_core.add(lv.title_en)

        for clean in child_names:
            id_core.add(f"Ayo keliling dunia, {clean}!")
            en_core.add(f"Let's explore the world, {clean}!")
            id_core.add(f"Hore! Hebat sekali, {clean}!")
            en_core.add(f"Hooray! Awesome job, {clean}!")

        jobs: list[tuple[str, str, str, str]] = []
        seen_keys: set[str] = set()

        for phase_pools in [
            [("id", id_core), ("en", en_core)],
            [("id", id_stories), ("en", en_stories)],
        ]:
            for gender, speed in profiles:
                for lang, pool in phase_pools:
                    for text in sorted(pool):
                        _, _, key = self.tts_service.prepare(text, lang, gender, speed)
                        if key in seen_keys:
                            continue
                        seen_keys.add(key)
                        jobs.append((text, lang, gender, speed))
        return jobs

    def trigger(self, child: PrewarmChildInput | None = None) -> dict[str, str]:
        """Trigger non-blocking pre-warm. Always warms a newly created child's greetings immediately."""
        if child and child.nickname and child.nickname.strip():
            quick_task = asyncio.create_task(self._warm_child_greetings(child))
            self._quick_tasks.add(quick_task)
            quick_task.add_done_callback(self._quick_tasks.discard)

        if self.is_running:
            return {"status": "already_running"}

        self._bulk_task = asyncio.create_task(self._run_bulk(child))
        return {"status": "started"}

    async def _warm_child_greetings(self, child: PrewarmChildInput) -> None:
        clean = (child.nickname or "").strip()
        if not clean:
            return
        gender = "boy" if (child.gender or "").lower() == "boy" else "girl"
        speed = (
            "slow"
            if (child.age_years if child.age_years is not None else 4) <= 4
            else "normal"
        )
        clips = [
            (f"Ayo keliling dunia, {clean}!", "id"),
            (f"Let's explore the world, {clean}!", "en"),
            (f"Hore! Hebat sekali, {clean}!", "id"),
            (f"Hooray! Awesome job, {clean}!", "en"),
        ]
        for text, lang in clips:
            try:
                await self.tts_service.speak(text, lang=lang, gender=gender, speed=speed)
            except Exception as exc:
                logger.debug("Quick child greeting warm failed (%s): %s", text, exc)

    async def _run_bulk(self, child: PrewarmChildInput | None = None) -> None:
        snapshot = await self.catalog_client.fetch_snapshot()
        profiles, child_names = self._collect_profiles_and_names(snapshot, child)
        jobs = self._collect_jobs(snapshot, profiles, child_names)

        missing: list[tuple[str, str, str, str]] = []
        for text, lang, gender, speed in jobs:
            _, _, key = self.tts_service.prepare(text, lang, gender, speed)
            if not await self.tts_service.cache.exists(key):
                missing.append((text, lang, gender, speed))

        if not missing:
            logger.info("Audio pre-warm skipped: all %d clips already cached", len(jobs))
            return

        logger.info(
            "Starting background audio pre-warm: %d missing clips (flags=%d, levels=%d, profiles=%s)",
            len(missing),
            len(snapshot.flags),
            len(snapshot.levels),
            profiles,
        )
        sem = asyncio.Semaphore(self.concurrency)
        ok = 0
        failed = 0

        async def _worker(item: tuple[str, str, str, str]) -> None:
            nonlocal ok, failed
            text, lang, gender, speed = item
            async with sem:
                for attempt in range(2):
                    try:
                        await self.tts_service.speak(text, lang=lang, gender=gender, speed=speed)
                        ok += 1
                        return
                    except Exception:
                        await asyncio.sleep(0.4 * (attempt + 1))
                failed += 1

        await asyncio.gather(*(_worker(item) for item in missing))
        logger.info("Finished background audio pre-warm: ok=%d failed=%d", ok, failed)

    async def shutdown(self) -> None:
        tasks = list(self._quick_tasks)
        if self._bulk_task and not self._bulk_task.done():
            tasks.append(self._bulk_task)
        for t in tasks:
            t.cancel()
        if tasks:
            await asyncio.gather(*tasks, return_exceptions=True)
