import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type UiLanguage = 'id' | 'en';
export type ThemeMode = 'dark' | 'light' | 'system';
export type ResolvedTheme = 'dark' | 'light';

const LANG_STORAGE_KEY = 'kisahstudio_ui_lang';
const THEME_STORAGE_KEY = 'kisahstudio_theme_mode';

const ID_STRINGS = {
  common: {
    close: 'Tutup',
    cancel: 'Batal',
    reloadPage: 'Muat Ulang Halaman',
    processing: 'Memproses...',
    saving: 'Menyimpan...',
    loading: 'Memuat...',
    signOut: 'Keluar',
    reset: 'Reset',
    themeLabel: 'Tema',
    themeLight: 'Terang',
    themeDark: 'Gelap',
    themeSystem: 'Sistem',
    languageLabel: 'Bahasa',
    langId: 'ID',
    langEn: 'EN',
  },
  nav: {
    studio: 'Studio',
    projects: 'Proyek',
    watermark: 'Watermark',
    integrations: 'Integrasi',
    saveProject: 'Simpan Proyek',
    signInGoogle: 'Masuk Google',
  },
  footer: {
    tagline: 'KisahStudio · Studio Storytelling YouTube 16:9 & 9:16',
    signedOut: 'Anda telah keluar dari akun Google.',
  },
  loginGate: {
    kicker: 'Studio Storytelling YouTube',
    subtitle:
      'Produksi video storytelling sinematik 16:9 & 9:16 lengkap dengan ilustrasi unik per adegan, sulih suara multi-bahasa, dan watermark channel.',
    restoringSession: 'Memulihkan sesi login tersimpan...',
    verifyingAccess: 'Memverifikasi izin akses akun...',
    benefitSession:
      'Masuk sekali dengan akun Google Anda—sesi akan tersimpan otomatis di browser.',
    benefitProtection:
      'Proyek cerita, preset watermark, dan akses AI terlindungi per akun terdaftar.',
    connecting: 'Menghubungkan...',
    signInButton: 'Masuk dengan Google',
    awaitingTitle: 'Menunggu Izin Pemilik',
    awaitingBodyPrefix: 'Akun',
    awaitingBodySuffix:
      'sudah masuk, namun belum terdaftar pada daftar izin akses aplikasi ini. Hubungi pemilik aplikasi untuk mengaktifkan akun Anda.',
    recheckAccess: 'Periksa Ulang Izin',
    switchAccount: 'Ganti Akun',
  },
  studio: {
    ownerBannerPrefix: 'Mode Pemilik Aktif',
    ownerBannerSuffix: 'Fitur AI terkunci hanya untuk email yang Anda izinkan.',
    manageAccess: 'Kelola Akses Pengguna',
    generatorTitle: 'Generator Cerita Gemini',
    starterLabel: 'Contoh Tema Sejarah & Mitologi',
    topicLabel: 'Tema atau Ide Cerita Episode',
    topicPlaceholder: 'Contoh: Kisah mitologi Norse tentang runtuhnya Asgard saat Ragnarok...',
    importedScriptReady: 'Naskah dari Google Docs/Sheets siap diadaptasi ({count} karakter).',
    narrationLangLabel: 'Bahasa Narasi',
    durationLabel: 'Durasi Video (Menit)',
    durHalf: '0.5 Menit (Shorts 30s)',
    durOne: '1 Menit (60s)',
    durTwo: '2 Menit',
    durThree: '3 Menit',
    durFive: '5 Menit',
    durEight: '8 Menit (Mid-roll)',
    durTen: '10 Menit',
    durCustomOption: 'Kustom (Menit)...',
    sceneCountLabel: 'Jumlah Adegan',
    scenesAuto: 'Otomatis (Sesuai Konten)',
    scenesUnit: 'Adegan',
    customDurLabel: 'Masukkan Durasi Kustom (0.5 – 15 Menit)',
    targetSummaryAuto: 'Adegan otomatis sesuai alur cerita',
    targetSummaryFixed: '{count} adegan',
    targetSummaryLine: 'Target: {mins} menit ({secs}s) · {scenesPart} · ~{words} kata narasi',
    visualStyleLabel: 'Gaya Visual Sinematik',
    voiceLabel: 'Suara Narator TTS',
    musicLabel: 'Musik Latar (Bebas Royalti)',
    changeBgMusic: 'Ganti Audio Latar',
    uploadBgMusic: 'Unggah Musik MP3/WAV',
    btnGeneratingStory: 'Menyusun Naskah & Adegan...',
    btnGenerateStory: 'Buat Naskah & Storyboard Otomatis',
    btnGeneratingVisuals: 'Menggambar Visual Unik Tiap Adegan...',
    btnGenerateVisuals: 'Buat Visual Unik Semua Adegan',
    btnGeneratingTtsAll: 'Membuat Sulih Suara...',
    btnGeneratingTtsProgress: 'Membuat Suara ({done}/{total})...',
    btnGenerateTtsAll: 'Hasilkan Suara Narasi Semua Adegan',
    btnGenerateTtsMissing: 'Hasilkan Suara ({count} Belum Siap)',
    btnRetryFailedTts: 'Ulangi Suara Gagal ({count})',
    sceneListTitle: 'Daftar Adegan',
    addScene: 'Tambah Adegan',
    newSceneChapter: 'Adegan {n}',
    newSceneNarration: 'Tulis narasi lanjutan cerita di sini.',
    newSceneVisualPrompt: 'Lanskap bersejarah sinematik dengan pencahayaan dramatis',
    audioReady: 'Suara Siap',
    audioPending: 'Belum Ada Suara',
    audioError: 'Gagal Suara',
    deleteSceneAria: 'Hapus adegan',
    sceneInspectorTitle: 'Penyunting Adegan {n}',
    sceneInspectorDesc:
      'Sesuaikan narasi, pilih latar sinematik, buat ilustrasi vektor AI, dan hasilkan sulih suara.',
    btnRewrite: 'Poles Narasi',
    btnVectorArt: 'Ilustrasi Vektor AI',
    btnSceneTts: 'Buat Suara TTS',
    chapterTitleLabel: 'Judul Babak (Chapter)',
    cameraMotionLabel: 'Gerak Kamera',
    atmosphereLabel: 'Efek Atmosfer',
    durationSecLabel: 'Durasi (detik)',
    narrationTextLabel: 'Teks Narasi & Subtitle Adegan',
    visualSourceLabel: 'Visual Pendukung Adegan (Klik Preset, Ilustrasi Vektor, atau Unggah)',
    uploadOwnImage: 'Unggah Gambar Sendiri',
    visualPromptLabel: 'Prompt Visual untuk Ilustrasi Vektor AI',
    sceneAudioLabel: 'Audio Narasi:',
    motions: {
      'zoom-in': 'Zoom In Halus',
      'zoom-out': 'Zoom Out Epik',
      'pan-left': 'Pan ke Kiri',
      'pan-right': 'Pan ke Kanan',
      'drift-diagonal': 'Geser Diagonal',
      'tilt-up': 'Tilt ke Atas',
      'pulse-beat': 'Detak Sinematik (Pulse)',
      static: 'Statis',
    },
    atmospheres: {
      sunbeams: 'Sinar Cahaya & Debu Emas',
      mist: 'Kabut Bergerak',
      embers: 'Bara Api Epik',
      stars: 'Bintang Berkelip',
      rain: 'Hujan Badai & Kilat',
      snow: 'Salju / Abu Melayang',
      'light-leak': 'Kilau Film Hangat',
      none: 'Tanpa Efek',
    },
  },
  canvas: {
    scenesUnit: 'Adegan',
    landscape: 'Landscape 16:9',
    portrait: 'Portrait 9:16',
    subtitleTitle: 'Aktifkan/nonaktifkan subtitle terbakar',
    subtitle: 'Subtitle',
    safeZoneTitle: 'Tampilkan batas aman UI YouTube/Shorts',
    safeZone: 'Safe Zone',
    pausePreview: 'Jeda Pratinjau',
    playVideo: 'Putar Video',
    startOver: 'Awal',
    monetizationReady: 'Watermark & audio siap monetisasi',
    exportVideo: 'Render & Ekspor Video',
  },
  projects: {
    title: 'Daftar Proyek Seri Storytelling',
    syncedHint: 'Tersinkronisasi dengan akun cloud Firestore pribadi Anda.',
    guestHint: 'Masuk dengan akun Google untuk menyimpan dan menyinkronkan proyek ke cloud.',
    newEpisode: 'Episode Baru',
    emptyTitle: 'Belum ada proyek tersimpan',
    emptyDesc:
      'Buat naskah storytelling pertama Anda di tab Studio lalu klik Simpan Proyek untuk menyimpannya di sini.',
    activeBadge: '· Aktif',
    scenesUnit: 'Adegan',
    deleteAria: 'Hapus proyek',
  },
  watermark: {
    title: 'Kustomisasi Watermark Channel',
    subtitle:
      'Lindungi orisinalitas video YouTube 16:9 & Shorts 9:16 dengan teks channel atau logo gambar Anda.',
    newPreset: 'Buat Preset Baru',
    lookupTitle: 'Ambil Logo & Handle Channel YouTube (Tanpa OAuth)',
    lookupOauthConnecting: 'Menghubungkan OAuth...',
    lookupOauthFallback: 'Atau sinkron via OAuth',
    lookupPlaceholder: 'Masukkan @handle atau tautan channel (misal: @namachannel)',
    lookupFetching: 'Mengambil...',
    lookupButton: 'Ambil Logo Channel',
    presetNameLabel: 'Nama Preset',
    watermarkTypeLabel: 'Jenis Watermark',
    modeText: 'Nama Channel',
    modeImage: 'Logo Gambar',
    channelTextLabel: 'Teks Nama / Handle Channel YouTube',
    channelTextPlaceholder: '@NamaChannelAnda',
    fontStyleLabel: 'Gaya Huruf',
    noLogoYet: 'Belum ada logo',
    uploadLogoTitle: 'Unggah Logo Channel (PNG/SVG/JPG)',
    uploadLogoHint:
      'Disarankan PNG transparan atau ambil langsung lewat @handle YouTube di atas.',
    chooseImage: 'Pilih Gambar',
    positionLabel: 'Posisi Watermark pada Frame',
    opacityLabel: 'Transparansi',
    scaleLabel: 'Skala Ukuran',
    accentColorLabel: 'Aksen Garis',
    savePreset: 'Simpan Preset Watermark',
    savedPresetsTitle: 'Preset Tersimpan',
    savedPresetsEmpty:
      'Belum ada preset cloud tersimpan. Atur watermark di sebelah kiri lalu klik Simpan Preset Watermark.',
    imageLogoLabel: 'Logo Gambar',
    deletePresetAria: 'Hapus preset',
    positions: {
      'top-left': 'Kiri Atas',
      'top-right': 'Kanan Atas',
      'bottom-left': 'Kiri Bawah',
      'bottom-right': 'Kanan Bawah',
      center: 'Tengah',
    },
    messages: {
      imageLoaded: 'Logo gambar watermark berhasil dimuat.',
      savedCloud: 'Preset watermark tersimpan ke akun cloud Anda.',
      savedLocal:
        'Preset watermark diperbarui secara lokal (masuk Google untuk menyimpan ke cloud).',
      saveFailed: 'Gagal menyimpan preset.',
      noYtChannel: 'Akun Google ini belum memiliki channel YouTube aktif.',
      syncSuccess:
        'Berhasil menyinkronkan logo & nama channel "{title}" ({handle}) dari YouTube.',
      syncFallbackErr:
        'Gagal mengambil logo via OAuth. Gunakan kolom @handle/link YouTube di bawah tanpa perlu izin OAuth.',
      lookupFailed: 'Gagal mengambil logo channel YouTube.',
      lookupSuccess:
        'Logo & nama channel "{title}" ({handle}) berhasil diambil langsung dari YouTube.',
    },
  },
  monetization: {
    title: 'Kesiapan Monetisasi YouTube & SEO',
    subtitle:
      'Pastikan konten storytelling memenuhi kebijakan orisinalitas dan transparansi YouTube Partner Program.',
    copyrightTitle: 'Visual & Audio Bebas Klaim Hak Cipta',
    copyrightDesc:
      'Visual unik per adegan, musik latar sintesis orisinal, dan sulih suara Gemini ({ready}/{total} adegan siap).',
    watermarkTitle: 'Identitas Watermark Channel Aktif',
    watermarkImageActive: 'Logo gambar channel terpasang pada seluruh frame.',
    watermarkTextActive: 'Watermark teks "{text}" aktif ({pos}).',
    originalityCheck:
      'Saya telah meninjau/menyunting naskah agar memiliki nilai edukasi dan komentar naratif orisinal (menghindari konten repetitif).',
    syntheticCheckPrefix: 'Tandai label',
    syntheticCheckLabel: 'Altered or synthetic content',
    syntheticCheckSuffix:
      'saat publikasi di YouTube Studio jika visual/suara menampilkan rekonstruksi AI realistis.',
    seoTitleLabel: 'Judul SEO YouTube',
    seoDescLabel: 'Deskripsi & Babak Video (Chapters Otomatis)',
    chaptersLabel: 'Chapters Timestamp',
    chaptersFallback: '00:00 Pembuka',
    seoTagsLabel: 'Tag SEO (pisahkan dengan koma)',
    downloadSrt: 'Unduh Subtitle .SRT',
    creatingThumb: 'Membuat...',
    downloadThumb: 'Unduh Thumbnail .PNG',
    copied: 'Disalin',
    copySeo: 'Salin Paket SEO',
  },
  access: {
    title: 'Kontrol Akses AI & Perlindungan Kuota',
    ownerSubtitle:
      'Hanya email Google yang Anda izinkan di bawah ini yang dapat memakai Gemini AI.',
    memberSubtitle: 'Status izin penggunaan fitur Gemini AI pada akun Google Anda.',
    recheck: 'Periksa Ulang Status',
    ownerStatus:
      'Masuk sebagai Pemilik Studio ({email}). Akses penuh & batas {limit} permintaan AI/jam.',
    authorizedStatus:
      'Akun Anda ({email}) terdaftar dalam daftar izin pemilik (batas {limit} permintaan AI/jam).',
    unauthorizedStatus:
      'Akun {email} belum terdaftar dalam daftar izin pemilik aplikasi.',
    emailPlaceholder: 'Email Google pengguna (misal: teman@gmail.com)',
    notePlaceholder: 'Catatan peran (opsional, misal: Editor Tim)',
    rateLimitLabel: 'Limit/Jam',
    rateLimitPlaceholder: 'Limit req/jam (5–1000)',
    allowEmailBtn: 'Izinkan Email',
    editBtn: 'Edit',
    saveEditBtn: 'Simpan',
    listHeader: 'Daftar Email yang Diizinkan ({count})',
    rateLimitHint: 'Rate limit dapat diedit per email (5–1000 req/jam)',
    usageBadge: 'Terpakai {used}/{limit} req/jam',
    limitBadge: 'Batas {limit} req/jam',
    loadingList: 'Memuat daftar izin...',
    emptyList:
      'Belum ada email tambahan. Saat ini hanya akun Anda sendiri yang dapat menggunakan Gemini AI.',
    statusActive: 'Aktif',
    statusPaused: 'Dijeda',
    removeAria: 'Hapus izin',
    messages: {
      loadErr: 'Gagal memuat daftar izin pengguna.',
      invalidEmail: 'Masukkan alamat email Google yang valid (contoh: nama@gmail.com).',
      defaultNote: 'Pengguna Terdaftar',
      addedOk: 'Email {email} berhasil ditambahkan ({limit} req/jam).',
      addErr: 'Gagal menambahkan email ke daftar izin.',
      updatedOk: 'Pengaturan untuk {email} diperbarui ({limit} req/jam).',
      updateErr: 'Gagal memperbarui batas rate limit email.',
      toggleErr: 'Gagal mengubah status akses.',
      removedOk: 'Akses untuk {email} telah dicabut.',
      removeErr: 'Gagal menghapus email dari daftar izin.',
    },
  },
  quota: {
    title: 'Monitor Kuota & Rate Limit Gemini',
    remainingLabel: 'Sisa Kuota AI Anda',
    remainingCount: '{remaining} / {limit} req/jam',
    usedCount: '{used} terpakai',
    resetIn: 'Reset {time}',
    resetReady: 'Penuh (siap pakai)',
    refreshBtn: 'Segarkan Kuota',
    healthHealthy: 'API Gemini Normal',
    healthThrottled: 'Cooldown Limit Google (429 · {sec}s)',
    healthHighDemand: 'Model Gemini Sibuk (503 · {sec}s)',
    rpmLabel: 'Traffic 1 Menit (RPM)',
    rphLabel: 'Total 1 Jam',
    todayReqLabel: 'Permintaan Hari Ini',
    todayTokenLabel: 'Token Hari Ini',
    errors429Label: 'Limit 429 Hari Ini',
    activeUsersLabel: 'User Aktif/Jam',
    breakdownLabel:
      'Hari ini: Naskah {story} · Visual {svg} · Poles {rewrite} · Suara {tts}',
    manageLimitsBtn: 'Atur Akses & Rate Limit',
  },
  integrations: {
    connectTitle: 'Hubungkan Google Workspace & YouTube',
    connectDesc:
      'Pilih tingkat izin untuk menghubungkan Google Drive, Docs, Sheets, Calendar, atau langsung sekaligus dengan upload draf ke YouTube Studio.',
    btnWorkspace: 'Sign in with Google (Workspace)',
    btnWorkspaceYt: 'Hubungkan Workspace + YouTube',
    oauthHelpTitle: 'Jika muncul "Akses diblokir: Error Otorisasi":',
    oauthHelp1:
      'Buka Google Cloud Console (project copper-summer-wpthm) → OAuth consent screen → Audience, lalu tambahkan email Google Anda ke daftar Test users.',
    oauthHelp2:
      'Jika memakai mode YouTube, aktifkan YouTube Data API v3 dan pastikan semua API Workspace aktif di Google Cloud Console.',
    oauthHelp3:
      'Di Firebase Console → Authentication → Settings → Authorized domains, pastikan domain preview aplikasi ini terdaftar.',
    ytTitle: 'YouTube Channel & Upload',
    ytReadyDesc: 'Siap mengunggah draf video beserta metadata SEO',
    openYtStudio: 'Buka Studio',
    privacyLabel: 'Status Privasi Awal',
    privacyPrivate: 'Private (Draf Aman)',
    privacyUnlisted: 'Unlisted (Tinjau Tim)',
    grantYtBtn: 'Berikan Izin YouTube',
    uploadYtBtn: 'Upload Draf ke YouTube',
    driveTitle: 'Google Drive',
    driveDesc: 'Simpan video hasil render, subtitle .srt, thumbnail, atau ambil gambar aset.',
    refreshDriveAria: 'Muat ulang file Drive',
    saveBundleDriveBtn: 'Simpan Paket Video (.webm + .srt + .png) ke Google Drive',
    useInScene: 'Pakai di Adegan',
    importScript: 'Impor Naskah',
    loadTopics: 'Muat Topik',
    docsTitle: 'Impor Naskah dari Google Docs',
    docsDesc: 'Tempel tautan atau ID Google Docs untuk diubah Gemini menjadi storyboard adegan.',
    docsPlaceholder: 'https://docs.google.com/document/d/... atau Document ID',
    importDocsBtn: 'Impor Docs',
    sheetsCalTitle: 'Antrean Topik Google Sheets & Google Calendar',
    sheetsCalDesc:
      'Tarik daftar ide episode dari Sheets dan jadwalkan tanggal rilis ke Calendar.',
    sheetsPlaceholder: 'https://docs.google.com/spreadsheets/d/... atau Sheet ID',
    readSheetsBtn: 'Baca Sheets',
    untitledTopic: 'Topik Tanpa Judul',
    useTopic: 'Gunakan Topik',
    scheduleTitle: 'Jadwalkan Rilis Episode ke Google Calendar',
    scheduleBtn: 'Jadwalkan Rilis',
    dialogs: {
      driveTitle: 'Simpan Paket Video ke Google Drive?',
      driveDesc:
        'Aplikasi akan merender video lengkap beserta file subtitle .srt dan thumbnail .png, lalu mengunggahnya ke Google Drive Anda.',
      driveConfirm: 'Render & Simpan ke Drive',
      ytTitle: 'Unggah Video ke Channel YouTube?',
      ytDesc:
        'Video akan dirender dan diunggah ke channel YouTube Anda dengan status privasi terpilih sehingga Anda tetap dapat memeriksanya di YouTube Studio sebelum dipublikasikan.',
      ytConfirm: 'Render & Upload ke YouTube',
      calTitle: 'Buat Jadwal Rilis di Google Calendar?',
      calDesc:
        'Acara pengingat jadwal publikasi episode YouTube akan ditambahkan ke Google Calendar utama Anda.',
      calConfirm: 'Tambahkan ke Calendar',
      activeLabel: 'Aktif',
      inactiveLabel: 'Nonaktif',
    },
    messages: {
      docImported: 'Naskah "{title}" berhasil diimpor dari Google Docs ke editor Studio.',
      docErr: 'Gagal mengimpor Google Docs.',
      sheetLoaded: 'Berhasil memuat {count} baris dari "{title}" ({sheet}).',
      sheetErr: 'Gagal membaca Google Sheets.',
      driveSaved: 'Video dan aset pendukung "{name}" berhasil disimpan ke Google Drive.',
      ytUploaded: 'Video berhasil diunggah sebagai {privacy} ke YouTube (ID: {id}).',
      calAdded: 'Jadwal rilis "{summary}" telah ditambahkan ke Google Calendar.',
      driveImgApplied: 'Gambar "{name}" diterapkan ke Adegan {scene}.',
    },
  },
  modal: {
    closeAria: 'Tutup dialog',
    operationFailed: 'Operasi gagal dijalankan.',
  },
  messages: {
    firestoreLoadErr: 'Gagal memuat data cloud Firestore.',
    signedInAs: 'Terhubung sebagai {name}.',
    authCancelled: 'Autentikasi Google dibatalkan atau gagal.',
    unauthorizedDomain:
      'Domain preview belum terdaftar di Authorized Domains Firebase Authentication.',
    popupBlocked:
      'Jendela izin Google ditutup atau diblokir Error Otorisasi. Untuk mengambil logo YouTube tanpa OAuth, masukkan @handle channel Anda di tab Watermark. Untuk izin Workspace/Upload YouTube, pastikan email Anda terdaftar di Test users pada OAuth consent screen GCP.',
    loginRequiredAi:
      'Silakan klik "Masuk Google" di pojok kanan atas terlebih dahulu untuk memakai fitur AI.',
    aiRestricted:
      'Akses AI dibatasi oleh pemilik aplikasi. Hubungi pemilik untuk mendaftarkan email Anda.',
    enterTopicFirst: 'Masukkan topik atau tema storytelling terlebih dahulu.',
    storyboardFailed: 'Gagal menghasilkan naskah storyboard.',
    storyboardCreated:
      'Storyboard "{title}" ({count} adegan) dibuat. Sedang menggambar ilustrasi unik tiap adegan...',
    ttsFailed: 'Gagal membuat sulih suara TTS.',
    ttsErr: 'Gagal menghasilkan audio TTS.',
    visualsSuccess:
      '{titlePrefix}{ok}/{total} adegan kini memiliki ilustrasi unik & animasi sesuai cerita.',
    visualsPartial:
      '{ok}/{total} adegan mendapat ilustrasi unik. Sebagian adegan gagal ({reason}) — klik "Buat Visual Unik Semua Adegan" lagi untuk melengkapi.',
    svgFailed: 'Gagal membuat ilustrasi SVG adegan.',
    svgErr: 'Gagal membuat ilustrasi vektor adegan.',
    rewriteFailed: 'Gagal memoles narasi.',
    rewriteErr: 'Gagal memoles narasi adegan.',
    batchTtsDone: 'Seluruh suara narasi TTS untuk semua adegan selesai diproduksi.',
    batchTtsPartial:
      '{ok}/{total} suara adegan siap. Gagal pada Adegan {failed}: {reason}. Klik "Ulangi Suara Gagal" untuk mencoba kembali hanya adegan yang gagal.',
    exportPreparing: 'Menyiapkan komposisi video...',
    exportSuccess: 'Video berhasil dirender ({secs} detik) dan diunduh.',
    exportErr: 'Gagal merender video.',
    projectSaved: 'Proyek "{title}" berhasil disimpan ke cloud.',
    projectSaveErr: 'Gagal menyimpan proyek ke Firestore.',
    projectOpenErr: 'Gagal membuka proyek.',
    customMusicLoaded: 'Musik latar "{name}" dimuat ke mixer audio.',
    docAdaptedTopic: 'Adaptasi cerita dari dokumen: {title}',
  },
};

