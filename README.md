# AroundTheWorld — Aplikasi Pembelajaran Bendera Dunia untuk Anak (Android TV, Usia 3–7 Tahun)

Dokumen ini adalah titik masuk utama dokumentasi teknis **AroundTheWorld**, aplikasi edukasi interaktif berbasis **Android TV (10-Foot UI)** yang membantu anak usia **3–7 tahun** mengenal dan menghafal **bendera seluruh dunia (~195 negara)** secara **bilingual (Bahasa Indonesia & Bahasa Inggris)**.

---

## 1. Karakteristik Utama Produk

- **Target Platform Utama**: **Android TV / Google TV** (layar 16:9 jarak pandang 2–3 meter, kontrol penuh menggunakan **Remote D-Pad** — tanpa ketergantungan layar sentuh).
- **Pendamping Web (Companion)**: Halaman ringan di ponsel orang tua hanya untuk **QR Pairing / Login** dan melihat laporan progres anak tanpa perlu mengetik di remote TV.
- **Bilingual (ID / EN)**: Mendukung mode **Bahasa Indonesia**, **Bahasa Inggris**, dan **Mode Bilingual** (melafalkan Indonesia lalu Inggris secara berurutan, misal *"Jepang... Japan!"*).
- **Ramah Anak Usia 3–7 Tahun**: Berbasis suara (*audio-first*), tombol & fokus remote super jelas, tanpa teks panjang, bebas iklan, dan tanpa sistem *game over*.

---

## 2. Struktur Repositori (Pemisahan BE & FE)

Repositori dipisahkan secara tegas antara **Backend (`backend/`)** dan **Frontend (`frontend/`)**. Pembungkus tipis Android TV (*Kotlin WebView Shell*) diletakkan di dalam `frontend/android-tv/` agar tetap menjadi satu kesatuan distribusi sisi klien tanpa mencampur kode Backend.

```text
AroundTheWorld/
├── README.md                              # Ringkasan proyek, arsitektur sistem, & roadmap
├── docs/
│   ├── PRODUCT_AND_PEDAGOGY.md            # Desain pembelajaran anak 3–7 thn di TV, kurikulum 195 negara, bilingual ID/EN
│   └── API_CONTRACT.md                    # Kontrak REST API bersama (FE <-> BE), termasuk TV QR Device Pairing
├── backend/                               # Layanan Backend (Rust + Axum + PostgreSQL)
│   └── docs/
│       └── TECHNICAL_SPEC.md              # Dokumen teknis lengkap Backend
└── frontend/                              # Aplikasi Next.js (10-Foot UI) + Android TV Shell
    └── docs/
        └── TECHNICAL_SPEC.md              # Dokumen teknis lengkap Frontend & Android TV
```

> **Catatan:** Struktur di atas sengaja baru berisi folder dan dokumen teknis untuk fase perencanaan awal sebelum inisialisasi kode di `backend/` dan `frontend/`.

---

## 3. Indeks Dokumen Teknis

| Dokumen | Ruang Lingkup | Lokasi |
| :--- | :--- | :--- |
| **Desain Produk & Pedagogi Anak (TV)** | Metode hafalan anak 3–7 thn di layar TV, navigasi remote D-Pad, mode bilingual ID/EN, & *Parental Gate* | [`docs/PRODUCT_AND_PEDAGOGY.md`](./docs/PRODUCT_AND_PEDAGOGY.md) |
| **Kontrak API (FE ↔ BE)** | Endpoint REST, **QR Device Code Login** untuk TV, profil anak bilingual, katalog bendera, & sesi main | [`docs/API_CONTRACT.md`](./docs/API_CONTRACT.md) |
| **Spesifikasi Teknis Backend (Rust)** | Arsitektur Axum, skema PostgreSQL (`device_codes`, bilingual audio), algoritma *Spaced Repetition* & *Smart Distractor* | [`backend/docs/TECHNICAL_SPEC.md`](./backend/docs/TECHNICAL_SPEC.md) |
| **Spesifikasi Teknis Frontend (Next.js + Android TV)** | 10-Foot UI, *D-Pad Spatial Navigation*, pembungkus Android TV WebView (`LEANBACK_LAUNCHER`), *Audio Queue* bilingual, & optimasi perangkat TV RAM terbatas | [`frontend/docs/TECHNICAL_SPEC.md`](./frontend/docs/TECHNICAL_SPEC.md) |

---

## 4. Arsitektur Sistem Tingkat Tinggi

