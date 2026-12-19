# AroundTheWorld — Aplikasi Pembelajaran Bendera Dunia untuk Anak (Android TV, Tablet & Mobile, Usia 3–7 Tahun)

Dokumen ini adalah titik masuk utama **AroundTheWorld**, aplikasi edukasi interaktif untuk **Android TV (10-Foot UI)**, **Tablet**, dan **Mobile Phone** yang membantu anak usia **3–7 tahun** mengenal dan menghafal **bendera seluruh dunia (195 negara)** secara **bilingual (Bahasa Indonesia & Bahasa Inggris)**.

---

## 1. Karakteristik & Fitur Utama Produk

- **Multi-Device Responsif**:
  - **Android TV / Google TV (10-Foot UI)**: Layar 16:9 jarak pandang 2–3 meter, kontrol penuh memakai **Remote D-Pad** dengan cincin fokus emas + *auto-scaling* layar TV (`960×540` CSS px @ 2× DPR).
  - **Tablet & Desktop**: Tata letak 2-kolom lega dengan sentuhan & keyboard.
  - **Mobile Phone (`< 768px`)**: Tata letak sentuh (*thumb-friendly*), kartu bendera *swipe* kiri/kanan, *bottom sheet* peta, dan **Bottom Tab Bar** (*Beranda, Benua, Bintang, Ortu*).
- **Peta 3D Benua & Peta 3D Negara**:
  - **Peta 3D per Benua** (6 benua, 22 sub-wilayah) dengan warna batas wilayah berbeda, pin bendera interaktif, dan *Large Flag Spotlight*.
  - **Peta 3D Negara** dengan batas geografis asli **Natural Earth 50m** (`world-atlas` + `topojson-client`), kontrol sudut kamera (`3D Miring`, `3D Putar`, `Tampak Atas`), dan kartu *Fakta Seru*.
- **Loop Belajar Ramah Anak (Usia 3–7 Tahun)**:
  - **Jelajah Peta 3D** (buka negara baru) → **Tebak Bendera** (soal diambil dari negara yang sudah dijelajahi → dapat Bintang & Stempel Paspor) → **Kartu Memori** (cocokkan pasangan bendera → +1 Bintang + tombol *Shuffle* animasi flip 3D).
  - **Pop-up Bintang & Paspor Dunia**: Klik ikon **Bintang (`★`)** untuk melihat panduan cara mendapat bintang & stempel, lalu langsung masuk ke buku **Paspor Dunia** (`/tv/passport`).
- **Bilingual Audio-First (ID / EN / ID + EN)**:
  - Mendukung mode **Bahasa Indonesia**, **Bahasa Inggris**, dan **Mode Bilingual** (*"Jepang... Japan!"*) dengan suara guru natural (`edge-tts`) menyesuaikan gender & usia anak, dilengkapi *local cache* (`data/audio_cache/`) + *background pre-warm*.
- **Profil Multi-Anak & Pendamping Orang Tua (`/pair`)**:
  - Profil multi-anak (nama, usia 3–7 thn, gender), *Parental Gate* matematika acak (`+`, `−`, `×`), reset/hapus profil (konfirmasi 2×), dan **QR Pairing** tanpa perlu mengetik di remote TV.

---

## 2. How to Install & Run Locally (Step by Step)

### Prasyarat (Prerequisites)

| Tool | Versi Minimal | Kegunaan | Cek Versi |
| :--- | :--- | :--- | :--- |
| **Git** | terbaru | Clone & kolaborasi repo | `git --version` |
| **Rust & Cargo** | 1.80+ | Menjalankan & test Main Service (`services/main-service/`) | `rustc --version` |
| **Node.js & npm** | Node 20+ | Menjalankan & build Frontend (`apps/frontend/`) | `node -v && npm -v` |
| **Python 3** *(direkomendasikan)* | 3.10+ | Menjalankan Audio Service (`services/audio-service/`) | `python3 --version` |

> **Catatan:** Jika `audio-service` tidak dijalankan, aplikasi tetap bisa jalan penuh — frontend otomatis *fallback* ke Web Speech API bawaan browser.

### Step 1 — Clone Repository

```bash
git clone https://github.com/anemadhon/AroundTheWorld.git
cd AroundTheWorld
```

### Step 2 — Jalankan Main Service (Rust + Axum, Port `8787`)

Buka **Terminal 1**:

> Next.js secara default mem-proxy `/api/v1/*` ke `http://127.0.0.1:8787`, jadi pastikan main service dijalankan dengan `PORT=8787`. Main service Rust tidak membutuhkan Python.

