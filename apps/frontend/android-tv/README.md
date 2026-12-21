# Android TV Thin WebView Shell (`apps/frontend/android-tv/`)

Pembungkus Kotlin ringan untuk menjalankan aplikasi Next.js **AroundTheWorld** secara native di **Android TV / Google TV 30 inch** (muncul resmi di Home Screen via `LEANBACK_LAUNCHER`, meneruskan tombol Remote D-Pad & angka `1–4`, serta mengizinkan *autoplay* audio tanpa blokir browser).

> **Status saat ini:** Folder ini baru berisi manifest (`AndroidManifest.xml`) sebagai cetak biru awal. Project Gradle + `MainActivity.kt` untuk build `.apk`/`.aab` dijadwalkan pada fase distribusi produksi.

## Prasyarat Service Lokal (4 Service)
1. **Shared Identity Service** (`../edtech-identity-service/`, Go) di port **`8786`** (`PAIR_BASE_URL=http://<IP_LAN>:3005/pair`).
2. **Shared Audio Service** (`../edtech-audio-service/`, Python FastAPI) di port **`8788`**.
3. **Main Service** (`services/main-service/`, Rust Axum) di port **`8787`**.
4. **Frontend** (`apps/frontend/`, Next.js) di port **`3005`** (`npm run dev -- -H 0.0.0.0 -p 3005`).

## Konfigurasi URL Target
- **Android TV Emulator**: arahkan `appUrl` ke `http://10.0.2.2:3005/tv` (langsung mengarah ke `localhost:3005` di komputer host).
- **TV Fisik di Wi-Fi rumah**: arahkan `appUrl` ke IP LAN komputer host, misalnya `http://192.168.1.15:3005/tv`.
- Semua panggilan `/api/v1/*`, `/api/v1/tts`, dan `/api/v1/auth/device/*` otomatis diteruskan oleh *rewrite proxy* di `apps/frontend/next.config.ts`, sehingga tidak perlu mengubah `NEXT_PUBLIC_API_BASE_URL` untuk akses LAN.
