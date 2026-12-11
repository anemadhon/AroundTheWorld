# Desain Produk & Pedagogi Pembelajaran (Android TV, Usia 3–7 Tahun, Bilingual ID/EN)

Dokumen ini menjelaskan prinsip edukasi, pola interaksi ruang keluarga di **Android TV**, metode pembelajaran **bilingual (Indonesia & Inggris)**, struktur kurikulum 195 negara, dan mekanika permainan ramah anak usia **3–7 tahun**.

---

## 1. Konteks Penggunaan di Android TV (Ruang Keluarga)

Bermain di **Android TV** sangat berbeda dengan tablet/HP:
1. **Jarak Pandang 2–3 Meter (*10-Foot UI*)**: Anak duduk di sofa atau karpet menonton layar lebar 16:9. Semua bendera, teks, dan indikator pilihan harus ekstra besar dan kontras.
2. **Kontrol Remote D-Pad (Bukan Sentuh)**: Interaksi menggunakan tombol **Atas, Bawah, Kiri, Kanan, OK/Tengah, dan Back** (plus tombol angka `1–4` sebagai pintasan opsional).
3. **Pengalaman *Co-Play* (Anak + Orang Tua / Kakak)**:
   - Untuk usia **3–4 tahun**, sering kali orang tua yang memegang remote (atau anak menekan Kiri/Kanan + OK dengan bimbingan), sementara anak menunjuk ke TV atau menyebut nomor/posisi (*"Yang kiri!"* / *"Nomor 2!"*).
   - Untuk usia **5–7 tahun**, anak umumnya sudah mahir menggerakkan D-Pad sendiri di layar TV.

### Segmentasi Kesulitan Adaptif

| Aspek | Mode Penjelajah Kecil (`age_group: "3-4"`) | Mode Petualang Muda (`age_group: "5-7"`) |
| :--- | :--- | :--- |
| **Tata Letak Pilihan Kuis** | **1 baris horizontal** (2–3 bendera besar → cukup tekan Kiri/Kanan + OK) | **Grid 2×2** (3–4 bendera → navigasi Atas/Bawah/Kiri/Kanan + OK) |
| **Label Bantuan Co-Play** | Badge angka besar `1`, `2`, `3` di sudut kartu (bisa ditekan via angka remote atau disebut anak) | Opsional (dapat dinyalakan/dimatikan di pengaturan) |
| **Kemampuan Membaca** | 100% Audio + Ikon besar + Fokus glow mencolok | Audio + Teks nama negara besar huruf bulat (*rounded*) |
| **Distraktor (Pengecoh)** | Bendera dengan warna & bentuk sangat kontras | Bertahap memunculkan bendera mirip (misal Indonesia vs Polandia) |
| **Ukuran Kartu Memori** | 2×2 (4 kartu / 2 pasang) | 3×2 (6 kartu) hingga 4×2 (8 kartu) |
| **Durasi Sesi Ideal** | 3–5 menit (4–5 soal per ronde) | 5–10 menit (6–8 soal per ronde) |

---

## 2. Desain Pembelajaran Bilingual (Indonesia & Inggris)

Setiap profil anak dapat memilih salah satu dari **3 mode bahasa** (dan bisa diganti cepat dari menu pengaturan atau tombol bahasa di layar Jelajah):

| Mode (`audio_mode`) | Tampilan Teks (`ui_locale`) | Perilaku Audio & Hafalan |
| :--- | :--- | :--- |
| **Indonesia (`id`)** | Bahasa Indonesia (`"Jepang"`) | Narator penuh Bahasa Indonesia + *mnemonic* Bahasa Indonesia |
| **English (`en`)** | Bahasa Inggris (`"Japan"`) | Narator penuh Bahasa Inggris + *mnemonic* Bahasa Inggris |
| **Bilingual (`bilingual`)** | Bahasa utama besar + bahasa kedua di bawahnya (`"Jepang"` / `"Japan"`) | **Mode Jelajah & Konfirmasi Jawaban**: melafalkan ID lalu jeda 0,6 detik lalu EN (*"Jepang... Japan!"*). **Mode Kuis**: bertanya dalam bahasa utama (`ui_locale`), lalu saat anak menjawab benar merayakan secara bilingual (*"Betul! Jepang — Japan!"*). |

