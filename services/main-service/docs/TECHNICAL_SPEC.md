# Spesifikasi Teknis Backend — AroundTheWorld (Rust)

Dokumen ini menjabarkan arsitektur, struktur kode, skema basis data, alur autentikasi **Android TV QR Device Pairing**, algoritma domain pembelajaran bilingual (`id` / `en` / `bilingual`), caching, keamanan, dan deployment untuk layanan Backend di folder `backend/`.

---

## 1. Pilihan Teknologi & Daftar Crates Utama

| Kategori | Crate / Teknologi | Fungsi |
| :--- | :--- | :--- |
| **Runtime & Web** | `tokio`, `axum` (0.8), `tower`, `tower-http` | Async HTTP server, routing, CORS, kompresi (gzip/br), tracing middleware |
| **Database** | PostgreSQL 16+, `sqlx` (0.8) | Query SQL asinkron dengan verifikasi tipe saat kompilasi (`compile-time checked`) & migrasi |
| **Serialisasi & Validasi** | `serde`, `serde_json`, `validator` | Serialisasi JSON dan validasi payload request |
| **Autentikasi & Kripto** | `argon2`, `jsonwebtoken`, `rand`, `sha2` | Hashing password Argon2id, JWT access token, hashing refresh token & `device_code` |
| **Caching** | `moka` (async in-memory cache) | Cache sub-milidetik untuk master data 195 bendera bilingual, benua, dan kurikulum |
| **Rate Limiting** | `tower_governor` | Proteksi brute-force `/auth/*` & batas polling `/auth/device/token` |
| **ID & Waktu** | `uuid` (v7), `chrono` | UUID terurut waktu (ramah B-Tree index PostgreSQL) & timestamp UTC |
| **Error Handling** | `thiserror`, `anyhow` | Pemetaan domain error → HTTP response error terstandar |
| **Dokumentasi API** | `utoipa`, `utoipa-swagger-ui` | Generasi otomatis OpenAPI 3.1 langsung dari struct & handler Rust |
| **Observability** | `tracing`, `tracing-subscriber` | Structured JSON logging & korelasi `request_id` |

---

## 2. Struktur Direktori (`backend/`)

```text
backend/
├── Cargo.toml
├── Cargo.lock
├── Dockerfile                     # Multi-stage build (cargo-chef + distroless/alpine)
├── .env.example
├── docs/
│   └── TECHNICAL_SPEC.md          # Dokumen ini
├── migrations/                    # File migrasi SQL berurutan (sqlx-cli)
│   ├── 202612090001_create_users_devices_and_children.sql
│   ├── 202612090002_create_curriculum_and_flags.sql
│   └── 202612090003_create_progress_and_sessions.sql
├── seed/                          # Master data 195 negara bilingual ID/EN
│   ├── continents.json
│   ├── levels.json
│   └── flags_world_195.json
├── src/
│   ├── main.rs                    # Entrypoint, inisialisasi state, background cleanup task, graceful shutdown
│   ├── config.rs                  # Parsing & validasi environment variables
│   ├── error.rs                   # AppError enum -> IntoResponse (format API_CONTRACT)
│   ├── state.rs                   # AppState (PgPool, FlagCatalogCache, JwtConfig)
│   ├── api/                       # Layer HTTP (Axum Routers, Handlers, Extractors, DTOs)
│   │   ├── mod.rs
│   │   ├── extractors.rs          # AuthParent, VerifiedChildOwnership
│   │   ├── health.rs
│   │   ├── auth.rs                # Register, Login, Refresh, Logout
│   │   ├── device_auth.rs         # TV QR Pairing (/auth/device/code, approve, token)
│   │   ├── children.rs
│   │   ├── curriculum.rs
│   │   ├── flags.rs
│   │   ├── sessions.rs
│   │   └── reports.rs
│   ├── domain/                    # Logika bisnis murni (zero DB dependency, mudah di-unit test)
│   │   ├── mod.rs
│   │   ├── device_code.rs         # Generator user_code ramah mata (tanpa 0/O/1/I/L) & state machine pairing
│   │   ├── mastery.rs             # Algoritma Spaced Repetition & kenaikan mastery (0..5)
│   │   ├── quiz_generator.rs      # Penyusunan soal TV (single_row / grid_2x2), Smart Distractor, & audio sequence bilingual
│   │   ├── passport.rs            # Perhitungan stempel & lencana anak
│   │   └── guest_merge.rs         # Resolusi konflik merge progres Guest -> Akun
│   ├── repository/                # Layer akses PostgreSQL (SQLx)
│   │   ├── mod.rs
│   │   ├── parent_repo.rs
│   │   ├── device_auth_repo.rs
│   │   ├── child_repo.rs
│   │   ├── catalog_repo.rs
│   │   └── progress_repo.rs
│   ├── cache/                     # In-memory cache & ETag generator
│   │   └── catalog_cache.rs
│   └── bin/
│       └── seed_world_flags.rs    # Binary CLI idempoten untuk seed 195 negara ke DB
└── tests/                         # Integration tests (Axum Router + Test Postgres)
    ├── auth_and_device_pairing.rs
    ├── curriculum_and_flags.rs
    └── quiz_and_mastery.rs
```

