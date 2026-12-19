from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.providers.base import TtsTimeoutError
from app.storage.disk_cache import DiskAudioCacheStore
from tests.test_service import FakeProvider


def _make_client(tmp_path: Path, provider: FakeProvider | None = None) -> TestClient:
    settings = Settings(
        cache_dir=tmp_path,
        auto_prewarm=False,
        seed_flags_path=None,
        runtime_state_paths=[],
    )
    app = create_app(
        settings=settings,
        provider=provider or FakeProvider(),
        cache=DiskAudioCacheStore(tmp_path),
    )
    return TestClient(app)


def test_health_and_ready_endpoints(tmp_path: Path):
    with _make_client(tmp_path) as client:
        r_health = client.get("/health")
        assert r_health.status_code == 200
        assert r_health.json()["service"] == "audio-service"

        r_ready = client.get("/ready")
        assert r_ready.status_code == 200
        body = r_ready.json()
        assert body["status"] == "ready"
        assert body["provider"] == "fake-tts"
        assert body["cache_backend"] == "disk"


def test_tts_endpoint_miss_then_hit_and_headers(tmp_path: Path):
    provider = FakeProvider()
    with _make_client(tmp_path, provider=provider) as client:
        r1 = client.get("/api/v1/tts", params={"text": "Malaysia", "lang": "id", "gender": "girl", "speed": "slow"})
        assert r1.status_code == 200
        assert r1.headers["content-type"] == "audio/mpeg"
        assert r1.headers["x-tts-provider"] == "fake-tts"
        assert r1.headers["x-tts-cache"] == "MISS"
        assert "immutable" in r1.headers["cache-control"]
        assert provider.calls[0][0] == "Malaisya"

        r2 = client.get("/v1/tts", params={"text": "Malaysia", "lang": "id", "gender": "girl", "speed": "slow"})
        assert r2.status_code == 200
        assert r2.headers["x-tts-cache"] == "HIT"
        assert r2.content == r1.content
        assert len(provider.calls) == 1


def test_tts_endpoint_returns_504_on_timeout(tmp_path: Path):
    provider = FakeProvider(fail_exc=TtsTimeoutError("timed out"))
    with _make_client(tmp_path, provider=provider) as client:
        res = client.get("/api/v1/tts", params={"text": "Indonesia"})
        assert res.status_code == 504


def test_prewarm_endpoint_accepts_child_payload(tmp_path: Path):
    with _make_client(tmp_path) as client:
        res = client.post(
            "/v1/prewarm",
            json={"nickname": "Aira", "gender": "girl", "age_years": 4},
        )
        assert res.status_code == 202
        assert res.json()["status"] in {"started", "already_running"}