```mermaid
flowchart LR
    subgraph TV["Android TV (10-Foot Client)"]
        Shell["Android TV Shell (Kotlin)\nLEANBACK_LAUNCHER + D-Pad Bridge"]
        FE["Next.js App (16:9 TV UI)\nSpatial Nav + Bilingual Audio Engine"]
        LocalDB["Local Storage / IndexedDB\n(Guest Mode + Asset Cache)"]
    end

    subgraph Phone["Ponsel Orang Tua (Companion Web)"]
        Pair["Halaman /pair & Dashboard\n(Scan QR TV -> Login -> Atur Profil)"]
    end

    subgraph Edge["CDN & Object Storage"]
        CDN["Cloudflare R2 / S3 + CDN\n(SVG Bendera, Audio ID & EN)"]
    end

    subgraph API["Backend (Rust + Axum)"]
        Router["Axum HTTP API\n(Auth + Device Pairing, Flags, Quiz)"]
        Engine["Learning Engine\n(Mastery, Spaced Repetition, Smart Distractors)"]
        MemCache["In-Memory Cache (Moka)\n(Master Data 195 Bendera & Level)"]
    end

    subgraph Data["Data Layer"]
        PG[("PostgreSQL\n(Users, Device Codes, Children, Flags, Progress)")]
    end

    Shell --> FE
    FE --> LocalDB
    FE -->|"REST JSON over HTTPS"| Router
    Pair -->|"QR Verify & Reports"| Router
    FE -->|"SVG & Bilingual MP3/Opus"| CDN
    Router --> Engine
    Router --> MemCache
    Engine --> PG
    MemCache -->|"Cache Miss / Seed"| PG
```

---

## 5. Ringkasan Tech Stack

| Lapisan | Teknologi Utama | Alasan Pemilihan |
| :--- | :--- | :--- |
| **Frontend Web/TV** | Next.js (App Router), React 19, TypeScript | Satu basis kode untuk layar TV (10-Foot UI) & halaman *companion* QR pairing di HP orang tua. |
| **Android TV Packaging** | Thin Kotlin WebView Shell (`LEANBACK_LAUNCHER`) | Muncul resmi di Home Screen Android TV, meneruskan tombol D-Pad/Back secara mulus, & mengizinkan *autoplay* audio langsung. |
| **TV Navigation & UI** | Tailwind CSS, Framer Motion (ringan), Spatial Navigation | Fokus remote ekstra jelas (cincin glow + skala + suara *tick*), tetap ringan 60fps di TV Stick/Box kelas menengah. |
| **Audio Bilingual** | Howler.js + Pre-recorded Voiceover (ID & EN) | Latensi rendah dengan antrean audio berurutan untuk mode bilingual (*"Jepang"* → *"Japan"*). |
| **Backend** | Rust, Axum, Tokio | Sangat cepat, hemat memori, *type-safety* tinggi untuk logika kurikulum, *device pairing*, & progres anak. |
| **Database & Cache** | PostgreSQL + SQLx + Moka (In-memory) | Query tervalidasi saat kompilasi; master data 195 negara dilayani langsung dari RAM (< 5ms). |
| **Media & Aset** | Cloudflare R2 / AWS S3 + CDN | Distribusi SVG bendera & audio pelafalan ID/EN secara cepat dan hemat biaya. |

---

## 6. Roadmap Implementasi (Fase Awal)

1. **Fase 0 — Fondasi, Data 195 Negara, & TV Shell (Minggu 1–2)**
   - Inisialisasi `backend/` (Rust/Axum/SQLx) dan `frontend/` (Next.js + proyek pembungkus `android-tv/`).
   - Kurasi dataset **195 negara** bilingual (`id` & `en`: nama negara, ibu kota, *mnemonic* anak, fakta unik, profil visual & kemiripan, aset SVG & audio ID/EN).
   - Setup migrasi PostgreSQL & seeder otomatis.
2. **Fase 1 — MVP Inti di Android TV (Minggu 3–5)**
   - Sistem **D-Pad Spatial Navigation** + layout 10-Foot UI (16:9 dengan *5% overscan safe area*).
   - Mode **Jelajah Bendera**, **Tebak Bendera (Listen & Pick)**, dan **Kartu Memori (Memory Match)** dengan pilihan bahasa `ID` / `EN` / `Bilingual`.
   - **Guest Mode** langsung main di TV tanpa login.
3. **Fase 2 — QR Pairing Orang Tua, Paspor, & Spaced Repetition (Minggu 6–7)**
   - **QR Code Device Login** (orang tua scan QR dari HP untuk login & kelola profil anak).
   - **Buku Paspor & Stempel Negara** di layar TV + **Pesawat Petualang (Daily Review)**.
   - **Parental Gate** khusus remote TV + **Dashboard Orang Tua** (bisa diakses di TV maupun HP).
4. **Fase 3 — Pengayaan Interaktif & Optimalisasi TV (Minggu 8+)**
   - Mini-game **Susun Bendera (Flag Builder)** berbasis D-Pad (pilih warna & simbol tanpa drag-and-drop).
   - Cache paket audio/SVG per benua agar lancar di jaringan Wi-Fi rumah yang tidak stabil.
   - Uji coba & rilis `.apk` / `.aab` untuk Android TV / Google TV.