export type AppCopy = typeof ID_STRINGS;

const EN_STRINGS: AppCopy = {
  common: {
    close: 'Close',
    cancel: 'Cancel',
    reloadPage: 'Reload Page',
    processing: 'Processing...',
    saving: 'Saving...',
    loading: 'Loading...',
    signOut: 'Sign Out',
    reset: 'Reset',
    themeLabel: 'Theme',
    themeLight: 'Light',
    themeDark: 'Dark',
    themeSystem: 'System',
    languageLabel: 'Language',
    langId: 'ID',
    langEn: 'EN',
  },
  nav: {
    studio: 'Studio',
    projects: 'Projects',
    watermark: 'Watermark',
    integrations: 'Integrations',
    saveProject: 'Save Project',
    signInGoogle: 'Sign in with Google',
  },
  footer: {
    tagline: 'KisahStudio · 16:9 & 9:16 YouTube Storytelling Studio',
    signedOut: 'You have signed out of your Google account.',
  },
  loginGate: {
    kicker: 'YouTube Storytelling Studio',
    subtitle:
      'Produce cinematic 16:9 & 9:16 storytelling videos complete with unique per-scene illustrations, multi-language voiceover, and channel watermarks.',
    restoringSession: 'Restoring saved login session...',
    verifyingAccess: 'Verifying account access permissions...',
    benefitSession:
      'Sign in once with your Google account—your session stays saved automatically in this browser.',
    benefitProtection:
      'Story projects, watermark presets, and AI quota are protected per authorized account.',
    connecting: 'Connecting...',
    signInButton: 'Sign in with Google',
    awaitingTitle: 'Awaiting Owner Approval',
    awaitingBodyPrefix: 'Account',
    awaitingBodySuffix:
      'is signed in, but is not yet listed on this app’s access allowlist. Contact the app owner to enable your account.',
    recheckAccess: 'Recheck Permission',
    switchAccount: 'Switch Account',
  },
  studio: {
    ownerBannerPrefix: 'Owner Mode Active',
    ownerBannerSuffix: 'AI features are locked exclusively to emails you authorize.',
    manageAccess: 'Manage User Access',
    generatorTitle: 'Gemini Story Generator',
    starterLabel: 'History & Mythology Starter Prompts',
    topicLabel: 'Episode Topic or Story Idea',
    topicPlaceholder: 'Example: The Norse mythology chronicle of Asgard falling during Ragnarok...',
    importedScriptReady: 'Script from Google Docs/Sheets ready to adapt ({count} characters).',
    narrationLangLabel: 'Narration Language',
    durationLabel: 'Video Duration (Minutes)',
    durHalf: '0.5 Min (Shorts 30s)',
    durOne: '1 Min (60s)',
    durTwo: '2 Minutes',
    durThree: '3 Minutes',
    durFive: '5 Minutes',
    durEight: '8 Minutes (Mid-roll)',
    durTen: '10 Minutes',
    durCustomOption: 'Custom (Minutes)...',
    sceneCountLabel: 'Scene Count',
    scenesAuto: 'Auto (Content Paced)',
    scenesUnit: 'Scenes',
    customDurLabel: 'Enter Custom Duration (0.5 – 15 Minutes)',
    targetSummaryAuto: 'Auto scenes matched to story pacing',
    targetSummaryFixed: '{count} scenes',
    targetSummaryLine: 'Target: {mins} min ({secs}s) · {scenesPart} · ~{words} narration words',
    visualStyleLabel: 'Cinematic Visual Style',
    voiceLabel: 'TTS Narrator Voice',
    musicLabel: 'Background Score (Royalty-Free)',
    changeBgMusic: 'Replace Background Audio',
    uploadBgMusic: 'Upload Music MP3/WAV',
    btnGeneratingStory: 'Drafting Script & Scenes...',
    btnGenerateStory: 'Generate Script & Storyboard',
    btnGeneratingVisuals: 'Illustrating Unique Per-Scene Art...',
    btnGenerateVisuals: 'Generate Unique Visuals for All Scenes',
    btnGeneratingTtsAll: 'Producing Voiceovers...',
    btnGeneratingTtsProgress: 'Generating Voice ({done}/{total})...',
    btnGenerateTtsAll: 'Generate Voiceover for All Scenes',
    btnGenerateTtsMissing: 'Generate Missing Voices ({count})',
    btnRetryFailedTts: 'Retry Failed Voices ({count})',
    sceneListTitle: 'Scene List',
    addScene: 'Add Scene',
    newSceneChapter: 'Scene {n}',
    newSceneNarration: 'Write the next narration segment here.',
    newSceneVisualPrompt: 'Cinematic historical landscape with dramatic lighting',
    audioReady: 'Audio Ready',
    audioPending: 'No Audio Yet',
    audioError: 'Audio Failed',
    deleteSceneAria: 'Delete scene',
    sceneInspectorTitle: 'Scene {n} Inspector',
    sceneInspectorDesc:
      'Refine narration, choose a cinematic backdrop, generate AI vector art, and synthesize voiceover.',
    btnRewrite: 'Polish Narration',
    btnVectorArt: 'AI Vector Art',
    btnSceneTts: 'Generate TTS Voice',
    chapterTitleLabel: 'Chapter Title',
    cameraMotionLabel: 'Camera Motion',
    atmosphereLabel: 'Atmosphere Effect',
    durationSecLabel: 'Duration (sec)',
    narrationTextLabel: 'Scene Narration & Subtitle Text',
    visualSourceLabel: 'Scene Visual Source (Click Preset, Vector Art, or Upload)',
    uploadOwnImage: 'Upload Custom Image',
    visualPromptLabel: 'Visual Prompt for AI Vector Illustration',
    sceneAudioLabel: 'Narration Audio:',
    motions: {
      'zoom-in': 'Smooth Zoom In',
      'zoom-out': 'Epic Zoom Out',
      'pan-left': 'Pan Left',
      'pan-right': 'Pan Right',
      'drift-diagonal': 'Diagonal Drift',
      'tilt-up': 'Tilt Up',
      'pulse-beat': 'Cinematic Pulse',
      static: 'Static',
    },
    atmospheres: {
      sunbeams: 'Sunbeams & Gold Dust',
      mist: 'Drifting Mist',
      embers: 'Epic Embers',
      stars: 'Twinkling Stars',
      rain: 'Storm Rain & Lightning',
      snow: 'Drifting Snow / Ash',
      'light-leak': 'Warm Film Light Leak',
      none: 'No Effect',
    },
  },
  canvas: {
    scenesUnit: 'Scenes',
    landscape: 'Landscape 16:9',
    portrait: 'Portrait 9:16',
    subtitleTitle: 'Toggle burned-in subtitles',
    subtitle: 'Subtitles',
    safeZoneTitle: 'Show YouTube/Shorts UI safe zone guides',
    safeZone: 'Safe Zone',
    pausePreview: 'Pause Preview',
    playVideo: 'Play Video',
    startOver: 'Start',
    monetizationReady: 'Watermark & audio monetization-ready',
    exportVideo: 'Render & Export Video',
  },
  projects: {
    title: 'Storytelling Series Projects',
    syncedHint: 'Synced to your personal Cloud Firestore account.',
    guestHint: 'Sign in with Google to save and sync projects to the cloud.',
    newEpisode: 'New Episode',
    emptyTitle: 'No saved projects yet',
    emptyDesc:
      'Create your first storytelling script in the Studio tab, then click Save Project to store it here.',
    activeBadge: '· Active',
    scenesUnit: 'Scenes',
    deleteAria: 'Delete project',
  },
  watermark: {
    title: 'Channel Watermark Studio',
    subtitle:
      'Protect your 16:9 YouTube & 9:16 Shorts originality with your channel handle or custom logo.',
    newPreset: 'New Preset',
    lookupTitle: 'Fetch YouTube Channel Logo & Handle (No OAuth)',
    lookupOauthConnecting: 'Connecting OAuth...',
    lookupOauthFallback: 'Or sync via OAuth',
    lookupPlaceholder: 'Enter @handle or channel URL (e.g. @channelname)',
    lookupFetching: 'Fetching...',
    lookupButton: 'Fetch Channel Logo',
    presetNameLabel: 'Preset Name',
    watermarkTypeLabel: 'Watermark Mode',
    modeText: 'Channel Name',
    modeImage: 'Image Logo',
    channelTextLabel: 'YouTube Channel Name / Handle Text',
    channelTextPlaceholder: '@YourChannelHandle',
    fontStyleLabel: 'Font Style',
    noLogoYet: 'No logo yet',
    uploadLogoTitle: 'Upload Channel Logo (PNG/SVG/JPG)',
    uploadLogoHint:
      'Transparent PNG recommended, or fetch directly via YouTube @handle above.',
    chooseImage: 'Choose Image',
    positionLabel: 'Watermark Frame Position',
    opacityLabel: 'Opacity',
    scaleLabel: 'Scale',
    accentColorLabel: 'Accent Color',
    savePreset: 'Save Watermark Preset',
    savedPresetsTitle: 'Saved Presets',
    savedPresetsEmpty:
      'No cloud presets saved yet. Configure your watermark on the left and click Save Watermark Preset.',
    imageLogoLabel: 'Image Logo',
    deletePresetAria: 'Delete preset',
    positions: {
      'top-left': 'Top Left',
      'top-right': 'Top Right',
      'bottom-left': 'Bottom Left',
      'bottom-right': 'Bottom Right',
      center: 'Center',
    },
    messages: {
      imageLoaded: 'Watermark logo image loaded.',
      savedCloud: 'Watermark preset saved to your cloud account.',
      savedLocal: 'Watermark preset updated locally (sign in with Google to save to cloud).',
      saveFailed: 'Failed to save preset.',
      noYtChannel: 'This Google account does not have an active YouTube channel.',
      syncSuccess: 'Synced logo & channel name "{title}" ({handle}) from YouTube.',
      syncFallbackErr:
        'Failed to fetch logo via OAuth. Use the @handle/YouTube link field below without OAuth.',
      lookupFailed: 'Failed to fetch YouTube channel logo.',
      lookupSuccess: 'Logo & channel name "{title}" ({handle}) fetched directly from YouTube.',
    },
  },
  monetization: {
    title: 'YouTube Monetization & SEO Readiness',
    subtitle:
      'Ensure your storytelling videos meet YouTube Partner Program originality and disclosure guidelines.',
    copyrightTitle: 'Copyright-Safe Visuals & Audio',
    copyrightDesc:
      'Unique per-scene artwork, original synthesized background score, and Gemini voiceover ({ready}/{total} scenes ready).',
    watermarkTitle: 'Channel Watermark Identity Active',
    watermarkImageActive: 'Channel image logo applied across all video frames.',
    watermarkTextActive: 'Text watermark "{text}" active ({pos}).',
    originalityCheck:
      'I have reviewed/edited the script to provide educational value and original narrative commentary (avoiding repetitive content).',
    syntheticCheckPrefix: 'Check the',
    syntheticCheckLabel: 'Altered or synthetic content',
    syntheticCheckSuffix:
      'disclosure in YouTube Studio when visuals/audio depict realistic AI reconstructions.',
    seoTitleLabel: 'YouTube SEO Title',
    seoDescLabel: 'Description & Video Chapters (Auto)',
    chaptersLabel: 'Chapters Timestamp',
    chaptersFallback: '00:00 Opening',
    seoTagsLabel: 'SEO Tags (comma-separated)',
    downloadSrt: 'Download .SRT Subtitles',
    creatingThumb: 'Creating...',
    downloadThumb: 'Download Thumbnail .PNG',
    copied: 'Copied',
    copySeo: 'Copy SEO Bundle',
  },
  access: {
    title: 'AI Access Control & Quota Protection',
    ownerSubtitle:
      'Only Google email addresses you authorize below can invoke Gemini AI features.',
    memberSubtitle: 'Gemini AI usage permission status for your Google account.',
    recheck: 'Recheck Status',
    ownerStatus:
      'Signed in as Studio Owner ({email}). Full access & {limit} AI requests/hour limit.',
    authorizedStatus:
      'Your account ({email}) is on the owner allowlist ({limit} AI requests/hour limit).',
    unauthorizedStatus:
      'Account {email} is not yet listed on the application owner allowlist.',
    emailPlaceholder: 'User Google email (e.g. teammate@gmail.com)',
    notePlaceholder: 'Role note (optional, e.g. Team Editor)',
    rateLimitLabel: 'Limit/Hr',
    rateLimitPlaceholder: 'Limit req/hr (5–1000)',
    allowEmailBtn: 'Allow Email',
    editBtn: 'Edit',
    saveEditBtn: 'Save',
    listHeader: 'Allowed Emails ({count})',
    rateLimitHint: 'Editable per-email rate limit (5–1000 req/hr)',
    usageBadge: 'Used {used}/{limit} req/hr',
    limitBadge: 'Limit {limit} req/hr',
    loadingList: 'Loading allowlist...',
    emptyList:
      'No additional emails yet. Currently only your owner account can access Gemini AI.',
    statusActive: 'Active',
    statusPaused: 'Paused',
    removeAria: 'Revoke access',
    messages: {
      loadErr: 'Failed to load allowed users list.',
      invalidEmail: 'Enter a valid Google email address (e.g. name@gmail.com).',
      defaultNote: 'Registered User',
      addedOk: 'Email {email} added to allowlist ({limit} req/hr).',
      addErr: 'Failed to add email to allowlist.',
      updatedOk: 'Updated settings for {email} ({limit} req/hr).',
      updateErr: 'Failed to update email rate limit.',
      toggleErr: 'Failed to update access status.',
      removedOk: 'Access for {email} has been revoked.',
      removeErr: 'Failed to remove email from allowlist.',
    },
  },
  quota: {
    title: 'Gemini Quota & Rate Limit Monitor',
    remainingLabel: 'Your Remaining AI Quota',
    remainingCount: '{remaining} / {limit} req/hr',
    usedCount: '{used} used',
    resetIn: 'Resets in {time}',
    resetReady: 'Full (ready)',
    refreshBtn: 'Refresh Quota',
    healthHealthy: 'Gemini API Healthy',
    healthThrottled: 'Google Rate Cooldown (429 · {sec}s)',
    healthHighDemand: 'Gemini High Demand (503 · {sec}s)',
    rpmLabel: 'Traffic RPM (1 min)',
    rphLabel: 'Total 1 Hour',
    todayReqLabel: 'Requests Today',
    todayTokenLabel: 'Tokens Today',
    errors429Label: '429 Hits Today',
    activeUsersLabel: 'Active Users/Hr',
    breakdownLabel:
      'Today: Story {story} · Art {svg} · Polish {rewrite} · TTS {tts}',
    manageLimitsBtn: 'Manage Access & Limits',
  },
  integrations: {
    connectTitle: 'Connect Google Workspace & YouTube',
    connectDesc:
      'Choose a permission tier to connect Google Drive, Docs, Sheets, Calendar, or enable direct draft uploads to YouTube Studio.',
    btnWorkspace: 'Sign in with Google (Workspace)',
    btnWorkspaceYt: 'Connect Workspace + YouTube',
    oauthHelpTitle: 'If you see "Access blocked: Authorization Error":',
    oauthHelp1:
      'Open Google Cloud Console (project copper-summer-wpthm) → OAuth consent screen → Audience, and add your Google email to Test users.',
    oauthHelp2:
      'If using YouTube features, enable YouTube Data API v3 and ensure all Workspace APIs are enabled in Google Cloud Console.',
    oauthHelp3:
      'In Firebase Console → Authentication → Settings → Authorized domains, ensure this preview domain is listed.',
    ytTitle: 'YouTube Channel & Upload',
    ytReadyDesc: 'Ready to upload draft videos with SEO metadata',
    openYtStudio: 'Open Studio',
    privacyLabel: 'Initial Privacy Status',
    privacyPrivate: 'Private (Safe Draft)',
    privacyUnlisted: 'Unlisted (Team Review)',
    grantYtBtn: 'Grant YouTube Permission',
    uploadYtBtn: 'Upload Draft to YouTube',
    driveTitle: 'Google Drive',
    driveDesc: 'Save rendered video, .srt subtitles, thumbnail, or pick image assets.',
    refreshDriveAria: 'Refresh Drive files',
    saveBundleDriveBtn: 'Save Video Bundle (.webm + .srt + .png) to Google Drive',
    useInScene: 'Use in Scene',
    importScript: 'Import Script',
    loadTopics: 'Load Topics',
    docsTitle: 'Import Script from Google Docs',
    docsDesc: 'Paste a Google Docs link or ID so Gemini can turn it into a scene storyboard.',
    docsPlaceholder: 'https://docs.google.com/document/d/... or Document ID',
    importDocsBtn: 'Import Docs',
    sheetsCalTitle: 'Google Sheets Topic Queue & Google Calendar',
    sheetsCalDesc:
      'Pull episode ideas from Sheets and schedule release dates on Google Calendar.',
    sheetsPlaceholder: 'https://docs.google.com/spreadsheets/d/... or Sheet ID',
    readSheetsBtn: 'Read Sheets',
    untitledTopic: 'Untitled Topic',
    useTopic: 'Use Topic',
    scheduleTitle: 'Schedule Episode Release on Google Calendar',
    scheduleBtn: 'Schedule Release',
    dialogs: {
      driveTitle: 'Save Video Bundle to Google Drive?',
      driveDesc:
        'The app will render the full video along with .srt subtitles and .png thumbnail, then upload them to your Google Drive.',
      driveConfirm: 'Render & Save to Drive',
      ytTitle: 'Upload Video to YouTube Channel?',
      ytDesc:
        'The video will be rendered and uploaded to your YouTube channel with the selected privacy status so you can review it in YouTube Studio before publishing.',
      ytConfirm: 'Render & Upload to YouTube',
      calTitle: 'Create Release Event on Google Calendar?',
      calDesc:
        'A YouTube episode publishing reminder will be added to your primary Google Calendar.',
      calConfirm: 'Add to Calendar',
      activeLabel: 'Enabled',
      inactiveLabel: 'Disabled',
    },
    messages: {
      docImported: 'Script "{title}" imported from Google Docs into the Studio editor.',
      docErr: 'Failed to import Google Docs.',
      sheetLoaded: 'Loaded {count} rows from "{title}" ({sheet}).',
      sheetErr: 'Failed to read Google Sheets.',
      driveSaved: 'Video and companion assets "{name}" saved to Google Drive.',
      ytUploaded: 'Video uploaded as {privacy} to YouTube (ID: {id}).',
      calAdded: 'Release event "{summary}" added to Google Calendar.',
      driveImgApplied: 'Image "{name}" applied to Scene {scene}.',
    },
  },
  modal: {
    closeAria: 'Close dialog',
    operationFailed: 'Operation failed.',
  },
  messages: {
    firestoreLoadErr: 'Failed to load Cloud Firestore data.',
    signedInAs: 'Signed in as {name}.',
    authCancelled: 'Google authentication cancelled or failed.',
    unauthorizedDomain:
      'Preview domain is not registered in Firebase Authentication Authorized Domains.',
    popupBlocked:
      'Google authorization window was closed or blocked (Authorization Error). To fetch your YouTube logo without OAuth, enter your channel @handle in the Watermark tab. For Workspace/YouTube Upload permissions, ensure your email is added to Test users in the GCP OAuth consent screen.',
    loginRequiredAi: 'Please sign in with Google first to use AI features.',
    aiRestricted:
      'AI access is restricted by the app owner. Contact the owner to register your email.',
    enterTopicFirst: 'Please enter a storytelling topic or theme first.',
    storyboardFailed: 'Failed to generate storyboard script.',
    storyboardCreated:
      'Storyboard "{title}" ({count} scenes) created. Generating unique artwork for each scene...',
    ttsFailed: 'Failed to generate TTS voiceover.',
    ttsErr: 'Failed to produce TTS audio.',
    visualsSuccess:
      '{titlePrefix}{ok}/{total} scenes now have unique animated illustrations tailored to the story.',
    visualsPartial:
      '{ok}/{total} scenes received unique artwork. Some failed ({reason}) — click "Generate Unique Visuals for All Scenes" again to fill the rest.',
    svgFailed: 'Failed to generate scene SVG illustration.',
    svgErr: 'Failed to create scene vector illustration.',
    rewriteFailed: 'Failed to polish narration.',
    rewriteErr: 'Failed to rewrite scene narration.',
    batchTtsDone: 'All TTS narration audio across every scene has been produced.',
    batchTtsPartial:
      '{ok}/{total} scene voices ready. Failed on Scene(s) {failed}: {reason}. Click "Retry Failed Voices" to retry only the failed scenes.',
    exportPreparing: 'Preparing video composition...',
    exportSuccess: 'Video rendered ({secs}s) and downloaded.',
    exportErr: 'Failed to render video.',
    projectSaved: 'Project "{title}" saved to the cloud.',
    projectSaveErr: 'Failed to save project to Firestore.',
    projectOpenErr: 'Failed to open project.',
    customMusicLoaded: 'Background music "{name}" loaded into audio mixer.',
    docAdaptedTopic: 'Story adaptation from document: {title}',
  },
};

