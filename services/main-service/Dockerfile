# syntax=docker/dockerfile:1

FROM rust:1-slim-bookworm AS builder

WORKDIR /app

# Cache dependency compilation first
COPY Cargo.toml Cargo.lock ./
RUN mkdir -p src seed && \
    echo 'fn main() {}' > src/main.rs && \
    echo '' > src/lib.rs && \
    cargo build --release --locked && \
    rm -rf src seed

# Copy real source + embedded 195-country seed and build release binary
COPY src ./src
COPY seed ./seed
RUN touch src/main.rs src/lib.rs && \
    cargo build --release --locked --bin around-the-world-backend

FROM debian:bookworm-slim AS runner

RUN apt-get update && \
    apt-get install -y --no-install-recommends ca-certificates curl && \
    rm -rf /var/lib/apt/lists/* && \
    useradd --system --create-home --uid 10001 appuser && \
    mkdir -p /data && \
    chown -R appuser:appuser /data

ENV PORT=8787 \
    STORAGE_BACKEND=json \
    STATE_FILE_PATH=/data/runtime_state.json \
    IDENTITY_SERVICE_URL=http://edtech-identity-service:8786 \
    AUDIO_SERVICE_URL=http://edtech-audio-service:8788 \
    RUST_LOG=info,around_the_world_backend=info

WORKDIR /app
COPY --from=builder /app/target/release/around-the-world-backend /usr/local/bin/around-the-world-backend

USER appuser
VOLUME ["/data"]
EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD sh -c 'curl -fsS http://127.0.0.1:${PORT:-8787}/health/live || exit 1'

CMD ["around-the-world-backend"]