**macOS / Linux:**
```bash
cd services/main-service
PORT=8787 cargo run
```

**Windows (PowerShell):**
```powershell
cd services/main-service
$env:PORT=8787
cargo run
```

Jika berhasil, akan muncul log:
```text
INFO around_the_world_backend: Loaded AroundTheWorld 195-country bilingual catalog into memory continents=6 levels=22 flags=195
INFO around_the_world_backend: AroundTheWorld Rust backend listening on http://0.0.0.0:8787
```

### Step 3 — Setup & Jalankan Audio Service (Python FastAPI + Pluggable TTS, Port `8788`)

Buka **Terminal 2**:

#### 3a. Setup Python Virtual Environment *(sekali saja)*

**macOS / Linux:**
```bash
cd services/audio-service
python3 -m venv .venv
.venv/bin/pip install --upgrade pip -r requirements.txt
```

**Windows (PowerShell):**
```powershell
cd services/audio-service
py -m venv .venv
.\.venv\Scripts\pip.exe install --upgrade pip -r requirements.txt
```

#### 3b. Jalankan Audio Service di Port `8788`

**macOS / Linux:**
```bash
# di dalam folder services/audio-service/
.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8788
```

**Windows (PowerShell):**
```powershell
# di dalam folder services/audio-service/
.\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8788
```

*(Saat dijalankan, `audio-service` otomatis mem-prewarm klip suara yang belum ada di `data/audio_cache/` secara non-blocking di background, dan juga menerima webhook `POST /v1/prewarm` dari Main Service Rust ketika profil anak baru dibuat. Kamu juga bisa menjalankannya via Docker menggunakan `services/audio-service/Dockerfile`.)*

### Step 4 — Setup & Jalankan Frontend (Next.js, Port `3000` / `3005`)

Buka **Terminal 3**:

```bash
cd apps/frontend
npm install
```

> **Info Aset Bendera:** Folder `apps/frontend/public/flags/` sengaja di-ignore oleh `.gitignore` karena berisi 278 SVG hasil salinan dari paket npm `flag-icons`. Script `postinstall` di `apps/frontend/package.json` **otomatis** menjalankan `npm run sync-flags` setelah `npm install`. Jika gambar bendera belum muncul, jalankan manual:
> ```bash
> npm run sync-flags
> ```

Jalankan server development Next.js:
```bash
npm run dev
```

Buka di browser:
- **Aplikasi Utama (TV / Tablet / Mobile)**: http://localhost:3000/tv
- **Halaman Pairing Orang Tua**: http://localhost:3000/pair

### Step 5 — Test di HP, Tablet, atau Android TV (Satu Wi-Fi LAN)

1. Cek IP lokal komputer di Wi-Fi (misal `192.168.1.15`):
   - **macOS**: `ipconfig getifaddr en0`
   - **Linux**: `hostname -I`
   - **Windows**: `ipconfig` (lihat *IPv4 Address*)
2. Jalankan Frontend agar menerima koneksi jaringan lokal:
   ```bash
   cd apps/frontend
   npm run dev -- -H 0.0.0.0 -p 3000
   ```
3. *(Opsional untuk QR Pairing agar URL QR mengarah ke IP LAN)* jalankan Main Service dengan `PAIR_BASE_URL`:
   ```bash
   cd services/main-service
   PORT=8787 PAIR_BASE_URL="http://192.168.1.15:3000/pair" cargo run
   ```
4. Buka di browser HP / Tablet / Android TV:
   ```text
   http://192.168.1.15:3000/tv
   ```

### Variabel Lingkungan (Opsional)