export const TRANSLATIONS: Record<UiLanguage, AppCopy> = {
  id: ID_STRINGS,
  en: EN_STRINGS,
};

export function formatMsg(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, k) =>
    Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : `{${k}}`,
  );
}

interface AppPreferencesContextValue {
  uiLang: UiLanguage;
  setUiLang: (lang: UiLanguage) => void;
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setThemeMode: (mode: ThemeMode) => void;
  t: AppCopy;
}

const AppPreferencesContext = createContext<AppPreferencesContextValue | null>(null);

function readInitialLanguage(): UiLanguage {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'id' || saved === 'en') return saved;
  } catch {
    // ignore
  }
  return 'id';
}

function readInitialThemeMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light' || saved === 'system') return saved;
  } catch {
    // ignore
  }
  return 'dark';
}

export const AppPreferencesProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [uiLang, setUiLangState] = useState<UiLanguage>(readInitialLanguage);
  const [themeMode, setThemeModeState] = useState<ThemeMode>(readInitialThemeMode);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme: ResolvedTheme =
    themeMode === 'system' ? (systemPrefersDark ? 'dark' : 'light') : themeMode;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themeMode);
    } catch {
      // ignore
    }
  }, [themeMode, resolvedTheme]);

  useEffect(() => {
    document.documentElement.lang = uiLang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, uiLang);
    } catch {
      // ignore
    }
  }, [uiLang]);

  const setUiLang = (lang: UiLanguage) => setUiLangState(lang);
  const setThemeMode = (mode: ThemeMode) => setThemeModeState(mode);

  const value = useMemo<AppPreferencesContextValue>(
    () => ({
      uiLang,
      setUiLang,
      themeMode,
      resolvedTheme,
      setThemeMode,
      t: TRANSLATIONS[uiLang],
    }),
    [uiLang, themeMode, resolvedTheme],
  );

  return (
    <AppPreferencesContext.Provider value={value}>
      {children}
    </AppPreferencesContext.Provider>
  );
};

export function useAppPreferences(): AppPreferencesContextValue {
  const ctx = useContext(AppPreferencesContext);
  if (!ctx) {
    throw new Error('useAppPreferences must be used within AppPreferencesProvider');
  }
  return ctx;
}
