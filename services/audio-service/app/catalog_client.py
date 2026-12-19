from __future__ import annotations

import asyncio
import logging
from dataclasses import dataclass, field

import httpx

logger = logging.getLogger("audio-service.catalog")


@dataclass(frozen=True)
class FlagSpeechSource:
    name_id: str
    name_en: str
    capital_id: str
    capital_en: str
    mnemonic_id: str
    mnemonic_en: str


@dataclass(frozen=True)
class LevelSpeechSource:
    title_id: str
    title_en: str


@dataclass(frozen=True)
class ChildSpeechProfile:
    nickname: str
    gender: str
    age_years: int


@dataclass(frozen=True)
class PrewarmCatalogSnapshot:
    flags: list[FlagSpeechSource] = field(default_factory=list)
    levels: list[LevelSpeechSource] = field(default_factory=list)
    children: list[ChildSpeechProfile] = field(default_factory=list)


class MainServiceCatalogClient:
    """Fetches curriculum flags, subregion titles, and active child profiles over HTTP from main-service.

    Eliminates all direct file-system coupling to main-service's JSON seeds or runtime DB.
    """

    def __init__(
        self,
        base_url: str | None,
        timeout_secs: float = 5.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ):
        self.base_url = base_url.rstrip("/") if base_url else None
        self.timeout_secs = timeout_secs
        self._transport = transport

    async def fetch_snapshot(self) -> PrewarmCatalogSnapshot:
        if not self.base_url:
            return PrewarmCatalogSnapshot()

        try:
            async with httpx.AsyncClient(
                base_url=self.base_url,
                timeout=self.timeout_secs,
                transport=self._transport,
            ) as client:
                flags_res, continents_res, children_res = await asyncio.gather(
                    client.get("/api/v1/flags"),
                    client.get("/api/v1/curriculum/continents"),
                    client.get("/api/v1/children"),
                    return_exceptions=True,
                )

                flags = self._parse_flags(flags_res)
                children = self._parse_children(children_res)
                continent_slugs = self._parse_continent_slugs(continents_res)

                levels: list[LevelSpeechSource] = []
                if continent_slugs:
                    level_responses = await asyncio.gather(
                        *(
                            client.get(f"/api/v1/curriculum/continents/{slug}/levels")
                            for slug in continent_slugs
                        ),
                        return_exceptions=True,
                    )
                    for lr in level_responses:
                        levels.extend(self._parse_levels(lr))

                return PrewarmCatalogSnapshot(flags=flags, levels=levels, children=children)
        except Exception as exc:
            logger.debug(
                "main-service catalog unavailable at %s (%s); continuing with standalone phrases",
                self.base_url,
                exc,
            )
            return PrewarmCatalogSnapshot()

    @staticmethod
    def _extract_data_list(response: object) -> list[dict]:
        if isinstance(response, BaseException) or not isinstance(response, httpx.Response):
            return []
        if response.status_code != 200:
            return []
        try:
            payload = response.json()
        except Exception:
            return []
        data = payload.get("data") if isinstance(payload, dict) else None
        return data if isinstance(data, list) else []

    def _parse_flags(self, response: object) -> list[FlagSpeechSource]:
        out: list[FlagSpeechSource] = []
        for item in self._extract_data_list(response):
            try:
                out.append(
                    FlagSpeechSource(
                        name_id=str(item["name"]["id"]).strip(),
                        name_en=str(item["name"]["en"]).strip(),
                        capital_id=str(item["capital"]["id"]).strip(),
                        capital_en=str(item["capital"]["en"]).strip(),
                        mnemonic_id=str(item["mnemonic"]["id"]).strip(),
                        mnemonic_en=str(item["mnemonic"]["en"]).strip(),
                    )
                )
            except (KeyError, TypeError):
                continue
        return out

    def _parse_continent_slugs(self, response: object) -> list[str]:
        slugs: list[str] = []
        for item in self._extract_data_list(response):
            slug = item.get("slug") if isinstance(item, dict) else None
            if isinstance(slug, str) and slug.strip():
                slugs.append(slug.strip())
        return slugs

    def _parse_levels(self, response: object) -> list[LevelSpeechSource]:
        out: list[LevelSpeechSource] = []
        for item in self._extract_data_list(response):
            try:
                out.append(
                    LevelSpeechSource(
                        title_id=str(item["title"]["id"]).strip(),
                        title_en=str(item["title"]["en"]).strip(),
                    )
                )
            except (KeyError, TypeError):
                continue
        return out

    def _parse_children(self, response: object) -> list[ChildSpeechProfile]:
        out: list[ChildSpeechProfile] = []
        for item in self._extract_data_list(response):
            if not isinstance(item, dict):
                continue
            if not item.get("profile_completed"):
                continue
            nick = str(item.get("nickname") or "").strip()
            if not nick:
                continue
            gender = "boy" if str(item.get("gender") or "").lower() == "boy" else "girl"
            try:
                age = int(item.get("age_years", 4))
            except (TypeError, ValueError):
                age = 4
            out.append(ChildSpeechProfile(nickname=nick, gender=gender, age_years=age))
        return out
