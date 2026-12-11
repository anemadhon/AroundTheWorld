# Kontrak API Bersama (Frontend Android TV & Companion ↔ Backend Rust)

Dokumen ini menjadi *Single Source of Truth* untuk komunikasi HTTP/JSON antara aplikasi Frontend (**Next.js — Android TV 10-Foot UI & Companion Web**) dan layanan Backend (**Rust / Axum**).

---

## 1. Konvensi Umum

- **Base URL**:
  - Development: `http://localhost:8080/api/v1`
  - Production: `https://api.aroundtheworld.app/api/v1`
- **Content-Type**: `application/json; charset=utf-8`
- **Format Tanggal/Waktu**: ISO-8601 UTC (`2026-12-09T13:45:00Z`)
- **Identitas**: UUID v7 (untuk *parent*, *child profile*, *session*) dan kode ISO 3166-1 alpha-2 huruf besar untuk negara (`"ID"`, `"JP"`, `"BR"`).
- **Header Umum**:
  - `Authorization: Bearer <access_token>` (wajib untuk endpoint terautentikasi)
  - `Accept-Language: id | en` (default: `id`)
  - `X-Client-Platform: android-tv | web-companion` (opsional untuk telemetri & adaptasi token)
  - `If-None-Match: "<etag>"` (didukung pada endpoint katalog bendera & kurikulum)

### Format Respons Sukses
```json
{
  "data": { ... },
  "meta": {
    "request_id": "req_01950a...",
    "version": "1.0"
  }
}
```

### Format Respons Error
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Field audio_mode harus bernilai 'id', 'en', atau 'bilingual'",
    "details": [
      { "field": "audio_mode", "reason": "invalid_enum" }
    ]
  },
  "meta": {
    "request_id": "req_01950a..."
  }
}
```

### Kode Error Standar
| HTTP Status | `error.code` | Keterangan |
| :---: | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Payload atau query parameter tidak valid |
| `400` | `AUTHORIZATION_PENDING` | TV polling *device pairing*: orang tua belum menyetujui di HP |
| `400` | `DEVICE_CODE_EXPIRED` | Kode QR/pairing TV sudah kedaluwarsa (TTL 10 menit) |
| `401` | `UNAUTHORIZED` | Token hilang, tidak valid, atau kedaluwarsa |
| `403` | `FORBIDDEN` | Profil anak bukan milik akun orang tua ini |
| `404` | `NOT_FOUND` | Sumber daya (negara, level, profil, kode pairing) tidak ditemukan |
| `409` | `CONFLICT` | Email sudah terdaftar atau kode pairing sudah terpakai |
| `429` | `RATE_LIMITED` | Terlalu banyak permintaan / polling terlalu cepat |
| `500` | `INTERNAL_ERROR` | Kesalahan server internal |

---

## 2. Endpoint Health Check (Tanpa Prefix `/api/v1`)

| Method | Path | Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/health/live` | Liveness probe (aplikasi Rust hidup) |
| `GET` | `/health/ready` | Readiness probe (cek koneksi PostgreSQL & cache katalog terisi) |

---

## 3. Autentikasi Orang Tua & TV QR Device Pairing (`/api/v1/auth`)

Mengetik email & password memakai remote Android TV tidak nyaman. Oleh karena itu autentikasi mendukung **2 jalur**:
1. **Standard Login/Register (di HP Companion `/pair` atau web)**: email & password.
2. **TV Device Pairing / QR Login (RFC 8628-inspired)**: Android TV menampilkan QR Code + kode 6 karakter → Orang tua scan dari HP → Login/Daftar di HP → Menyetujui TV → Android TV otomatis menerima token!

> **Guest Mode di TV**: Anak tetap bisa langsung bermain di Android TV tanpa login; progres disimpan di IndexedDB dan bisa disinkronkan setelah orang tua menautkan TV lewat QR.

