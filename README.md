# KisahStudio

Studio produksi video storytelling YouTube berbasis AI untuk membuat naskah multi-bahasa, ilustrasi visual sinematik unik di setiap adegan, sulih suara otomatis, musik latar bebas hak cipta, watermark channel kustom, hingga ekspor video dan metadata SEO siap monetisasi.

---

## Fitur Utama

### 1. Pembuat Cerita & Storyboard Dinamis
- **Format Rasio Ganda:** Mendukung **16:9 Landscape** (dokumenter/video panjang) dan **9:16 Vertical** (YouTube Shorts).
- **Kontrol Durasi & Tempo Adegan:** Atur durasi target mulai dari **0,5 hingga 15 menit**, dengan pilihan jumlah adegan **Otomatis** (pergantian visual setiap ±5–9 detik agar tidak monoton) atau **Manual** hingga 30 adegan.
- **Multi-Bahasa:** Mendukung narasi, judul bab, dan metadata SEO dalam Bahasa Indonesia, English, 日本語, Español, العربية, Français, dan Deutsch.

### 2. Visual Sinematik, Animasi & Efek Atmosfer
- **16 Gaya Visual Sinematik:** Mulai dari *Dokumenter Sejarah Sinematik*, *Arsip Kerajaan Nusantara Epik*, *Lukisan Minyak Mitologi Klasik*, *Noir Dokumenter Klasik*, *Mitologi Nordik & Musim Dingin Epik*, *Jalur Sutra*, *Renaisans Chiaroscuro*, *Diorama Miniatur 3D*, hingga *Cyberpunk & Futuristik Distopia*.
- **8 Latar Sinematik Bawaan:** Nusantara, Mitologi Yunani, Mesir Kuno, Feodal Jepang, Kosmos & Sains, Ekspedisi Samudra, Nordik & Aurora, serta Perpustakaan & Arsip Kuno.
- **Ilustrasi Unik Per Adegan:** Setiap adegan dibuatkan artwork SVG berlapis tersendiri sesuai isi narasi dan sudut pengambilan gambar yang berbeda-beda, dengan antrean bertahap dan pengulangan otomatis jika server AI sedang sibuk.
- **Gerak Kamera & Transisi:** Mendukung `zoom-in`, `zoom-out`, `pan-left`, `pan-right`, `drift-diagonal`, `tilt-up`, dan `pulse-beat`, dilengkapi transisi *crossfade* antar adegan dan kartu judul bab beranimasi.
- **Efek Atmosfer:** `sunbeams`, `embers`, `mist`, `stars`, `rain` (hujan & kilat halus), `snow`, dan `light-leak`.

### 3. Sulih Suara & Musik Latar Bebas Hak Cipta
- **Sulih Suara AI Multi-Karakter:** Pilihan suara narator (`Charon`, `Kore`, `Fenrir`, `Puck`, `Zephyr`) dengan normalisasi teks otomatis, pemecahan naskah panjang, retry otomatis + fallback model saat beban server tinggi (`503`) atau batas kuota sementara (`429`), pengulangan khusus adegan yang gagal, serta kualitas audio WAV siap putar per adegan.
- **Musik Latar Sintesis Orisinal:** Audio ambient prosedural berbasis Web Audio API (`ancient-mystic`, `epic-orchestral`, `deep-cosmos`, `gentle-history`, atau tanpa musik) yang aman dari klaim hak cipta.

### 4. Studio Watermark & Sinkronisasi YouTube
- **Mode Teks & Logo Gambar:** Tampilkan nama/handle channel atau unggah logo kustom dengan pengaturan posisi, ukuran, dan transparansi di seluruh frame video.
- **Sinkron dari YouTube:** Kolom **Ambil Logo & Handle Channel YouTube (Tanpa OAuth)** selalu tersedia di bagian atas Studio Watermark—cukup masukkan `@handle` atau URL channel YouTube Anda tanpa perlu popup OAuth tambahan (opsi sinkron via OAuth `youtube.readonly` tetap tersedia sebagai alternatif sekunder).
- **Preset Tersimpan:** Simpan konfigurasi watermark favorit ke akun cloud Anda.

