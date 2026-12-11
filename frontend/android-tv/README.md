# Android TV Thin WebView Shell (`frontend/android-tv/`)

Pembungkus Kotlin ringan untuk menjalankan aplikasi Next.js **AroundTheWorld** secara native di **Android TV / Google TV 30 inch** (muncul resmi di Home Screen via `LEANBACK_LAUNCHER`, meneruskan tombol Remote D-Pad & angka `1–4`, serta mengizinkan *autoplay* audio tanpa blokir browser).

## Cara Menjalankan di Android TV / Emulator
1. Jalankan Backend Rust (`cargo run` di `backend/`, port `8080`) dan Frontend Next.js (`npm run dev` di `frontend/`, port `3000`).
2. Untuk **Android TV Emulator**: `appUrl` default `http://10.0.2.2:3000/tv` langsung mengarah ke `localhost:3000` di Mac-mu.
3. Untuk **TV Fisik 30 inch di Wi-Fi rumah**: ubah `appUrl` di `MainActivity.kt` ke IP LAN Mac-mu (misal `http://192.168.1.15:3000/tv`) dan `NEXT_PUBLIC_API_BASE_URL` di `frontend/.env.local` ke `http://192.168.1.15:8080/api/v1`.