| Method | Path | Auth | Deskripsi |
| :--- | :--- | :---: | :--- |
| `POST` | `/auth/register` | Publik | Daftar akun orang tua baru (dari Companion Web/HP) |
| `POST` | `/auth/login` | Publik | Login orang tua (dari Companion Web/HP) |
| `POST` | `/auth/refresh` | Cookie / Body | Memperbarui `access_token` (TV WebView dapat mengirim `refresh_token` via body/cookie) |
| `POST` | `/auth/logout` | Bearer | Mencabut refresh token aktif |
| `GET` | `/auth/me` | Bearer | Info akun orang tua & daftar profil anak |
| `POST` | `/auth/device/code` | Publik | **(Android TV)** Meminta `device_code`, `user_code` (6 huruf/angka), & URL QR pairing |
| `POST` | `/auth/device/approve` | Bearer | **(HP Orang Tua)** Menyetujui `user_code` hasil scan QR agar TV terhubung ke akun |
| `POST` | `/auth/device/token` | Publik | **(Android TV)** Polling status pairing setiap `interval` detik hingga mendapat token |

### Alur TV QR Device Pairing

#### 1) Android TV meminta kode: `POST /api/v1/auth/device/code`
**Request:**
```json
{
  "device_name": "Living Room Android TV"
}
```
**Response `201 Created`:**
```json
{
  "data": {
    "device_code": "dc_9f8a7b6c5d4e3f2a1b...",
    "user_code": "K7M4-P2",
    "verification_uri": "https://aroundtheworld.app/pair",
    "verification_uri_complete": "https://aroundtheworld.app/pair?code=K7M4-P2",
    "expires_in": 600,
    "interval_seconds": 5
  }
}
```
*(Android TV menampilkan QR Code dari `verification_uri_complete` + teks besar `K7M4-P2`.)*

#### 2) HP Orang Tua menyetujui setelah login: `POST /api/v1/auth/device/approve`
**Request (`Authorization: Bearer <parent_access_token>`):**
```json
{
  "user_code": "K7M4-P2"
}
```
**Response `200 OK`:**
```json
{
  "data": {
    "approved": true,
    "device_name": "Living Room Android TV"
  }
}
```

#### 3) Android TV polling token: `POST /api/v1/auth/device/token`
**Request:**
```json
{
  "device_code": "dc_9f8a7b6c5d4e3f2a1b..."
}
```
- Jika belum disetujui: `400 Bad Request` dengan `error.code = "AUTHORIZATION_PENDING"`.
- Jika sudah disetujui: **`200 OK`**:
```json
{
  "data": {
    "access_token": "eyJhbGciOi...",
    "refresh_token": "rt_8c7d6e...",
    "expires_in": 900,
    "parent": {
      "id": "01950b12-...",
      "email": "ibu@contoh.id",
      "preferred_locale": "id"
    }
  }
}
```

---

## 4. Manajemen Profil Anak (`/api/v1/children`)

Satu akun orang tua dapat memiliki hingga **5 profil anak** (tanpa PII sensitif). Dapat dikelola langsung dari HP Orang Tua maupun dari TV (di balik *Parental Gate*).

| Method | Path | Auth | Deskripsi |
| :--- | :--- | :---: | :--- |
| `GET` | `/children` | Bearer | Daftar semua profil anak milik orang tua |
| `POST` | `/children` | Bearer | Tambah profil anak baru |
| `PATCH` | `/children/{child_id}` | Bearer | Ubah nama panggilan, avatar, `age_group`, `ui_locale`, `audio_mode`, atau batas waktu |
| `DELETE` | `/children/{child_id}` | Bearer | Hapus profil anak beserta progresnya |
| `POST` | `/children/{child_id}/sync-guest` | Bearer | Sinkronisasi progres awal dari Guest Mode TV |

### Contoh: `POST /api/v1/children`
**Request:**
```json
{
  "nickname": "Alya",
  "avatar_id": "explorer_cat",
  "age_group": "3-4",
  "ui_locale": "id",
  "audio_mode": "bilingual",
  "show_coplay_numbers": true,
  "daily_limit_minutes": 15
}
```
- `ui_locale`: `"id"` | `"en"` (bahasa utama antarmuka & soal kuis)
- `audio_mode`: `"id"` | `"en"` | `"bilingual"` (mode `"bilingual"` memutar bahasa utama diikuti bahasa kedua pada Jelajah & konfirmasi jawaban benar)
- `show_coplay_numbers`: menampilkan badge angka besar `1, 2, 3, 4` di pilihan bendera TV untuk bermain bersama orang tua