> **Manfaat Pedagogis**: Anak usia 3–7 tahun berada di masa emas penyerapan kosakata (*critical period*). Mendengar pasangan suara *"Jepang — Japan"* atau *"Belanda — Netherlands"* sambil melihat visual bendera yang sama membangun asosiasi kosakata dua bahasa secara alami tanpa terasa seperti les bahasa.

---

## 3. Prinsip Agar Anak Mudah Menghafal (~195 Bendera)

### A. Pengelompokan Bertahap (*Chunking* per Benua & Pulau)
Seluruh **195 negara** (193 anggota PBB + Vatikan & Palestina) dibagi menjadi **6 Benua**, lalu dipecah menjadi **Pulau / Level kecil berisi 4–6 bendera**:

| Benua | Jumlah Negara (Est.) | Jumlah Level (4–6 bendera) | Contoh Level 1 (Familiar & Kontras Tinggi) |
| :--- | :---: | :---: | :--- |
| **Asia** | 48 | 9–10 Level | Indonesia, Jepang, Korea Selatan, Singapura, Malaysia |
| **Eropa** | 44 | 8–9 Level | Inggris, Prancis, Italia, Jerman, Swiss |
| **Amerika Utara & Tengah** | 23 | 4–5 Level | Amerika Serikat, Kanada, Meksiko, Kuba, Jamaika |
| **Amerika Selatan** | 12 | 2–3 Level | Brasil, Argentina, Kolombia, Peru, Chili |
| **Afrika** | 54 | 10–11 Level | Mesir, Afrika Selatan, Maroko, Kenya, Nigeria |
| **Oseania** | 14 | 3 Level | Australia, Selandia Baru, Fiji, Papua Nugini |

- **Urutan Cerdas**: Level awal berisi bendera yang paling unik bentuk/simbolnya. Bendera mirip (Indonesia vs Monako/Polandia, Irlandia vs Pantai Gading, Norwegia vs Islandia) dipisah dulu di awal, lalu dipertemukan di *Level Kembar* khusus usia 5–7 tahun.

### B. Asosiasi Visual & Cerita Mini (*Mnemonic Hooks* Bilingual)
Setiap bendera dilengkapi cerita singkat 1 kalimat dalam ID dan EN:
- **Jepang / Japan**:
  - ID: *"Putih bersih dengan lingkaran merah besar di tengah, seperti matahari terbit!"*
  - EN: *"Bright white with a big red circle in the middle, like the rising sun!"*
- **Indonesia**:
  - ID: *"Dua garis besar: merah di atas artinya berani, putih di bawah artinya suci!"*
  - EN: *"Two big stripes: brave red on top, and pure white on the bottom!"*
- **Kanada / Canada**:
  - ID: *"Merah-putih-merah, dengan daun maple merah di tengahnya!"*
  - EN: *"Red, white, red, with a red maple leaf right in the middle!"*
- **Swiss / Switzerland**:
  - ID: *"Merah kotak dengan tanda tambah putih seperti kotak P3K!"*
  - EN: *"A red square with a white plus sign, just like a first-aid kit!"*

### C. Pengulangan Berkala (*Adaptive Spaced Repetition*)
Tingkat penguasaan `mastery_level` (`0` sampai `5`) dicatat per negara per anak:
- `0`: Belum dilihat → `1`: Sudah dikenalkan di Jelajah → `2`: Mulai hafal (**Stempel Paspor terbuka!**) → `3`: Review 3 hari → `4`: Review 7 hari → `5`: **Master / Stempel Emas** (review 14 hari).

### D. Motivasi Positif (*Frustration-Free*)
- **Tanpa nyawa / Game Over**: Jika salah memilih dengan remote, muncul efek suara lembut *"boing"* + *"Yuk coba lagi!"* / *"Let's try again!"*, kartu yang salah sedikit meredup, dan setelah 2× salah bendera yang benar berkilau lembut sebagai petunjuk.
- **Paspor Keliling Dunia**: Koleksi stempel bendera tampil megah memenuhi layar TV seperti album foto/stiker yang bisa digeser dengan D-Pad Kiri/Kanan.

---

## 4. Mode Permainan (Dioptimalkan untuk Remote TV)