| Lokasi | Variabel | Default | Fungsi |
| :--- | :--- | :--- | :--- |
| Backend | `PORT` | `8080` *(pakai `8787` untuk dev)* | Port HTTP server Rust Axum |
| Backend | `PAIR_BASE_URL` | `http://localhost:3000/pair` | Base URL yang ditanam di QR Pairing TV |
| Backend | `STORAGE_BACKEND` | `json` | Implementasi `StateRepository` aktif (`json`, `memory`, siap `postgres`) |
| Backend | `STATE_FILE_PATH` | `data/runtime_state.json` | File penyimpanan profil & progres anak saat `STORAGE_BACKEND=json` |
| Backend | `AUDIO_SERVICE_URL` | `http://127.0.0.1:8788` | Endpoint `audio-service` untuk webhook `POST /v1/prewarm` saat profil anak baru dibuat (`disabled` untuk mematikan) |
| Audio Service | `PORT` | `8788` | Port HTTP server FastAPI `audio-service` |
| Audio Service | `MAIN_SERVICE_URL` | `http://127.0.0.1:8787` | Endpoint `main-service` untuk mengambil katalog bendera & profil aktif saat pre-warm (`disabled` untuk mematikan) |
| Audio Service | `TTS_PROVIDER` | `edge` | Provider TTS aktif (pluggable adapter: `edge`, siap tambah `google`/`azure`/`openai`/`piper`) |
| Audio Service | `AUDIO_CACHE_DIR` | `data/audio_cache` | Folder cache MP3 hasil sintesis TTS |
| Audio Service | `AUTO_PREWARM` | `1` | Set `0` (atau `DISABLE_AUTO_PREWARM=1`) untuk menonaktifkan pre-warm saat startup |
| Frontend | `BACKEND_INTERNAL_URL` | `http://127.0.0.1:8787` | Target rewrite `/api/v1/*` di `next.config.ts` |
| Frontend | `AUDIO_SERVICE_URL` | `http://127.0.0.1:8788` | Target rewrite `/api/v1/tts*` di `next.config.ts` |

### Troubleshooting Cepat

| Masalah | Solusi |
| :--- | :--- |
| **Gambar bendera kosong / 404** | Jalankan `cd apps/frontend && npm run sync-flags` (atau `npm install` ulang). |
| **Kuis / profil gagal dimuat (`ECONNREFUSED`)** | Pastikan Main Service Rust menyala di port **`8787`** (`PORT=8787 cargo run`), bukan `8080`. |
| **Suara TTS kaku / jatuh ke suara browser** | Pastikan `audio-service` menyala di port **`8788`** dan `services/audio-service/.venv` sudah terpasang (`pip install -r requirements.txt`). |
| **Windows `cp` gagal saat `sync-flags`** | Jalankan via **Git Bash** atau salin manual `apps/frontend/node_modules/flag-icons/flags/4x3/*.svg` ke `apps/frontend/public/flags/`. |

---

## 3. Panduan Kolaborator (Workflow & Desain)

### Cek Kualitas Sebelum Commit / Push
- **Main Service**: `cd services/main-service && cargo test`
- **Audio Service**: `cd services/audio-service && .venv/bin/pytest`
- **Frontend**: `cd apps/frontend && npx tsc --noEmit && npm run build`

### Alur Git Singkat
1. Tarik update terbaru: `git pull origin main`
2. Buat branch fitur/fix *(atau commit rapi dengan prefix `feat:`, `fix:`, `perf:`, `docs:`)*: `git checkout -b feat/nama-fitur`
3. Folder `data/` dan `apps/frontend/public/flags/` otomatis diabaikan `.gitignore` agar repo tetap ringan.

### Sinkronisasi Desain FigCraft (`apps/frontend/design/`)
- File desain tersedia di [`apps/frontend/design/AroundTheWorld-AndroidTV-v2.figcraft`](./apps/frontend/design/AroundTheWorld-AndroidTV-v2.figcraft) dan [`apps/frontend/design/AroundTheWorld-Mobile-Tablet.figcraft`](./apps/frontend/design/AroundTheWorld-Mobile-Tablet.figcraft).
- **Konvensi Tim:** Setiap ada perubahan UI di kode yang belum digambar ulang di mockup `.figcraft`, tambahkan catatan di board **Design Changelog Notes** pada file `.figcraft` terkait agar desain dan kode selalu sinkron.

---

## 4. Struktur Repositori (Monorepo `apps/` & `services/`)

Repositori disusun mengikuti standar monorepo dengan pemisahan jelas antara **Apps (`apps/`)** dan **Services (`services/`)**. Pembungkus tipis Android TV (*Kotlin WebView Shell*) berada di dalam `apps/frontend/android-tv/` karena berbagi desain responsif & UI yang sama dengan web/mobile.