**Response `201 Created`:**
```json
{
  "data": {
    "id": "01950b44-...",
    "nickname": "Alya",
    "avatar_id": "explorer_cat",
    "age_group": "3-4",
    "ui_locale": "id",
    "audio_mode": "bilingual",
    "show_coplay_numbers": true,
    "daily_limit_minutes": 15,
    "total_stars": 0,
    "mastered_flags_count": 0,
    "created_at": "2026-12-09T13:50:00Z"
  }
}
```

---

## 5. Katalog Bendera & Kurikulum Dunia (`/api/v1/curriculum` & `/api/v1/flags`)

Endpoint ini **publik** (mendukung *Guest Mode* langsung di TV) dan menggunakan header `ETag` / `Cache-Control`. Semua teks dan tautan audio dikembalikan lengkap dalam **kedua bahasa (`id` dan `en`)** sehingga pergantian bahasa di layar TV terjadi instan (**0ms**) tanpa perlu fetch ulang!

| Method | Path | Auth | Deskripsi |
| :--- | :--- | :---: | :--- |
| `GET` | `/curriculum/continents` | Opsional | Daftar 6 benua bilingual beserta jumlah negara & progres anak |
| `GET` | `/curriculum/continents/{continent_slug}/levels` | Opsional | Daftar level (4–6 bendera per level) dalam satu benua |
| `GET` | `/flags` | Opsional | Daftar bendera bilingual (filter opsional: `continent`, `level_id`, `color`, `search`) |
| `GET` | `/flags/{iso2}` | Opsional | Detail lengkap 1 bendera bilingual (ID & EN audio, *mnemonic*, peta, *builder config*) |
| `GET` | `/curriculum/bundle-manifest` | Publik | Manifest versi aset (SVG + Audio ID/EN URLs per benua) untuk prefetch/cache lokal TV |

### Contoh: `GET /api/v1/flags/JP`
**Response `200 OK`:**
```json
{
  "data": {
    "iso2": "JP",
    "continent_slug": "asia",
    "level_id": "asia-lv-1",
    "name": {
      "id": "Jepang",
      "en": "Japan"
    },
    "capital": {
      "id": "Tokyo",
      "en": "Tokyo"
    },
    "difficulty_tier": 1,
    "aspect_ratio": "3:2",
    "assets": {
      "flag_svg_url": "https://cdn.aroundtheworld.app/flags/svg/jp.svg",
      "audio": {
        "id": {
          "name_url": "https://cdn.aroundtheworld.app/audio/id/name/jp.mp3",
          "mnemonic_url": "https://cdn.aroundtheworld.app/audio/id/mnemonic/jp.mp3"
        },
        "en": {
          "name_url": "https://cdn.aroundtheworld.app/audio/en/name/jp.mp3",
          "mnemonic_url": "https://cdn.aroundtheworld.app/audio/en/mnemonic/jp.mp3"
        }
      }
    },
    "visual_profile": {
      "primary_colors": ["white", "red"],
      "pattern": "center_circle",
      "symbols": ["sun_circle"],
      "similar_iso2": ["BD", "PW"]
    },
    "child_friendly": {
      "mnemonic": {
        "id": "Putih bersih dengan lingkaran merah besar di tengah seperti matahari terbit!",
        "en": "Bright white with a big red circle in the middle like the rising sun!"
      },
      "fun_fact": {
        "id": "Di Jepang ada kereta cepat bernama Shinkansen dan bunga sakura warna pink!",
        "en": "Japan has super fast bullet trains and pretty pink cherry blossoms!"
      },
      "map_coordinates": {
        "lat": 36.2048,
        "lng": 138.2529
      }
    },
    "builder_config": {
      "supported": true,
      "template": "solid_plus_center_symbol",
      "zones": [
        { "zone_id": "bg", "correct_color": "#FFFFFF" }
      ],
      "symbol_slot": {
        "correct_symbol_id": "circle_red",
        "choices": ["circle_red", "star_yellow", "maple_leaf_red", "crescent_white"]
      }
    }
  }
}
```

