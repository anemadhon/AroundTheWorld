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
| **Rust & Cargo** | 1.80+ | Menjalankan & test Backend (`backend/`) | `rustc --version` |
| **Node.js & npm** | Node 20+ | Menjalankan & build Frontend (`frontend/`) | `node -v && npm -v` |
| **Python 3** *(direkomendasikan)* | 3.10+ | Suara guru natural (`edge-tts`) di Backend | `python3 --version` |

> **Catatan:** Jika Python / `edge-tts` belum terpasang, aplikasi tetap bisa jalan penuh — frontend otomatis *fallback* ke Web Speech API bawaan browser.

### Step 1 — Clone Repository

```bash
git clone https://github.com/anemadhon/AroundTheWorld.git
cd AroundTheWorld
```

### Step 2 — Setup & Jalankan Backend (Rust + Axum, Port `8787`)

Buka **Terminal 1**:

#### 2a. Setup Python Virtual Environment untuk Suara Guru (`edge-tts`) *(sekali saja)*

**macOS / Linux:**
```bash
cd backend
python3 -m venv .venv-tts
.venv-tts/bin/pip install --upgrade pip edge-tts
```

**Windows (PowerShell):**
```powershell
cd backend
py -m venv .venv-tts
.\.venv-tts\Scripts\pip.exe install --upgrade pip edge-tts
```

#### 2b. Jalankan Server Backend di Port `8787`

> Next.js secara default mem-proxy `/api/v1/*` ke `http://127.0.0.1:8787`, jadi pastikan backend dijalankan dengan `PORT=8787`.

**macOS / Linux:**
```bash
# di dalam folder backend/
PORT=8787 cargo run
```

**Windows (PowerShell):**
```powershell
# di dalam folder backend/
$env:PORT=8787
cargo run
```

Jika berhasil, akan muncul log:
```text
INFO around_the_world_backend: Loaded AroundTheWorld 195-country bilingual catalog into memory continents=6 levels=22 flags=195
INFO around_the_world_backend: AroundTheWorld Rust backend listening on http://0.0.0.0:8787
```

*(Saat pertama kali dijalankan, backend otomatis menjalankan `prewarm_tts_cache.py` di background tanpa memblokir server agar respons suara instan.)*

### Step 3 — Setup & Jalankan Frontend (Next.js, Port `3000`)

Buka **Terminal 2**:

```bash
cd frontend
npm install
```

> **Info Aset Bendera:** Folder `frontend/public/flags/` sengaja di-ignore oleh `.gitignore` karena berisi 278 SVG hasil salinan dari paket npm `flag-icons`. Script `postinstall` di `frontend/package.json` **otomatis** menjalankan `npm run sync-flags` setelah `npm install`. Jika gambar bendera belum muncul, jalankan manual:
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

### Step 4 — Test di HP, Tablet, atau Android TV (Satu Wi-Fi LAN)

1. Cek IP lokal komputer di Wi-Fi (misal `192.168.1.15`):
   - **macOS**: `ipconfig getifaddr en0`
   - **Linux**: `hostname -I`
   - **Windows**: `ipconfig` (lihat *IPv4 Address*)
2. Jalankan Frontend agar menerima koneksi jaringan lokal:
   ```bash
   cd frontend
   npm run dev -- -H 0.0.0.0 -p 3000
   ```
3. *(Opsional untuk QR Pairing agar URL QR mengarah ke IP LAN)* jalankan Backend dengan `PAIR_BASE_URL`:
   ```bash
   cd backend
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
| Backend | `STATE_FILE_PATH` | `data/runtime_state.json` | File penyimpanan profil & progres anak |
| Backend | `AUDIO_CACHE_DIR` | `data/audio_cache` | Folder cache MP3 hasil sintesis TTS |
| Backend | `EDGE_TTS_BIN` | `.venv-tts/bin/edge-tts` | Path custom binary `edge-tts` |
| Backend | `DISABLE_AUTO_PREWARM` | *(kosong)* | Set `1` untuk menonaktifkan pre-warm TTS saat startup |
| Frontend | `BACKEND_INTERNAL_URL` | `http://127.0.0.1:8787` | Target rewrite `/api/v1/*` di `next.config.ts` |

### Troubleshooting Cepat

| Masalah | Solusi |
| :--- | :--- |
| **Gambar bendera kosong / 404** | Jalankan `cd frontend && npm run sync-flags` (atau `npm install` ulang). |
| **Kuis / profil gagal dimuat (`ECONNREFUSED`)** | Pastikan Backend Rust menyala di port **`8787`** (`PORT=8787 cargo run`), bukan `8080`. |
| **Suara TTS kaku / tidak jalan** | Pastikan `.venv-tts` sudah dibuat dan `edge-tts` terpasang di `backend/.venv-tts/`. |
| **Windows `cp` gagal saat `sync-flags`** | Jalankan via **Git Bash** atau salin manual `frontend/node_modules/flag-icons/flags/4x3/*.svg` ke `frontend/public/flags/`. |

---

## 3. Panduan Kolaborator (Workflow & Desain)

### Cek Kualitas Sebelum Commit / Push
- **Backend**: `cd backend && cargo test`
- **Frontend**: `cd frontend && npx tsc --noEmit && npm run build`

### Alur Git Singkat
1. Tarik update terbaru: `git pull origin main`
2. Buat branch fitur/fix *(atau commit rapi dengan prefix `feat:`, `fix:`, `perf:`, `docs:`)*: `git checkout -b feat/nama-fitur`
3. Folder `data/` dan `frontend/public/flags/` otomatis diabaikan `.gitignore` agar repo tetap ringan.