---

## 3. Desain Basis Data (PostgreSQL)

### Diagram Relasi Entitas (ERD)

```mermaid
erDiagram
    parents ||--o{ refresh_tokens : "memiliki"
    parents ||--o{ device_codes : "menyetujui TV"
    parents ||--o{ child_profiles : "mengelola (maks 5)"
    continents ||--o{ curriculum_levels : "terbagi menjadi"
    curriculum_levels ||--o{ flags : "berisi 4-6"
    continents ||--o{ flags : "memiliki"
    child_profiles ||--o{ child_flag_progress : "mencatat hafalan"
    flags ||--o{ child_flag_progress : "dipelajari di"
    child_profiles ||--o{ learning_sessions : "memainkan"
    learning_sessions ||--o{ session_attempts : "berisi"
    flags ||--o{ session_attempts : "menjadi target"
```

### Skema Tabel Inti (DDL)

#### 1) Akun Orang Tua, TV Device Pairing, & Profil Anak
```sql
CREATE TYPE age_group_enum AS ENUM ('3-4', '5-7');
CREATE TYPE locale_enum AS ENUM ('id', 'en');
CREATE TYPE audio_mode_enum AS ENUM ('id', 'en', 'bilingual');
CREATE TYPE device_code_status_enum AS ENUM ('pending', 'approved', 'consumed', 'expired');

CREATE TABLE parents (
    id               UUID PRIMARY KEY, -- UUID v7
    email            TEXT NOT NULL UNIQUE,
    password_hash    TEXT NOT NULL,    -- Argon2id
    preferred_locale locale_enum NOT NULL DEFAULT 'id',
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE refresh_tokens (
    id              UUID PRIMARY KEY,
    parent_id       UUID NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
    token_hash      TEXT NOT NULL UNIQUE, -- SHA-256 dari opaque token
    family_id       UUID NOT NULL,        -- Deteksi token reuse (rotation)
    client_platform VARCHAR(24) NOT NULL DEFAULT 'android-tv',
    device_name     VARCHAR(64),
    expires_at      TIMESTAMPTZ NOT NULL,
    revoked_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_refresh_tokens_parent ON refresh_tokens(parent_id);

-- Tabel pairing QR Code untuk Android TV (TTL 10 menit)
CREATE TABLE device_codes (
    id                 UUID PRIMARY KEY,
    device_code_hash   TEXT NOT NULL UNIQUE,    -- SHA-256 dari device_code rahasia
    user_code          VARCHAR(10) NOT NULL UNIQUE, -- Contoh: 'K7M4-P2' (tanpa 0/O/1/I/L)
    device_name        VARCHAR(64) NOT NULL DEFAULT 'Android TV',
    status             device_code_status_enum NOT NULL DEFAULT 'pending',
    approved_parent_id UUID REFERENCES parents(id) ON DELETE CASCADE,
    last_polled_at     TIMESTAMPTZ,
    expires_at         TIMESTAMPTZ NOT NULL,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_device_codes_expires ON device_codes(expires_at);

CREATE TABLE child_profiles (
    id                  UUID PRIMARY KEY,
    parent_id           UUID NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
    nickname            VARCHAR(32) NOT NULL, -- Tanpa PII lengkap
    avatar_id           VARCHAR(32) NOT NULL DEFAULT 'explorer_cat',
    age_group           age_group_enum NOT NULL DEFAULT '3-4',
    ui_locale           locale_enum NOT NULL DEFAULT 'id',
    audio_mode          audio_mode_enum NOT NULL DEFAULT 'bilingual',
    show_coplay_numbers BOOLEAN NOT NULL DEFAULT TRUE, -- Badge 1..4 untuk bantu co-play di TV
    daily_limit_minutes SMALLINT NOT NULL DEFAULT 15 CHECK (daily_limit_minutes BETWEEN 5 AND 120),
    total_stars         INTEGER NOT NULL DEFAULT 0,
    current_streak_days INTEGER NOT NULL DEFAULT 0,
    last_played_date    DATE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_child_profiles_parent ON child_profiles(parent_id);
```