```text
AroundTheWorld/
├── README.md                                        # Ringkasan proyek, panduan install, arsitektur, & roadmap
├── docs/
│   ├── PRODUCT_AND_PEDAGOGY.md                      # Desain pembelajaran anak 3–7 thn, kurikulum 195 negara, bilingual ID/EN
│   └── API_CONTRACT.md                              # Kontrak REST API bersama (FE <-> BE), termasuk TV QR Device Pairing
├── apps/
│   └── frontend/                                    # Aplikasi Next.js 15 (Android TV + Tablet + Mobile) + Android TV Shell
│       ├── src/                                     # Halaman App Router, komponen, StoryIcons, Peta 3D Benua & Negara
│       ├── design/                                  # File desain FigCraft (Android TV v2 & Mobile/Tablet)
│       ├── android-tv/                              # Pembungkus Kotlin Android TV WebView (LEANBACK_LAUNCHER)
│       └── docs/TECHNICAL_SPEC.md                   # Dokumen teknis lengkap Frontend & Android TV
└── services/
    ├── main-service/                                # Main Backend murni (Rust + Axum + Tokio, port 8787)
    │   ├── src/                                     # API handlers, katalog 195 negara, quiz & mastery engine, prewarm webhook
    │   ├── tests/                                   # Integration tests API
    │   └── docs/TECHNICAL_SPEC.md                   # Dokumen teknis lengkap Main Service
    └── audio-service/                               # Standalone Audio/TTS Microservice (FastAPI + pluggable providers, port 8788)
        ├── app/                                     # FastAPI routes, normalizer, cache abstraction, provider adapters, prewarmer
        ├── config/tts_pronunciation_id.json         # Kamus normalisasi pelafalan Indonesia
        ├── tests/                                   # Pytest unit & HTTP endpoint tests
        └── Dockerfile                               # Container image mandiri siap deploy
```

---

## 5. Indeks Dokumen Teknis

| Dokumen | Ruang Lingkup | Lokasi |
| :--- | :--- | :--- |
| **Desain Produk & Pedagogi Anak (TV)** | Metode hafalan anak 3–7 thn di layar TV, navigasi remote D-Pad, mode bilingual ID/EN, & *Parental Gate* | [`docs/PRODUCT_AND_PEDAGOGY.md`](./docs/PRODUCT_AND_PEDAGOGY.md) |
| **Kontrak API (FE ↔ BE)** | Endpoint REST, **QR Device Code Login** untuk TV, profil anak bilingual, katalog bendera, & sesi main | [`docs/API_CONTRACT.md`](./docs/API_CONTRACT.md) |
| **Spesifikasi Teknis Main Service (Rust)** | Arsitektur Axum, skema data (`device_codes`, bilingual audio), algoritma *Spaced Repetition* & *Smart Distractor* | [`services/main-service/docs/TECHNICAL_SPEC.md`](./services/main-service/docs/TECHNICAL_SPEC.md) |
| **Spesifikasi Teknis Frontend (Next.js + Android TV)** | 10-Foot UI, *D-Pad Spatial Navigation*, pembungkus Android TV WebView (`LEANBACK_LAUNCHER`), *Audio Queue* bilingual, & optimasi perangkat TV | [`apps/frontend/docs/TECHNICAL_SPEC.md`](./apps/frontend/docs/TECHNICAL_SPEC.md) |
| **Panduan Android TV Wrapper** | Build & instalasi pembungkus Kotlin WebView ke perangkat Android TV / Google TV | [`apps/frontend/android-tv/README.md`](./apps/frontend/android-tv/README.md) |

---

## 6. Arsitektur Sistem Tingkat Tinggi

```mermaid
flowchart LR
    subgraph Client["Client (Android TV / Tablet / Mobile)"]
        Shell["Android TV Shell (Kotlin)\nLEANBACK_LAUNCHER + D-Pad Bridge"]
        FE["Next.js 15 App (TV + Tablet + Mobile)\nSpatial Nav + 3D Maps + Bilingual Audio"]
        LocalDB["Local Storage & Browser Prefetch\n(Active Child + Zero-Delay Voice Queue)"]
    end

    subgraph Phone["Ponsel Orang Tua (Companion Web)"]
        Pair["Halaman /pair & Area Orang Tua\n(Scan QR TV -> Atur Profil & Reset)"]
    end

    subgraph API["Main Backend (Rust + Axum :8787)"]
        Router["Axum HTTP API\n(Children, Flags, Quiz, Memory, Pairing)"]
        Engine["Learning Engine\n(Explored-Only Pool, Mastery, Smart Distractors)"]
        Catalog["In-Memory Catalog\n(195 Negara, 6 Benua, 22 Sub-Wilayah)"]
    end

    subgraph AudioSvc["Standalone Audio Service (FastAPI :8788)"]
        TTS["Pluggable TTS Engine\n(Normalizer + In-Flight Dedup + Edge/Cloud Adapter + Pre-Warm)"]
    end

    subgraph Storage["Local Storage / Production Data Layer"]
        State[("Runtime State JSON / PostgreSQL\n(Children, Progress, Stamps, Device Codes)")]
        Cache[("Local Audio Cache / S3 / R2 CDN\n(MP3 Bilingual ID & EN)")]
    end

    Shell --> FE
    FE --> LocalDB
    FE -->|"REST JSON (/api/v1/* rewrite)"| Router
    FE -->|"Audio MP3 (/api/v1/tts rewrite)"| TTS
    Pair -->|"QR Verify & Controls"| Router
    Router --> Engine
    Router --> Catalog
    Router -.->|"POST /v1/prewarm (new child)"| TTS
    Engine --> State
    TTS --> Cache
```

