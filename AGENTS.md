---
description: Project-specific rules and service conventions for AroundTheWorld
---

# AroundTheWorld — Project Agent Rules

## 1. Local Services ("jalankan service" / "matikan service")
- Whenever the user says **"jalankan service"** (or asks to run the app), start **all 4 services** together (2 shared platform services + 2 AroundTheWorld services):
  1. **Shared Identity Service** (`../edtech-identity-service/`, Go) on port **`8786`** with `PAIR_BASE_URL=http://localhost:3005/pair` and `AUDIO_SERVICE_URL=http://127.0.0.1:8788`.
  2. **Shared Audio Service** (`../edtech-audio-service/`, Python FastAPI) on port **`8788`**.
  3. **AroundTheWorld Main Service** (`services/main-service/`, Rust Axum) on port **`8787`** with `IDENTITY_SERVICE_URL=http://127.0.0.1:8786` and `AUDIO_SERVICE_URL=http://127.0.0.1:8788`.
  4. **AroundTheWorld Frontend** (`apps/frontend/`, Next.js) on port **`3005`** (`-H 0.0.0.0 -p 3005`, with `BACKEND_INTERNAL_URL=http://127.0.0.1:8787`, `AUDIO_SERVICE_URL=http://127.0.0.1:8788`, and `IDENTITY_SERVICE_URL=http://127.0.0.1:8786`) — never port `3000` (used by IslandOfWord).
- Whenever the user says **"matikan service"**, stop all running services cleanly.
- Do **not** start background services unless the user asks.

## 2. Design Sync (`apps/frontend/design/`)
- Whenever any UI or design change is made in code, either update the relevant `.figcraft` file (`AroundTheWorld-AndroidTV-v2.figcraft` and/or `AroundTheWorld-Mobile-Tablet.figcraft`) or append a concise entry to their **Design Changelog Notes** board.

## 3. Pre-Commit Verification Commands
- **Main Service**: `cargo test --manifest-path services/main-service/Cargo.toml`
- **Frontend**: `cd apps/frontend && npx tsc --noEmit`

## 4. Data Hygiene
- Keep local runtime data (`data/audio_cache/`, `data/runtime_state.json`, `services/main-service/data/runtime_state.json`) untouched while DB migration is pending; never commit files under `data/`.