### 5. Kesiapan Monetisasi, Ekspor & Integrasi Google
- **Ekspor Produksi Lengkap:** Render video `.webm` langsung di browser melalui Canvas + MediaRecorder, unduh subtitle `.srt`, unduh thumbnail `.png`, dan salin deskripsi + timestamp chapter + tag SEO.
- **Cloud Persistence (Firebase):** Simpan proyek seri storytelling, adegan, dan preset watermark per akun Google menggunakan Firebase Authentication dan Cloud Firestore.
- **Integrasi Google Workspace & YouTube:**
  - **Google Docs & Sheets:** Impor naskah atau jadwal episode dari dokumen/spreadsheet.
  - **Google Drive:** Simpan proyek dan hasil video ke Google Drive.
  - **Google Calendar:** Jadwalkan tanggal rilis episode.
  - **YouTube:** Unggah video beserta judul, deskripsi, dan tag SEO langsung ke channel Anda.

### 6. Halaman Login Awal (Login Sekali Saja), Kontrol Akses & Monitor Kuota Gemini
- **Halaman Pembuka Login Google:** Saat pertama kali dibuka, aplikasi menampilkan halaman login terlebih dahulu. Sesi login tersimpan persisten di browser (`browserLocalPersistence`) sehingga pengguna cukup masuk satu kali dan langsung diarahkan ke studio pada kunjungan berikutnya.
- **Wajib Login Google Terverifikasi:** Seluruh endpoint Gemini AI di server memverifikasi Firebase ID Token pengguna sebelum memproses permintaan.
- **Daftar Izin Email & Rate Limit Per Email:** Pemilik dapat menambahkan, mengedit catatan peran, serta mengatur batas **rate limit per jam (5–1000 req/jam)** untuk masing-masing email Google yang terdaftar melalui panel **Kontrol Akses AI** di tab **Integrasi**.
- **Monitor Sisa Limit Kuota Gemini Real-Time & Ketahanan Gangguan:** Bilah status di tab **Studio** dan panel **Monitor Kuota & Rate Limit Gemini** menampilkan sisa kuota per jam akun Anda, hitung mundur reset jendela waktu, status kesehatan API Gemini (`Normal`, `Cooldown 429`, atau `Model Sibuk 503`), serta statistik pemakaian global pemilik (RPM 1 menit, total permintaan hari ini per fitur, konsumsi token, dan pemakaian aktif tiap email terdaftar). Jika terjadi error `503` (beban tinggi sementara) atau batas kuota harian/per-menit (`429`), server otomatis beralih ke model cadangan (`gemini-3.1-flash-lite` untuk teks/visual dan `gemini-3.8-flash-tts` untuk audio) serta mengembalikan kuota per jam pengguna jika permintaan tetap gagal. Seluruh endpoint `/api/*` dijamin selalu merespons JSON terstruktur, dan klien otomatis mencoba ulang ketika container preview sedang melakukan startup (`Starting Server...`) serta mendeteksi pengalihan cookie preview atau URL statis.

### 7. Antarmuka Dwi-Bahasa (ID / EN) & Mode Tema Tampilan
- **Pilihan Bahasa Antarmuka:** Pengguna dapat beralih secara instan antara **Bahasa Indonesia (`ID`)** dan **English (`EN`)** langsung dari halaman login maupun bilah navigasi utama.
- **Mode Tema Tampilan:** Mendukung mode **Terang (Light)**, **Gelap (Dark)**, dan **Ikuti Sistem (System)** dengan penyimpanan preferensi otomatis di browser (`localStorage`).

---