---

## 7. Ringkasan Tech Stack

| Lapisan | Teknologi Utama | Alasan Pemilihan |
| :--- | :--- | :--- |
| **Frontend Web / TV / Mobile** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4 | Satu basis kode responsif untuk **Android TV (10-Foot UI)**, **Tablet**, **Mobile Phone**, & halaman *companion* `/pair`. |
| **Peta 3D & Aset Visual** | `world-atlas` (Natural Earth 50m), `topojson-client`, `flag-icons`, *Sky Storybook* SVG `StoryIcons` | Peta 3D negara berbatas asli, 278 bendera SVG tajam, dan ikon vektor seragam lintas perangkat. |
| **Android TV Packaging** | Thin Kotlin WebView Shell (`LEANBACK_LAUNCHER`) | Muncul resmi di Home Screen Android TV, meneruskan tombol D-Pad/Back, & mengizinkan *autoplay* audio langsung. |
| **Audio Service (Bilingual TTS)** | Standalone Python FastAPI + Pluggable Provider (`edge-tts`) + Cache Abstraction + Web Audio SFX | Terpisah penuh dari Main Backend agar bebas ganti provider TTS/CDN di produksi tanpa menyentuh API utama. |
| **Backend** | Rust, Axum, Tokio | Sangat cepat, hemat memori, *type-safety* tinggi untuk logika kurikulum 195 negara, kuis adaptif, & pairing perangkat. |
| **Penyimpanan Data** | JSON Runtime State *(dev lokal)* → PostgreSQL + SQLx *(roadmap produksi)* | Nol konfigurasi database untuk dev/kolaborator lokal, siap ditingkatkan ke PostgreSQL di produksi. |

---

## 8. Roadmap Implementasi

1. **Fase 0 — Fondasi, Data 195 Negara, & TV Shell** *(Selesai)*
   - [x] Inisialisasi `backend/` (Rust/Axum) dan `frontend/` (Next.js 15 + pembungkus `android-tv/`).
   - [x] Kurasi dataset **195 negara** bilingual (`id` & `en`: nama negara, ibu kota, *mnemonic* anak, fakta unik, profil kemiripan, SVG bendera).
2. **Fase 1 — MVP Inti Multi-Device (Android TV, Tablet & Mobile)** *(Selesai)*
   - [x] **D-Pad Spatial Navigation** + layout 10-Foot UI (16:9 auto-scaled untuk Android TV) + layout sentuh **Mobile & Tablet**.
   - [x] **Peta 3D Benua** (6 benua / 22 sub-wilayah), **Peta 3D Negara** (Natural Earth 50m), **Jelajah Bendera**, **Tebak Bendera**, dan **Kartu Memori** (+1 Bintang & animasi *Shuffle*) berbasis bendera yang sudah dijelajahi.
   - [x] Mode bahasa `ID` / `EN` / `Bilingual` + suara guru Neural TTS (`edge-tts`) dengan cache lokal & *background pre-warm*.
3. **Fase 2 — Profil Multi-Anak, Paspor, & Area Orang Tua** *(Selesai)*
   - [x] **Pop-up Bintang & Buku Paspor Stempel Negara** (`/tv/passport`).
   - [x] **Parental Gate** matematika acak (`+`, `−`, `×`), manajemen profil anak (reset poin & hapus profil), serta **QR Code Device Pairing** (`/pair`).
   - [x] File desain **FigCraft** untuk Android TV v2 & Mobile/Tablet dengan *Design Changelog Notes*.
4. **Fase 3 — Pengayaan Interaktif & Distribusi Produksi** *(Berikutnya)*
   - [ ] Mini-game **Susun Bendera (Flag Builder)** berbasis D-Pad & sentuh.
   - [ ] Migrasi penyimpanan produksi ke **PostgreSQL + CDN Object Storage** untuk deployment publik.
   - [ ] Uji coba & rilis `.apk` / `.aab` untuk Android TV / Google TV.