### Mode 1: Jelajah Bendera (*Explore & Listen*)
- Menampilkan 1 kartu bendera raksasa di tengah layar TV (seperti kartu flashcard bioskop).
- Kontrol D-Pad:
  - **Kiri / Kanan**: Pindah ke bendera sebelumnya / berikutnya (otomatis melafalkan nama negara saat fokus mendarat!).
  - **OK / Tengah**: Bendera berkibar + ulangi pelafalan nama negara.
  - **Bawah → Tombol Aksi**:
    1. **Cerita Bendera** (ikon lampu): memutar audio *mnemonic* visual.
    2. **Ganti Suara (ID / EN / ID+EN)**: langsung dengar pelafalan dalam bahasa lain.
    3. **Lihat di Peta**: menampilkan lokasi negara pada peta dunia 16:9.

### Mode 2: Tebak Bendera (*Listen & Pick*)
- Maskot bertanya lewat suara: *"Yang mana bendera **Jepang**?"* / *"Which flag is **Japan**?"*.
- Anak (atau orang tua) menggerakkan D-Pad ke pilihan bendera (2–3 bendera sebaris untuk usia `3–4`, atau 2×2 untuk usia `5–7`) lalu tekan **OK** (atau langsung tekan tombol angka `1–4` di remote).
- Fokus awal selalu diletakkan di posisi netral / kartu pertama dengan animasi cincin cahaya tebal agar anak mudah melacak kursor di layar TV.
- Menekan **Atas** menuju tombol speaker besar untuk mengulang suara pertanyaan kapan saja.

### Mode 3: Kartu Memori (*Memory Match*)
- Grid kartu tertutup di tengah layar TV (`2×2` untuk `3–4` thn; `3×2` atau `4×2` untuk `5–7` thn).
- Navigasi D-Pad bebas antar kartu + tekan **OK** untuk membuka.
- Setiap kartu terbuka, bendera tampil besar + langsung menyebut namanya (ID / EN / Bilingual).

### Mode 4: Pesawat Petualang (*Daily Review / Spaced Repetition*)
- Satu tombol besar di layar utama TV: otomatis merangkai 5–7 soal dari bendera yang hampir terlupa + bendera penguat percaya diri + 1 bendera baru.

### Mode 5 (Fase 1.5): Susun Bendera (*D-Pad Flag Builder*)
- Dirancang **tanpa drag-and-drop** agar 100% nyaman memakai remote TV:
  - Langkah 1: Pilih warna untuk zona 1, zona 2, dst. menggunakan palet warna (D-Pad Kiri/Kanan + OK).
  - Langkah 2 (jika bendera punya simbol): Pilih simbol yang cocok (matahari merah, daun maple, bintang, bulan sabit) dengan D-Pad + OK, lalu simbol otomatis terbang menempel ke posisi yang benar!

---

## 5. Keamanan Anak & Kontrol Orang Tua di TV

1. **Parental Gate Khusus Remote TV**:
   - Ikon menu Orang Tua diletakkan tenang di pojok kanan atas (perlu menekan D-Pad Atas dari baris navigasi utama agar tidak mudah tersentuh anak saat bermain).
   - Untuk membukanya, muncul tantangan teks (tanpa dibacakan suara): contoh *"Untuk Orang Tua: Berapa 7 + 6?"* dengan 4 pilihan angka D-Pad, ATAU menahan tombol **OK selama 3 detik**.
2. **Login & Pengaturan Tanpa Mengetik di Remote (QR Pairing)**:
   - Orang tua cukup memindai **QR Code** di layar TV menggunakan kamera HP untuk login, membuat profil anak, mengganti bahasa, atau melihat laporan mingguan.
3. **Privasi Data Minimalis**:
   - Profil anak hanya menyimpan `nickname`, `avatar_id`, `age_group`, `ui_locale`, dan `audio_mode` (tanpa foto asli, nama lengkap, atau data sensitif anak).
4. **Pengingat Waktu Nonton (*Screen Time Bedtime*)**:
   - Jika durasi harian yang disetel orang tua habis, setelah ronde saat itu selesai maskot berubah memakai topi tidur: *"Hebat sekali hari ini! Waktunya istirahat dulu ya..."*.