### Sinkronisasi Desain FigCraft (`frontend/design/`)
- File desain tersedia di [`frontend/design/AroundTheWorld-AndroidTV-v2.figcraft`](./frontend/design/AroundTheWorld-AndroidTV-v2.figcraft) dan [`frontend/design/AroundTheWorld-Mobile-Tablet.figcraft`](./frontend/design/AroundTheWorld-Mobile-Tablet.figcraft).
- **Konvensi Tim:** Setiap ada perubahan UI di kode yang belum digambar ulang di mockup `.figcraft`, tambahkan catatan di board **Design Changelog Notes** pada file `.figcraft` terkait agar desain dan kode selalu sinkron.

---

## 4. Struktur Repositori (Pemisahan BE & FE)

Repositori dipisahkan secara tegas antara **Backend (`backend/`)** dan **Frontend (`frontend/`)**. Pembungkus tipis Android TV (*Kotlin WebView Shell*) diletakkan di dalam `frontend/android-tv/` agar tetap menjadi satu kesatuan distribusi sisi klien tanpa mencampur kode Backend.

```text
AroundTheWorld/
├── README.md                                  # Ringkasan proyek, panduan install, arsitektur, & roadmap
├── docs/
│   ├── PRODUCT_AND_PEDAGOGY.md                # Desain pembelajaran anak 3–7 thn, kurikulum 195 negara, bilingual ID/EN
│   └── API_CONTRACT.md                        # Kontrak REST API bersama (FE <-> BE), termasuk TV QR Device Pairing
├── backend/                                   # Layanan Backend (Rust + Axum + Tokio + Neural TTS)
│   ├── src/                                   # API handlers, katalog 195 negara, quiz & mastery engine, TTS proxy/cache
│   ├── scripts/prewarm_tts_cache.py           # Pre-warm cache suara TTS di background
│   ├── tests/                                 # Integration tests API
│   └── docs/TECHNICAL_SPEC.md                 # Dokumen teknis lengkap Backend
└── frontend/                                  # Aplikasi Next.js 15 (Android TV + Tablet + Mobile) + Android TV Shell
    ├── src/                                   # Halaman App Router, komponen, StoryIcons, Peta 3D Benua & Negara
    ├── design/                                # File desain FigCraft (Android TV v2 & Mobile/Tablet)
    ├── android-tv/                            # Pembungkus Kotlin Android TV WebView (LEANBACK_LAUNCHER)
    └── docs/TECHNICAL_SPEC.md                 # Dokumen teknis lengkap Frontend & Android TV
```

---

## 5. Indeks Dokumen Teknis

| Dokumen | Ruang Lingkup | Lokasi |
| :--- | :--- | :--- |
| **Desain Produk & Pedagogi Anak (TV)** | Metode hafalan anak 3–7 thn di layar TV, navigasi remote D-Pad, mode bilingual ID/EN, & *Parental Gate* | [`docs/PRODUCT_AND_PEDAGOGY.md`](./docs/PRODUCT_AND_PEDAGOGY.md) |
| **Kontrak API (FE ↔ BE)** | Endpoint REST, **QR Device Code Login** untuk TV, profil anak bilingual, katalog bendera, & sesi main | [`docs/API_CONTRACT.md`](./docs/API_CONTRACT.md) |
| **Spesifikasi Teknis Backend (Rust)** | Arsitektur Axum, skema data (`device_codes`, bilingual audio), algoritma *Spaced Repetition* & *Smart Distractor* | [`backend/docs/TECHNICAL_SPEC.md`](./backend/docs/TECHNICAL_SPEC.md) |
| **Spesifikasi Teknis Frontend (Next.js + Android TV)** | 10-Foot UI, *D-Pad Spatial Navigation*, pembungkus Android TV WebView (`LEANBACK_LAUNCHER`), *Audio Queue* bilingual, & optimasi perangkat TV | [`frontend/docs/TECHNICAL_SPEC.md`](./frontend/docs/TECHNICAL_SPEC.md) |
| **Panduan Android TV Wrapper** | Build & instalasi pembungkus Kotlin WebView ke perangkat Android TV / Google TV | [`frontend/android-tv/README.md`](./frontend/android-tv/README.md) |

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

    subgraph API["Backend (Rust + Axum :8787)"]
        Router["Axum HTTP API\n(Children, Flags, Quiz, Memory, Pairing, TTS)"]
        Engine["Learning Engine\n(Explored-Only Pool, Mastery, Smart Distractors)"]
        Catalog["In-Memory Catalog\n(195 Negara, 6 Benua, 22 Sub-Wilayah)"]
        TTS["Neural TTS Engine\n(edge-tts + Background Pre-Warm)"]
    end

    subgraph Storage["Local Storage / Production Data Layer"]
        State[("Runtime State JSON / PostgreSQL\n(Children, Progress, Stamps, Device Codes)")]
        Cache[("Local Audio Cache / CDN\n(MP3 Bilingual ID & EN)")]
    end

    Shell --> FE
    FE --> LocalDB
    FE -->|"REST JSON (/api/v1 rewrite)"| Router
    Pair -->|"QR Verify & Controls"| Router
    Router --> Engine
    Router --> Catalog
    Router --> TTS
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
| **Audio Bilingual** | Neural TTS (`edge-tts`) + Local MP3 Cache + Web Audio SFX | Suara guru natural menyesuaikan gender & usia anak dengan respons instan (<2ms saat cached) + antrean bilingual. |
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
