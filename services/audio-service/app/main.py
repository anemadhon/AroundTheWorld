from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .catalog_client import MainServiceCatalogClient
from .config import Settings
from .normalizer import PronunciationNormalizer
from .prewarmer import AudioPrewarmer, PrewarmChildInput
from .providers import TtsProvider, TtsSynthesisError, TtsTimeoutError, create_provider
from .service import AudioTtsService
from .storage import AudioCacheStore, DiskAudioCacheStore

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("audio-service")


class PrewarmPayload(BaseModel):
    nickname: str | None = None
    gender: str | None = None
    age_years: int | None = None


def create_app(
    settings: Settings | None = None,
    provider: TtsProvider | None = None,
    cache: AudioCacheStore | None = None,
    catalog_client: MainServiceCatalogClient | None = None,
) -> FastAPI:
    cfg = settings or Settings()
    resolved_provider = provider or create_provider(cfg.provider)
    resolved_cache = cache or DiskAudioCacheStore(
        cache_dir=cfg.cache_dir,
        min_valid_bytes=cfg.min_valid_mp3_bytes,
    )
    resolved_catalog = catalog_client or MainServiceCatalogClient(
        base_url=cfg.main_service_url
    )
    normalizer = PronunciationNormalizer.from_json_file(cfg.pronunciation_path)
    tts_service = AudioTtsService(
        provider=resolved_provider,
        cache=resolved_cache,
        normalizer=normalizer,
        timeout_secs=cfg.synthesis_timeout_secs,
        max_text_chars=cfg.max_text_chars,
        min_valid_mp3_bytes=cfg.min_valid_mp3_bytes,
    )
    prewarmer = AudioPrewarmer(
        tts_service=tts_service,
        catalog_client=resolved_catalog,
        concurrency=cfg.prewarm_concurrency,
    )

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        logger.info(
            "Audio service ready (provider=%s, cache=%s, dir=%s, auto_prewarm=%s)",
            resolved_provider.name,
            resolved_cache.backend_name,
            cfg.cache_dir,
            cfg.auto_prewarm,
        )
        if cfg.auto_prewarm:
            prewarmer.trigger()
        try:
            yield
        finally:
            await prewarmer.shutdown()

    app = FastAPI(
        title="AroundTheWorld Audio Service",
        version="1.0.0",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.state.tts_service = tts_service
    app.state.prewarmer = prewarmer
    app.state.settings = cfg

    @app.get("/health")
    @app.get("/health/live")
    async def health() -> dict[str, str]:
        return {"status": "ok", "service": "audio-service"}

    @app.get("/ready")
    @app.get("/health/ready")
    async def ready() -> dict[str, object]:
        cached_files = await resolved_cache.count()
        return {
            "status": "ready",
            "service": "audio-service",
            "provider": resolved_provider.name,
            "cache_backend": resolved_cache.backend_name,
            "catalog_source": cfg.main_service_url or "disabled",
            "cached_files": cached_files,
            "prewarm_running": prewarmer.is_running,
        }

    async def _handle_tts(
        text: str = Query(..., min_length=1),
        lang: str = Query("id"),
        gender: str = Query("girl"),
        speed: str = Query("slow"),
    ) -> Response:
        try:
            result = await tts_service.speak(
                text=text,
                lang=lang,
                gender=gender,
                speed=speed,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except TtsTimeoutError as exc:
            logger.warning("TTS timeout: %s", exc)
            raise HTTPException(status_code=504, detail="TTS synthesis timed out") from exc
        except TtsSynthesisError as exc:
            logger.warning("TTS synthesis failed: %s", exc)
            raise HTTPException(status_code=502, detail="TTS synthesis failed") from exc

        return Response(
            content=result.audio_bytes,
            media_type="audio/mpeg",
            headers={
                "Cache-Control": "public, max-age=31536000, immutable",
                "X-TTS-Provider": result.provider,
                "X-TTS-Cache": "HIT" if result.cache_hit else "MISS",
            },
        )

    app.add_api_route("/api/v1/tts", _handle_tts, methods=["GET"])
    app.add_api_route("/v1/tts", _handle_tts, methods=["GET"])

    @app.post("/v1/prewarm", status_code=202)
    @app.post("/api/v1/tts/prewarm", status_code=202)
    async def trigger_prewarm(payload: PrewarmPayload | None = None) -> dict[str, str]:
        child = (
            PrewarmChildInput(
                nickname=payload.nickname,
                gender=payload.gender,
                age_years=payload.age_years,
            )
            if payload is not None
            else None
        )
        return prewarmer.trigger(child)

    return app


app = create_app()