---

## 6. Sesi Belajar, Kuis, & Progres Anak (`/api/v1/children/{child_id}/...`)

| Method | Path | Auth | Deskripsi |
| :--- | :--- | :---: | :--- |
| `POST` | `/children/{child_id}/explore/{iso2}` | Bearer | Menandai bendera sudah dieksplorasi (`mastery_level` 0 → 1) |
| `POST` | `/children/{child_id}/sessions` | Bearer | Membuat sesi permainan baru (`listen_pick`, `memory_match`, `daily_review`, `flag_builder`) |
| `POST` | `/children/{child_id}/sessions/{session_id}/attempts` | Bearer | Mengirim hasil 1 soal/ronde & memperbarui *mastery* secara real-time |
| `POST` | `/children/{child_id}/sessions/{session_id}/complete` | Bearer | Menutup sesi, menghitung total bintang, membuka stempel paspor baru |

### Contoh: `POST /api/v1/children/{child_id}/sessions`
**Request:**
```json
{
  "mode": "listen_pick",
  "scope": {
    "type": "level",
    "level_id": "asia-lv-1"
  }
}
```
**Response `201 Created`:**
```json
{
  "data": {
    "session_id": "01950c01-...",
    "mode": "listen_pick",
    "age_group": "3-4",
    "ui_locale": "id",
    "audio_mode": "bilingual",
    "layout_hint": "single_row",
    "questions": [
      {
        "question_index": 0,
        "target_iso2": "JP",
        "target_name": {
          "id": "Jepang",
          "en": "Japan"
        },
        "prompt_audio_sequence": [
          "https://cdn.aroundtheworld.app/audio/id/prompt/which_flag.mp3",
          "https://cdn.aroundtheworld.app/audio/id/name/jp.mp3"
        ],
        "celebration_audio_sequence": [
          "https://cdn.aroundtheworld.app/audio/id/name/jp.mp3",
          "https://cdn.aroundtheworld.app/audio/en/name/jp.mp3"
        ],
        "options": [
          { "iso2": "JP", "flag_svg_url": "https://cdn.aroundtheworld.app/flags/svg/jp.svg" },
          { "iso2": "BR", "flag_svg_url": "https://cdn.aroundtheworld.app/flags/svg/br.svg" }
        ]
      }
    ]
  }
}
```
*(Perhatikan: `layout_hint` bernilai `"single_row"` untuk 2–3 opsi dan `"grid_2x2"` untuk 4 opsi agar TV langsung menata navigasi D-Pad yang paling mudah untuk anak; `celebration_audio_sequence` berisi 2 klip saat `audio_mode == "bilingual"`.)*

### Contoh: `POST /api/v1/children/{child_id}/sessions/{session_id}/attempts`
**Request:**
```json
{
  "question_index": 0,
  "target_iso2": "JP",
  "selected_iso2": "JP",
  "wrong_attempts_before_correct": 0,
  "hint_used": false,
  "response_time_ms": 3100
}
```
**Response `200 OK`:**
```json
{
  "data": {
    "is_correct": true,
    "stars_earned": 3,
    "flag_progress": {
      "iso2": "JP",
      "previous_mastery": 1,
      "new_mastery": 2,
      "stamp_unlocked": true,
      "next_review_at": "2026-12-10T13:55:00Z"
    }
  }
}
```

---

## 7. Paspor Anak & Dashboard Orang Tua

| Method | Path | Auth | Deskripsi |
| :--- | :--- | :---: | :--- |
| `GET` | `/children/{child_id}/passport` | Bearer | Koleksi stempel bendera per benua, total bintang, & lencana pencapaian |
| `GET` | `/children/{child_id}/parent-report` | Bearer | Ringkasan mingguan untuk orang tua (dapat dibuka di HP maupun di TV via Parental Gate) |