#### 2) Kurikulum & Master Data 195 Bendera Bilingual
```sql
CREATE TABLE continents (
    slug            VARCHAR(32) PRIMARY KEY, -- 'asia', 'europe', 'north-america', 'south-america', 'africa', 'oceania'
    name_id         TEXT NOT NULL,
    name_en         TEXT NOT NULL,
    sort_order      SMALLINT NOT NULL,
    theme_color_hex VARCHAR(7) NOT NULL,
    mascot_asset    TEXT NOT NULL
);

CREATE TABLE curriculum_levels (
    id              VARCHAR(32) PRIMARY KEY, -- Contoh: 'asia-lv-1'
    continent_slug  VARCHAR(32) NOT NULL REFERENCES continents(slug),
    level_number    SMALLINT NOT NULL,
    title_id        TEXT NOT NULL,
    title_en        TEXT NOT NULL,
    is_boss_level   BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (continent_slug, level_number)
);

CREATE TABLE flags (
    iso2                CHAR(2) PRIMARY KEY, -- ISO 3166-1 alpha-2 ('ID', 'JP', ...)
    continent_slug      VARCHAR(32) NOT NULL REFERENCES continents(slug),
    level_id            VARCHAR(32) NOT NULL REFERENCES curriculum_levels(id),
    sort_in_level       SMALLINT NOT NULL,
    name_id             TEXT NOT NULL,
    name_en             TEXT NOT NULL,
    capital_id          TEXT NOT NULL,
    capital_en          TEXT NOT NULL,
    difficulty_tier     SMALLINT NOT NULL CHECK (difficulty_tier BETWEEN 1 AND 3),
    aspect_ratio        VARCHAR(12) NOT NULL DEFAULT '3:2',
    flag_svg_path       TEXT NOT NULL,
    audio_name_id_path  TEXT NOT NULL,
    audio_name_en_path  TEXT NOT NULL,
    audio_mnem_id_path  TEXT NOT NULL,
    audio_mnem_en_path  TEXT NOT NULL,
    mnemonic_id         TEXT NOT NULL,
    mnemonic_en         TEXT NOT NULL,
    fun_fact_id         TEXT NOT NULL,
    fun_fact_en         TEXT NOT NULL,
    primary_colors      TEXT[] NOT NULL,
    pattern             VARCHAR(32) NOT NULL,
    symbols             TEXT[] NOT NULL DEFAULT '{}',
    similar_iso2        CHAR(2)[] NOT NULL DEFAULT '{}',
    map_lat             DOUBLE PRECISION NOT NULL,
    map_lng             DOUBLE PRECISION NOT NULL,
    builder_config      JSONB -- Konfigurasi D-Pad Flag Builder (zona warna + pilihan simbol)
);
CREATE INDEX idx_flags_continent ON flags(continent_slug);
CREATE INDEX idx_flags_level ON flags(level_id, sort_in_level);
```

