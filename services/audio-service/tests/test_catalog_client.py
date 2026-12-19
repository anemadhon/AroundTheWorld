from pathlib import Path

import httpx
import pytest

from app.catalog_client import MainServiceCatalogClient
from app.normalizer import PronunciationNormalizer
from app.prewarmer import AudioPrewarmer
from app.service import AudioTtsService
from app.storage.disk_cache import DiskAudioCacheStore
from tests.test_service import FakeProvider


def _mock_main_service_transport() -> httpx.MockTransport:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/api/v1/flags":
            return httpx.Response(
                200,
                json={
                    "data": [
                        {
                            "iso2": "MY",
                            "name": {"id": "Malaysia", "en": "Malaysia"},
                            "capital": {"id": "Kuala Lumpur", "en": "Kuala Lumpur"},
                            "mnemonic": {"id": "Bulan sabit kuning!", "en": "Yellow crescent moon!"},
                        }
                    ]
                },
            )
        if request.url.path == "/api/v1/curriculum/continents":
            return httpx.Response(200, json={"data": [{"slug": "asia"}]})
        if request.url.path == "/api/v1/curriculum/continents/asia/levels":
            return httpx.Response(
                200,
                json={"data": [{"title": {"id": "Asia Tenggara", "en": "Southeast Asia"}}]},
            )
        if request.url.path == "/api/v1/children":
            return httpx.Response(
                200,
                json={
                    "data": [
                        {
                            "nickname": "Aira",
                            "gender": "girl",
                            "age_years": 4,
                            "profile_completed": True,
                        },
                        {
                            "nickname": "",
                            "gender": "unspecified",
                            "age_years": 4,
                            "profile_completed": False,
                        },
                    ]
                },
            )
        return httpx.Response(404)

    return httpx.MockTransport(handler)


@pytest.mark.asyncio
async def test_catalog_client_fetches_flags_levels_and_children_over_http():
    client = MainServiceCatalogClient(
        base_url="http://main-service.test:8787",
        transport=_mock_main_service_transport(),
    )
    snapshot = await client.fetch_snapshot()

    assert len(snapshot.flags) == 1
    assert snapshot.flags[0].name_id == "Malaysia"
    assert len(snapshot.levels) == 1
    assert snapshot.levels[0].title_id == "Asia Tenggara"
    assert len(snapshot.children) == 1
    assert snapshot.children[0].nickname == "Aira"


@pytest.mark.asyncio
async def test_catalog_client_degrades_gracefully_when_unreachable():
    def fail_handler(_req: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("connection refused")

    client = MainServiceCatalogClient(
        base_url="http://offline.test:8787",
        transport=httpx.MockTransport(fail_handler),
    )
    snapshot = await client.fetch_snapshot()
    assert snapshot.flags == []
    assert snapshot.levels == []
    assert snapshot.children == []


@pytest.mark.asyncio
async def test_prewarmer_warms_flags_levels_and_stories_via_http_catalog(tmp_path: Path):
    provider = FakeProvider()
    cache = DiskAudioCacheStore(tmp_path)
    norm = PronunciationNormalizer(exact={"Malaysia": "Malaisya"}, words={"Malaysia": "Malaisya"})
    svc = AudioTtsService(provider=provider, cache=cache, normalizer=norm)
    catalog_client = MainServiceCatalogClient(
        base_url="http://main-service.test:8787",
        transport=_mock_main_service_transport(),
    )
    prewarmer = AudioPrewarmer(tts_service=svc, catalog_client=catalog_client, concurrency=4)

    await prewarmer._run_bulk()

    synthesized_texts = {t for t, _ in provider.calls}
    assert "Malaisya" in synthesized_texts
    assert "Yang mana bendera Malaisya?" in synthesized_texts
    assert "Asia Tenggara" in synthesized_texts
    assert "Ayo keliling dunia, Aira!" in synthesized_texts
    assert (
        "Ini adalah bendera Malaisya. Ibu kotanya adalah Kuala Lumpur. Bulan sabit kuning!"
        in synthesized_texts
    )