## Arsitektur & Teknologi

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Motion
- **Backend Proxy & AI Server:** Node.js, Express, `firebase-admin` (verifikasi token), `@google/genai` (Gemini 4 Hydrogen / fallback Gemini 3.1 Flash Lite & Gemini 3.8 Flash Lite TTS / fallback Gemini 3.8 Flash TTS)
- **Rendering Media Client-Side:** HTML5 Canvas 2D, Web Audio API, MediaRecorder API, IndexedDB (`mediaCache`)
- **Database & Autentikasi:** Firebase Authentication (Google Sign-In) & Cloud Firestore

---

## Struktur Direktori

```text
├── server.ts                    # Server Express + proxy Gemini AI, TTS, & avatar YouTube
├── firebase-blueprint.json      # Skema entitas & koleksi Firestore
├── firestore.rules              # Aturan keamanan akses data per pengguna
├── metadata.json                # Metadata aplikasi
├── .env.example                 # Contoh konfigurasi environment variable
└── src/
    ├── App.tsx                  # Orkestrator utama studio, storyboard, & penyimpanan cloud
    ├── constants/
    │   └── presets.ts           # 16 gaya visual, 8 latar bawaan, suara, & starter prompt
    ├── types/
    │   └── studio.ts            # Definisi tipe TypeScript proyek, adegan, & watermark
    ├── components/
    │   ├── StudioCanvas.tsx     # Preview player real-time dengan crossfade & subtitle
    │   ├── WatermarkStudio.tsx  # Editor watermark + Sinkron Logo dari YouTube
    │   ├── MonetizationPanel.tsx# Checklist monetisasi, ekspor .srt, thumbnail, & SEO
    │   ├── IntegrationsHub.tsx  # Koneksi Google Workspace & YouTube
    │   ├── AccessControlPanel.tsx# Manajemen daftar izin email & edit rate limit per email
    │   ├── GeminiQuotaMonitor.tsx# Monitor sisa kuota AI, reset timer, RPM & token Gemini
    │   ├── LoginGate.tsx        # Halaman login awal persisten & gerbang izin akses
    │   ├── PreferencesControls.tsx# Pengalih bahasa antarmuka (ID/EN) & tema tampilan
    │   ├── ProjectsView.tsx     # Manajemen daftar proyek tersimpan
    │   ├── ConfirmActionModal.tsx
    │   └── ErrorBoundary.tsx
    ├── contexts/
    │   └── AppPreferencesContext.tsx # State bahasa UI, mode tema, & kamus terjemahan
    └── lib/
        ├── videoRenderer.ts     # Renderer Canvas 2D, efek atmosfer, kartu bab, & ekspor WebM
        ├── ambientAudio.ts      # Generator musik latar sintesis bebas hak cipta
        ├── firebase.ts          # Inisialisasi Firebase, mode login bertingkat, & helper error
        ├── googleApis.ts        # Klien API Drive, Docs, Sheets, Calendar, & YouTube
        └── mediaCache.ts        # Cache audio/visual lokal di IndexedDB
```

---

## Instalasi & Menjalankan Secara Lokal

### Prasyarat
- **Node.js** versi 20 atau lebih baru
- **API Key Gemini** (`GEMINI_API_KEY`)
- Proyek **Firebase / Google Cloud** (opsional jika ingin mengaktifkan penyimpanan cloud & integrasi Google Workspace/YouTube)

### Langkah Menjalankan

1. **Clone repositori dan masuk ke direktori proyek:**
   ```bash
   git clone <url-repositori-anda>
   cd kisahstudio
   ```

2. **Pasang dependensi:**
   ```bash
   npm install
   ```

3. **Siapkan file `.env`:**
   Salin `.env.example` menjadi `.env`, lalu isi variabel yang diperlukan:
   ```env
   GEMINI_API_KEY="MASUKKAN_GEMINI_API_KEY_ANDA"
   APP_URL="http://localhost:3000"
   ALLOWED_EMAILS=""
   ```