#### 3) Progres Hafalan & Sesi Permainan
```sql
CREATE TYPE game_mode_enum AS ENUM ('listen_pick', 'memory_match', 'daily_review', 'flag_builder');

CREATE TABLE child_flag_progress (
    child_id            UUID NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
    flag_iso2           CHAR(2) NOT NULL REFERENCES flags(iso2),
    mastery_level       SMALLINT NOT NULL DEFAULT 0 CHECK (mastery_level BETWEEN 0 AND 5),
    correct_count       INTEGER NOT NULL DEFAULT 0,
    wrong_count         INTEGER NOT NULL DEFAULT 0,
    consecutive_correct SMALLINT NOT NULL DEFAULT 0,
    stamp_unlocked_at   TIMESTAMPTZ,
    last_practiced_at   TIMESTAMPTZ,
    next_review_at      TIMESTAMPTZ,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (child_id, flag_iso2)
);
CREATE INDEX idx_progress_due_review ON child_flag_progress(child_id, next_review_at)
    WHERE mastery_level > 0;

CREATE TABLE learning_sessions (
    id                  UUID PRIMARY KEY,
    child_id            UUID NOT NULL REFERENCES child_profiles(id) ON DELETE CASCADE,
    mode                game_mode_enum NOT NULL,
    level_id            VARCHAR(32) REFERENCES curriculum_levels(id),
    questions_payload   JSONB NOT NULL,
    stars_earned        INTEGER NOT NULL DEFAULT 0,
    started_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at        TIMESTAMPTZ
);
CREATE INDEX idx_sessions_child_started ON learning_sessions(child_id, started_at DESC);

CREATE TABLE session_attempts (
    id                            UUID PRIMARY KEY,
    session_id                    UUID NOT NULL REFERENCES learning_sessions(id) ON DELETE CASCADE,
    question_index                SMALLINT NOT NULL,
    target_iso2                   CHAR(2) NOT NULL REFERENCES flags(iso2),
    selected_iso2                 CHAR(2) NOT NULL REFERENCES flags(iso2),
    is_correct                    BOOLEAN NOT NULL,
    wrong_attempts_before_correct SMALLINT NOT NULL DEFAULT 0,
    hint_used                     BOOLEAN NOT NULL DEFAULT FALSE,
    response_time_ms              INTEGER NOT NULL,
    created_at                    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (session_id, question_index) -- Idempoten terhadap tombol OK remote ditekan berulang
);
```

---

## 4. Algoritma Domain Inti (Rust)

### A. Mesin Penguasaan & Spaced Repetition (`domain/mastery.rs`)

| Kondisi Jawaban | Perubahan `mastery_level` | Interval `next_review_at` | Bintang |
| :--- | :--- | :--- | :---: |
| Benar langsung (`wrong_attempts == 0`, `!hint_used`) | `min(mastery + 1, 5)` | Level 1→12 jam, 2→1 hari, 3→3 hari, 4→7 hari, 5→14 hari | 3 ⭐ |
| Benar setelah 1× salah atau pakai petunjuk | Jika `mastery < 2` → naik ke `2`; selain itu tetap | 1 hari | 2 ⭐ |
| Salah ≥ 2× sebelum benar | `max(mastery - 1, 1)` (tidak pernah turun ke 0) | 4 jam | 1 ⭐ |

### B. Pemilih Distraktor & Audio Bilingual (`domain/quiz_generator.rs`)
1. **Jumlah Opsi & Petunjuk Tata Letak TV (`layout_hint`)**:
   - `age_group = "3-4"`: **2 opsi** (`mastery <= 1`) atau **3 opsi** (`mastery >= 2`) → `layout_hint = "single_row"` (cukup tombol Kiri/Kanan di remote).
   - `age_group = "5-7"`: **3 opsi** (`mastery <= 1`, `"single_row"`) atau **4 opsi** (`mastery >= 2`, `"grid_2x2"`).
