# Spesifikasi Teknis Frontend — AroundTheWorld (Next.js + Android TV)

Dokumen ini menjabarkan arsitektur **Next.js (10-Foot UI)**, pembungkus tipis **Android TV (`LEANBACK_LAUNCHER`)**, sistem navigasi **Remote D-Pad**, manajemen audio **bilingual (ID/EN)**, halaman *Companion* QR Pairing di ponsel orang tua, serta standar performa untuk perangkat Android TV di folder `frontend/`.

> **Sumber Desain (Source of Truth — TV 30" 16:9 `1920×1080`)**:
> - **File Lokal FigCraft (Offline & Editable, Tanpa Limit)**: `frontend/design/AroundTheWorld-AndroidTV.figcraft` (2 halaman: 6 layar Android TV + Design System Board, 616 node vektor native).
> - **File Figma (Referensi Cloud)**: https://www.figma.com/design/VjT2CODO5iwq8yb0pp3PnV
> - Page `🎨 Design System (Sky Storybook TV)` (`0:1`): 26 Variable Tokens (`var(--color-*)`, `var(--spacing-*)`, `var(--radius-*)`), 7 Text Styles (`Fredoka` + `Nunito`), 8 Master Flag Vector Components, & UI Components.
> - Page `📺 Android TV Screens (16:9 — 30" Scale)` (`2:137`):
>   - `01 — Home / Splash`: `node-id=3-2`
>   - `02 — World Map (6 Benua)`: `node-id=3-84`
>   - `03 — Explore Flag Bilingual`: `node-id=3-266`
>   - `04 — Listen & Pick Quiz (3–4 thn Single Row)`: `node-id=4-90`
>   - `05 — Paspor Keliling Dunia`: `node-id=4-164`
>   - `06 — Parental Gate & TV QR Pairing`: `node-id=4-263`

---

## 1. Strategi Menjalankan Next.js di Android TV

Satu basis kode **Next.js** melayani dua permukaan (*surfaces*):
1. **Permukaan Android TV (`(tv)` Route Group)**: Antarmuka 16:9 **10-Foot UI** yang dikendalikan penuh oleh remote TV, dibungkus dalam **Android TV Kotlin WebView Shell** (`frontend/android-tv/`) agar:
   - Tampil resmi sebagai aplikasi di Home Screen **Android TV / Google TV** (`LEANBACK_LAUNCHER` + TV Banner `320×180dp`).
   - Tidak memunculkan address bar browser.
   - Mengaktifkan `settings.mediaPlaybackRequiresUserGesture = false` pada WebView sehingga suara sambutan & soal kuis bisa langsung berbunyi tanpa terblokir aturan *autoplay* browser.
   - Meneruskan event tombol remote fisik (`KEYCODE_DPAD_*`, `KEYCODE_DPAD_CENTER`, `KEYCODE_BACK`, tombol angka `1–4`) secara presisi ke aplikasi Next.js.
   - Menyimpan *refresh token* TV secara aman di `EncryptedSharedPreferences` Android melalui JS Bridge.
2. **Permukaan Companion Web (`(companion)` Route Group)**: Halaman mobile-responsive ringan (`/pair`, `/companion/dashboard`) yang dibuka orang tua di browser HP setelah memindai QR Code dari layar TV.

> **Keuntungan Pengembangan**: Selama development, tampilan Android TV dapat dijalankan dan diuji langsung di browser desktop (`1920×1080`) menggunakan tombol panah keyboard (`Arrow*`), `Enter`, `Escape`, dan angka `1–4` sebelum diuji di Android TV Emulator / perangkat TV asli.

---

## 2. Pilihan Teknologi & Pustaka Utama

| Kategori | Teknologi / Library | Fungsi |
| :--- | :--- | :--- |
| **Framework** | Next.js (App Router), React 19, TypeScript (strict) | Routing terpisah antara `(tv)` dan `(companion)` dalam satu codebase |
| **TV Spatial Navigation** | `@noriginmedia/norigin-spatial-navigation` | Manajemen fokus D-Pad (Atas/Bawah/Kiri/Kanan), *focus memory*, & *focus trap* modal |
| **Styling** | Tailwind CSS v4 | Layout 16:9 dengan token *overscan safe area* & kelas fokus TV eksplisit |
| **Animasi** | Framer Motion (GPU-only props) + CSS Keyframes | Transisi elastis ringan 60fps yang aman untuk GPU TV Stick/Box |
| **Audio Bilingual** | Howler.js | SFX rendah latensi + pemutar antrean audio berurutan (ID → EN) |
| **i18n** | Typed Dictionary (`src/i18n/id.ts`, `en.ts`) | Pergantian bahasa UI instan (`0ms`) & dukungan label bilingual ganda |
| **QR Generator (TV)** | `qrcode.react` (SVG) | Menampilkan QR Code tajam di layar TV untuk *Device Pairing* |
| **Server & Client State** | TanStack Query v5 + Zustand | Caching katalog bendera, state profil aktif, & mode bahasa |
| **Guest & Asset Cache** | Dexie.js (IndexedDB) + Cache Storage | Menyimpan progres *Guest Mode* TV & cache SVG/MP3 benua aktif |
| **Android TV Shell** | Kotlin + AndroidX WebKit (`android-tv/`) | Pembungkus `.apk`/`.aab` resmi Android TV + *Hardware Key & Storage Bridge* |

---

## 3. Struktur Direktori (`frontend/`)

```text
frontend/
├── package.json
├── next.config.ts
├── tsconfig.json
├── docs/
│   └── TECHNICAL_SPEC.md              # Dokumen ini
├── android-tv/                        # Thin Kotlin Wrapper untuk Android TV / Google TV
│   ├── app/src/main/
│   │   ├── AndroidManifest.xml        # LEANBACK_LAUNCHER, touchscreen required="false", banner 320x180
│   │   ├── java/.../MainActivity.kt   # Fullscreen WebView, dispatchKeyEvent -> JS, Back handler
│   │   ├── java/.../TvJsBridge.kt     # Bridge aman: save/load refresh token, exitApp, deviceName
│   │   └── res/drawable/tv_banner.png # Banner resmi Home Screen Android TV (320x180dp)
│   └── build.gradle.kts
├── public/
│   ├── sfx/                           # tick.mp3 (gerak fokus), pop.mp3, ding.mp3, fanfare.mp3, boing.mp3
│   └── illustrations/                 # Maskot penjelajah, peta benua 16:9, stempel paspor
└── src/
    ├── app/
    │   ├── layout.tsx                 # Root layout (Font rounded, QueryProvider, SpatialNavInit)
    │   ├── page.tsx                   # Redirect otomatis ke /tv (jika Android TV / landscape besar) atau info
    │   ├── (tv)/                      # === AREA ANDROID TV (10-Foot UI, 16:9, No Scroll) ===
    │   │   ├── layout.tsx             # 5% Overscan Safe Area + Top HUD (Bintang, Bahasa, Gembok Orang Tua)
    │   │   ├── tv/page.tsx            # Layar Pembuka TV ("Ayo Keliling Dunia!" + tombol OK raksasa)
    │   │   ├── tv/world/page.tsx      # Peta / Carousel 6 Benua + Pesawat Petualang + Paspor
    │   │   ├── tv/continent/[slug]/page.tsx       # Carousel horizontal Pulau / Level
    │   │   ├── tv/explore/[levelId]/page.tsx      # Mode 1: Jelajah Bendera (Flashcard 16:9 + Bilingual)
    │   │   ├── tv/quiz/[levelId]/page.tsx         # Mode 2: Tebak Bendera (Single Row 3-4 / Grid 2x2 5-7)
    │   │   ├── tv/memory/[levelId]/page.tsx       # Mode 3: Kartu Memori D-Pad
    │   │   ├── tv/daily-review/page.tsx           # Mode 4: Pesawat Petualang (Spaced Repetition)
    │   │   ├── tv/builder/[iso2]/page.tsx         # Mode 5 (Fase 1.5): Susun Bendera D-Pad
    │   │   ├── tv/passport/page.tsx               # Album Paspor & Stempel Negara 16:9
    │   │   └── tv/parent/                         # Area Orang Tua di TV (di balik ParentalGate)
    │   │       ├── page.tsx                       # Menu: Hubungkan HP (QR), Ganti Profil/Bahasa, Laporan
    │   │       └── pair/page.tsx                  # Layar QR Code + Kode 6 Karakter (polling token)
    │   └── (companion)/               # === AREA HP ORANG TUA (Mobile Web) ===
    │       ├── pair/page.tsx          # Halaman tujuan scan QR: Login/Daftar -> Approve TV
    │       └── companion/
    │           ├── dashboard/page.tsx # Laporan hafalan anak dari HP
    │           └── profiles/page.tsx  # Kelola profil anak (age_group, ui_locale, audio_mode)
    ├── components/
    │   ├── tv/
    │   │   ├── FocusableCard.tsx      # Wrapper Spatial Nav: ring glow tebal + scale 1.07 + SFX tick
    │   │   ├── TvSafeFrame.tsx        # Container wajib 100vw x 100vh + 5% overscan padding
    │   │   ├── TvLanguageBadge.tsx    # Indikator & toggle cepat ID / EN / ID+EN
    │   │   └── TvParentalGate.tsx     # Gerbang Orang Tua khusus remote (soal hitung D-Pad / tahan OK 3 dtk)
    │   ├── flag/
    │   │   ├── FlagDisplay.tsx        # SVG bendera dengan bingkai aman tepi putih & rasio terjaga
    │   │   ├── WorldMiniMap.tsx       # Peta dunia kartun 16:9 dengan sorotan negara
    │   │   └── CoPlayNumberBadge.tsx  # Badge angka besar 1..4 (opsional untuk co-play usia 3-4 thn)
    │   └── game/
    │       ├── AudioPromptBar.tsx     # Maskot + tombol speaker ulang pertanyaan (fokus via D-Pad Atas)
    │       ├── CelebrationModal.tsx   # Perayaan bintang + animasi cap paspor (fokus otomatis di "Lanjut")
    │       └── MemoryGrid.tsx         # Grid kartu memori D-Pad (2x2 / 3x2 / 4x2)
    ├── i18n/
    │   ├── id.ts                      # Kamus teks UI Bahasa Indonesia
    │   ├── en.ts                      # Kamus teks UI Bahasa Inggris
    │   └── useT.ts                    # Hook terjemahan + helper label bilingual
    ├── lib/
    │   ├── tv/
    │   │   ├── remoteKeys.ts          # Pemetaan keyCode Android TV & Keyboard Desktop
    │   │   ├── androidBridge.ts       # Wrapper aman window.AndroidTvBridge (fallback web saat dev)
    │   │   └── useTvBackHandler.ts    # Stack handler tombol Back remote (tutup modal -> halaman sebelumnya)
    │   ├── audio/
    │   │   └── audioManager.ts        # Howler.js + playSequence() bilingual + pembatalan instan + TTS fallback
    │   ├── api/
    │   │   ├── client.ts              # Fetch client + auto refresh token (cookie / Android bridge)
    │   │   └── endpoints.ts           # Typed endpoints sesuai API_CONTRACT.md
    │   ├── storage/
    │   │   ├── guestDb.ts             # Dexie IndexedDB untuk Guest Mode TV
    │   │   └── progressAdapter.ts     # Abstraksi transparan: GuestDB vs Backend API
    │   └── prefetch.ts                # Preload & evict SVG + Audio MP3 per level aktif (hemat RAM TV)
    └── stores/
        ├── useSessionStore.ts         # Profil anak aktif, mode bahasa (id/en/bilingual), screen-time timer
        └── useAudioStore.ts           # Volume/mute SFX & voiceover
```

---

## 4. Sistem Desain 10-Foot UI (Khusus Layar TV 16:9)

### A. Resolusi & *Overscan Safe Area*
- **Baseline Desain**: `1920×1080` (Full HD 16:9), menggunakan satuan proporsional (`vw`/`vh` & skala `rem` terkalibrasi) agar tampil identik di TV **HD (`1280×720`)**, **Full HD (`1920×1080`)**, maupun **4K (`3840×2160`)**.
- **Wajib 5% Overscan Safe Margin**: Seluruh konten aktif dibungkus `<TvSafeFrame>` dengan padding `px-[5vw] py-[5vh]` (~`96px` kiri/kanan, `54px` atas/bawah di 1080p) supaya tidak ada elemen yang terpotong bezel/overscan TV.
- **Zero Vertical Scrolling di Layar Permainan**: Setiap layar bermain (`explore`, `quiz`, `memory`, `daily-review`, `builder`) wajib pas `100vw × 100vh` (`overflow-hidden`). Daftar panjang (benua, level, paspor) menggunakan **carousel horizontal** yang otomatis menggeser kartu terfokus ke tengah layar.

### B. Indikator Fokus Remote yang Super Jelas (Usia 3–7 Tahun)
Pada jarak 2–3 meter, anak harus langsung tahu bendera mana yang sedang dipilih:
- Kartu terfokus (`focused === true`) mendapat:
  1. **Cincin cahaya kontras tinggi** (`ring-[6px] ring-amber-400 shadow-[0_0_0_10px_rgba(251,191,36,0.28)]`).
  2. **Skala membesar** (`scale-[1.07]`) dengan transisi cepat `150ms ease-out`.
  3. **Suara navigasi lembut** (`sfx/tick.mp3`) tiap kali fokus berpindah.
  4. **Ikon penunjuk maskot / panah kecil** melompat halus di atas kartu aktif pada mode `age_group: "3-4"`.

### C. Tipografi & Kenyamanan Mata Ruang Keluarga
- **Font**: `Fredoka` / `Nunito` (bulat, ramah anak).
- **Ukuran Minimal di 1080p**:
  - Label kecil / HUD: minimal `24px`.
  - Judul kartu / tombol: `32px–40px`.
  - Nama negara di layar Jelajah / Kuis: `52px–72px` (untuk mode bilingual: bahasa utama `60px` tebal + bahasa kedua `34px` dalam pill lembut di bawahnya).
- **Kenyamanan Luminansi TV**: Hindari layar penuh putih menyilaukan (`#FFFFFF`) karena menyakitkan mata anak di ruang keluarga redup. Gunakan latar **biru langit lembut (`#DCEEFF`)** atau **krem hangat (`#F7F3E9`)** dengan kartu bendera dibingkai `ring-2 ring-slate-300` agar bendera bertepi putih (Jepang, Indonesia, Polandia, Singapura) tetap tegas terlihat.

---

## 5. Pemetaan Tombol Remote Android TV (`lib/tv/remoteKeys.ts`)

| Tombol Remote Android TV | Android `KeyEvent` | Keyboard Dev | Fungsi di Aplikasi |
| :--- | :--- | :--- | :--- |
| **Panah Atas/Bawah/Kiri/Kanan** | `KEYCODE_DPAD_*` | `ArrowUp/Down/Left/Right` | Memindahkan fokus kartu/tombol (`norigin-spatial-navigation`) |
| **OK / Select / Tengah** | `KEYCODE_DPAD_CENTER` / `ENTER` | `Enter` / `Space` | Memilih kartu, memutar ulang suara bendera, atau menjawab kuis |
| **Back / Return** | `KEYCODE_BACK` | `Escape` / `Backspace` | Menutup modal → kembali ke layar sebelumnya → konfirmasi keluar di Home |
| **Angka `1` – `4`** *(opsional)* | `KEYCODE_1` – `KEYCODE_4` | `1` – `4` | Memilih langsung bendera bernomor 1–4 pada Mode Kuis (sangat membantu *co-play* usia 3–4 thn!) |
| **Play / Pause** *(opsional)* | `KEYCODE_MEDIA_PLAY_PAUSE` | `R` | Memutar ulang suara soal / pelafalan bendera aktif |

### Aturan Fokus Anti-Tersesat (*Zero Lost Focus*)
- Setiap halaman & modal wajib menentukan `preferredChildFocusKey` sehingga fokus **tidak pernah hilang** (*no dead focus state*) saat berpindah layar.
- Saat modal (Detail Bendera, Perayaan, Parental Gate) terbuka, `isFocusBoundary = true` mengunci D-Pad di dalam modal; saat tombol `Back` ditekan, fokus otomatis kembali ke kartu bendera terakhir yang dipilih sebelumnya.

---

## 6. Mesin Audio Bilingual (`lib/audio/audioManager.ts`)

1. **Pemutar Berurutan (`playSequence`)**:
   - Pada `audio_mode: "bilingual"` dengan `ui_locale: "id"`:
     - Memutar `audio/id/name/jp.mp3` (*"Jepang"*) → jeda `600ms` → memutar `audio/en/name/jp.mp3` (*"Japan"*).
   - Pada `ui_locale: "en"`, urutannya dibalik: *"Japan"* → jeda `600ms` → *"Jepang"*.
2. **Pembatalan Instan Anti-Tumpuk**:
   - Setiap panggilan `playVoiceover()` atau `playSequence()` baru langsung membatalkan timer jeda dan menghentikan klip narator yang sedang berjalan (`currentSequenceToken++`). Jika anak menekan D-Pad Kanan 5 kali berturut-turut, hanya suara bendera terakhir yang berbunyi bersih!
3. **Manajemen Memori Audio untuk Android TV RAM Terbatas**:
   - `prefetch.ts` hanya me-load klip MP3 & SVG untuk **level aktif saat ini** (4–6 negara × 2 bahasa ≈ 12 file kecil, < 600 KB) dan memanggil `Howl.unload()` untuk level sebelumnya saat berpindah benua agar tidak membebani RAM TV Stick (`1.5–2 GB`).

---

## 7. Alur Layar Android TV & Companion Pairing

```mermaid
flowchart TD
    Launch["Buka App di Android TV\n(LEANBACK_LAUNCHER)"] --> Splash["Layar Pembuka TV\n(Tombol OK: Ayo Main!)"]
    Splash -->|"OK (Guest / Logged-in)"| World["Peta 6 Benua 16:9\n+ Pesawat Petualang + Paspor"]
    World -->|"D-Pad + OK"| Levels["Carousel Pulau / Level\n(4-6 Bendera)"]
    Levels --> Explore["Jelajah Bendera 16:9\n(Kiri/Kanan otomatis bunyi ID/EN)"]
    Levels --> Quiz["Tebak Bendera\n(1 Baris 3-4 thn / 2x2 5-7 thn)"]
    Levels --> Memory["Kartu Memori D-Pad"]
    World --> Daily["Pesawat Petualang\n(Daily Review)"]
    World --> Passport["Paspor Stempel 16:9"]

    World -.->|"D-Pad Atas -> Ikon Gembok"| Gate["TV Parental Gate\n(Hitung D-Pad / Tahan OK 3 dtk)"]
    Gate -->|"Lolos"| ParentTV["Menu Orang Tua di TV\n(Ganti Bahasa, Profil, Laporan, QR)"]
    ParentTV -->|"Hubungkan Akun"| QR["Layar QR Code + Kode K7M4-P2\n(Polling /auth/device/token)"]
    QR -.->|"Scan via Kamera HP"| PhonePair["HP Orang Tua: /pair\nLogin -> Approve TV -> Selesai!"]
```

---

## 8. Anggaran Performa Android TV & Strategi Pengujian

### Guardrail Performa Hardware TV Kelas Menengah (Mi TV Stick / STB Android TV)
- **Dilarang memakai `backdrop-filter: blur()`** pada overlay/modal TV (sangat berat di WebView GPU Android TV; ganti dengan latar semi-transparan solid `bg-slate-900/75`).
- **Hanya animasikan properti GPU** (`transform`, `opacity`); hindari animasi `box-shadow`, `width`, atau `height`.
- **Target Metrik**:
  - Respons perpindahan fokus D-Pad: **`< 16ms`** (stabil **60 fps**).
  - Latensi tekan OK → suara: **`< 80ms`** (setelah preload level).
  - Penggunaan memori WebView stabil di bawah **`250 MB`** selama sesi 30 menit.

### Strategi Pengujian
1. **Unit & Component Tests (`Vitest` + `React Testing Library`)**:
   - Menguji `audioManager.playSequence()` (pembatalan antrean bilingual saat fokus berpindah cepat), `TvParentalGate` (blokir jawaban salah), `useT` (mode `id`, `en`, `bilingual`), dan `progressAdapter`.
2. **E2E D-Pad Tests (`Playwright`, viewport `1920×1080` & `1280×720`)**:
   - **Tanpa klik mouse sama sekali (`page.keyboard.press` saja!)**: menavigasi seluruh alur utama dari Layar Pembuka → Pilih Benua → Jelajah Bendera (verifikasi teks ID & EN) → Main Tebak Bendera dengan `ArrowRight` + `Enter` → Cek Paspor → Buka & verifikasi Parental Gate → Uji alur QR Pairing.
3. **Device Test di Android TV**:
   - Uji coba APK debug di **Android TV Emulator (API 33/34)** dan perangkat Android TV fisik untuk memastikan tombol `Back` remote, banner Home Screen, *overscan*, dan audio WebView berjalan sempurna.