4. **Jalankan mode pengembangan (port 3000):**
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000` di browser.

5. **Build & jalankan versi produksi:**
   ```bash
   npm run build
   npm start
   ```

### Perintah Tambahan
- `npm run lint` — Menjalankan pengecekan tipe TypeScript (`tsc --noEmit`).
- `npx eslint firestore.rules` — Memvalidasi aturan keamanan Firestore.

---

## Endpoint API Server

| Method | Endpoint | Fungsi |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Memeriksa status server dan ketersediaan `GEMINI_API_KEY`. |
| `GET` | `/api/access/status` | Memeriksa status izin akses AI, rate limit akun, serta ringkasan kuota untuk pengguna yang sedang login. |
| `GET` | `/api/quota/status` | Mengambil sisa kuota per jam, hitung mundur reset, kesehatan API Gemini, serta statistik RPM/token/pemakaian per email *(khusus pemilik)*. |
| `POST` | `/api/story/generate` | Membuat judul, metadata SEO YouTube, serta daftar adegan lengkap dengan durasi, gerak kamera, dan efek atmosfer *(dilindungi allowlist & rate limit)*. |
| `POST` | `/api/scene/svg` | Menghasilkan ilustrasi SVG sinematik unik per adegan sesuai gaya visual dan narasi *(dilindungi allowlist & rate limit)*. |
| `POST` | `/api/scene/rewrite` | Menyusun ulang atau menerjemahkan narasi satu adegan dengan gaya bahasa dokumenter *(dilindungi allowlist & rate limit)*. |
| `POST` | `/api/scene/tts` | Menghasilkan audio sulih suara (WAV/base64) menggunakan model Gemini TTS *(dilindungi allowlist & rate limit)*. |
| `GET` | `/api/youtube/avatar` | Mengambil gambar profil channel YouTube dari host resmi CDN YouTube agar aman dirender pada `<canvas>` tanpa kendala CORS *(dilindungi allowlist)*. |
| `POST` | `/api/youtube/lookup` | Mengambil nama, handle, dan avatar logo channel YouTube publik berdasarkan `@handle` atau tautan channel tanpa memerlukan izin OAuth tambahan *(dilindungi allowlist & validasi host resmi YouTube)*. |

---

## Catatan Keamanan & OAuth Google

- **Kerahasiaan API Key:** `GEMINI_API_KEY` hanya dipakai di sisi server (`server.ts`) dan tidak pernah diekspos ke kode frontend.
- **Perlindungan Kuota & Allowlist:** Seluruh endpoint AI dan proxy avatar mewajibkan `Authorization: Bearer <Firebase ID Token>` dengan email terverifikasi yang cocok dengan pemilik studio, daftar `ALLOWED_EMAILS`, atau koleksi `allowedUsers` di Firestore.
- **Login Bertingkat:** Tombol masuk utama menggunakan autentikasi dasar Google/Firebase untuk akses database pribadi (Firestore), sementara izin sensitif seperti Google Drive, Docs, Sheets, Calendar, dan YouTube diminta secara terpisah melalui hub integrasi.
- **Status Uji OAuth (Testing Mode):** Jika aplikasi Google Cloud Anda masih berada pada mode *Testing*, pastikan akun Google pengguna telah ditambahkan ke daftar **Test Users** di Google Cloud Console → *OAuth consent screen* agar tidak terkena blokir otorisasi saat menghubungkan Workspace atau YouTube.
- **Validasi Firestore:** Akses baca/tulis pada `firestore.rules` dibatasi hanya untuk pemilik dokumen terautentikasi (`request.auth.uid == userId`), sedangkan pengelolaan `allowedUsers` dibatasi khusus untuk email admin terverifikasi tanpa membocorkan daftar email ke pengguna lain. Disarankan meninjau kembali aturan keamanan sesuai kebutuhan sebelum dipublikasikan secara luas.