2. **Filter Kontras Visual**:
   - Untuk `3-4` thn atau `mastery <= 2`: **hindari** `similar_iso2` dan pilih bendera dengan warna/pola sangat kontras.
   - Untuk `5-7` thn dengan `mastery >= 3`: sisipkan maksimal **1 bendera** dari `similar_iso2` secara bertahap.
3. **Penyusunan Urutan Audio Bilingual**:
   - `audio_mode = "id"`: `prompt = [which_flag_id, name_id]`, `celebration = [name_id]`.
   - `audio_mode = "en"`: `prompt = [which_flag_en, name_en]`, `celebration = [name_en]`.
   - `audio_mode = "bilingual"`:
     - Jika `ui_locale == "id"`: `prompt = [which_flag_id, name_id]`, `celebration = [name_id, name_en]`.
     - Jika `ui_locale == "en"`: `prompt = [which_flag_en, name_en]`, `celebration = [name_en, name_id]`.

### C. State Machine TV Device Pairing (`domain/device_code.rs`)
- Alfabet `user_code` menggunakan karakter tak ambigu: `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (format `XXXX-XX`, misal `K7M4-P2`).
- Masa berlaku 10 menit (`expires_in = 600`), jeda polling minimum 5 detik (menolak polling terlalu cepat dengan `429 RATE_LIMITED`).
- Saat `POST /auth/device/token` mendapati status `approved`, transaksi database mengubah status secara atomik menjadi `consumed` (`UPDATE ... WHERE status = 'approved' RETURNING approved_parent_id`) sehingga 1 kode QR hanya bisa menukar token tepat 1 kali.
- Background task Tokio membersihkan baris `device_codes` yang kedaluwarsa tiap 1 jam.

---

## 5. Strategi Caching & Performa

- Seluruh master data **195 negara bilingual** (< 600 KB) dimuat ke `FlagCatalogCache` di RAM saat startup lengkap dengan precomputed `ETag`.
- Semua endpoint `GET /curriculum/*` dan `GET /flags/*` mengembalikan kedua bahasa (`id` & `en`) langsung dari RAM (**0 DB query**, target P99 < 5ms), sehingga TV bisa berpindah bahasa tanpa request tambahan.

---

## 6. Keamanan, Privasi, & Ketahanan

1. **Autentikasi & Token**:
   - Password orang tua di-hash dengan **Argon2id**.
   - `access_token` JWT berlaku 15 menit; `refresh_token` mendukung rotasi penuh dan masa simpan panjang untuk TV (misal 90 hari agar orang tua tidak perlu sering scan QR ulang di ruang keluarga).
2. **Otorisasi Anti-IDOR**:
   - Extractor `VerifiedChildOwnership` memverifikasi kepemilikan `child_id` oleh `parent_id` pada setiap request.
3. **Idempotensi Remote Control**:
   - `UNIQUE(session_id, question_index)` mencegah penggandaan bintang jika tombol OK remote TV tertekan berkali-kali dengan cepat.

---

## 7. Pengujian & Deployment

- **Unit Tests (`cargo test`)**: Menguji `mastery.rs`, `quiz_generator.rs` (termasuk urutan audio bilingual & `layout_hint`), dan `device_code.rs`.
- **Integration Tests (`#[sqlx::test]`)**: Menguji alur penuh **TV Device Pairing** (`code` → `approve` → `token` → verifikasi kode tidak bisa dipakai 2×) serta alur belajar anak hingga paspor terbuka.
- **Data Integrity Check (CI)**: Memastikan 195 bendera memiliki field `id` & `en` lengkap (nama, ibu kota, *mnemonic*, *fun fact*, dan path audio ID/EN).
- **Deployment**: Multi-stage `Dockerfile` (`cargo-chef` + image minimal < 30 MB), migrasi otomatis `sqlx::migrate!()`, dan *graceful shutdown* (`SIGTERM`).
