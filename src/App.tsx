import React, { useEffect, useMemo, useState } from 'react';
import {
  AudioLines,
  Film,
  ImagePlus,
  Loader2,
  Music,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  AccessStatusInfo,
  AspectRatio,
  AtmosphereEffect,
  CameraMotion,
  ConfirmDialogState,
  MusicMood,
  StoryProject,
  StoryScene,
  VoiceName,
  WatermarkPreset,
} from './types/studio';
import {
  DEFAULT_WATERMARK_PRESET,
  MUSIC_MOOD_OPTIONS,
  PRESET_BACKDROPS,
  STARTER_PROMPTS,
  STORY_LANGUAGES,
  VISUAL_STYLES,
  VOICE_OPTIONS,
} from './constants/presets';
import {
  deleteStoryProject,
  deleteWatermarkPreset,
  ensureUserProfile,
  fetchProjectScenes,
  fetchUserProjects,
  fetchWatermarkPresets,
  fetchWithAuth,
  googleSignIn,
  GoogleSignInMode,
  googleSignOut,
  initFirebaseAuth,
  saveStoryProjectAndScenes,
  saveWatermarkPreset,
  testFirestoreConnection,
} from './lib/firebase';
import { getCachedAsset, putCachedAsset } from './lib/mediaCache';
import { exportStoryVideo, getSceneThumbnailSrc } from './lib/videoRenderer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ConfirmActionModal } from './components/ConfirmActionModal';
import { StudioCanvas } from './components/StudioCanvas';
import { WatermarkStudio } from './components/WatermarkStudio';
import { MonetizationPanel } from './components/MonetizationPanel';
import { IntegrationsHub } from './components/IntegrationsHub';
import { ProjectsView } from './components/ProjectsView';

type StudioTab = 'studio' | 'projects' | 'watermark' | 'integrations';

function createInitialProject(uid = 'local'): StoryProject {
  const id = `proj_${Date.now()}`;
  return {
    id,
    ownerId: uid,
    title: 'Sumpah Palapa & Kejayaan Maritim Majapahit',
    topic:
      'Kisah nyata strategi Mahapatih Gajah Mada menyatukan Nusantara melalui Sumpah Palapa dan armada laut Majapahit abad ke-14.',
    language: 'Indonesian',
    visualStyle: 'Arsip Kerajaan Nusantara Epik',
    aspectRatio: '16:9',
    voiceName: 'Charon',
    voiceStyle: 'Berwibawa, sinematik, dan tenang seperti narator film dokumenter sejarah',
    musicMood: 'ancient-mystic',
    watermarkPresetId: DEFAULT_WATERMARK_PRESET.id,
    status: 'draft',
    seoTitle: 'Rahasia Sumpah Palapa: Bagaimana Majapahit Menguasai Lautan Nusantara',
    seoDescription:
      'Menelusuri strategi maritim dan diplomasi Mahapatih Gajah Mada dalam membangun kejayaan Kerajaan Majapahit pada abad ke-14.',
    seoTags: ['sejarah nusantara', 'majapahit', 'gajah mada', 'sumpah palapa', 'dokumenter sejarah'],
    monetizationSyntheticDisclosure: true,
    monetizationOriginalityChecked: true,
    driveVideoFileId: '',
    youtubeVideoId: '',
    calendarEventId: '',
    sceneCount: 3,
    totalDurationSec: 21,
  };
}

function createInitialScenes(projectId: string, uid = 'local'): StoryScene[] {
  return [
    {
      id: `sc_${Date.now()}_1`,
      ownerId: uid,
      projectId,
      orderIndex: 0,
      chapterTitle: 'Pembuka: Gema di Pendopo Agung',
      narrationText:
        'Tahun 1336 Masehi, di hadapan para pembesar Kerajaan Majapahit, seorang panglima mengucapkan ikrar yang kelak mengubah peta Asia Tenggara.',
      visualPrompt:
        'Candi batu Majapahit yang megah terselubung kabut pagi dengan berkas cahaya matahari keemasan',
      cameraMotion: 'zoom-in',
      atmosphereEffect: 'sunbeams',
      durationSec: 7,
      visualSourceType: 'preset',
      presetAssetKey: 'nusantara',
      svgMarkup: '',
      audioStatus: 'pending',
    },
    {
      id: `sc_${Date.now()}_2`,
      ownerId: uid,
      projectId,
      orderIndex: 1,
      chapterTitle: 'Armada Jong di Lautan',
      narrationText:
        'Tidak hanya mengandalkan pasukan darat, Majapahit membangun kapal-kapal jong raksasa yang menghubungkan jalur rempah dari Sumatera hingga Maluku.',
      visualPrompt:
        'Siluet kapal layar Nusantara kuno berlayar melintasi lautan berkabut saat senja keemasan',
      cameraMotion: 'pan-right',
      atmosphereEffect: 'mist',
      durationSec: 7,
      visualSourceType: 'preset',
      presetAssetKey: 'greek',
      svgMarkup: '',
      audioStatus: 'pending',
    },
    {
      id: `sc_${Date.now()}_3`,
      ownerId: uid,
      projectId,
      orderIndex: 2,
      chapterTitle: 'Warisan Persatuan Nusantara',
      narrationText:
        'Sumpah Palapa menjadi pengingat bahwa visi besar membutuhkan ketekunan bertahun-tahun sebelum sejarah mencatat hasilnya.',
      visualPrompt:
        'Astrolab dan peta navigasi kuno di atas meja kayu dalam pencahayaan dramatis dokumenter',
      cameraMotion: 'drift-diagonal',
      atmosphereEffect: 'stars',
      durationSec: 7,
      visualSourceType: 'preset',
      presetAssetKey: 'cosmos',
      svgMarkup: '',
      audioStatus: 'pending',
    },
  ];
}

function StudioApp() {
  const [activeTab, setActiveTab] = useState<StudioTab>('studio');
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [projects, setProjects] = useState<StoryProject[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [watermarkPresets, setWatermarkPresets] = useState<WatermarkPreset[]>([
    DEFAULT_WATERMARK_PRESET,
  ]);
  const [activeWatermark, setActiveWatermark] = useState<WatermarkPreset>(DEFAULT_WATERMARK_PRESET);

  const initialProj = useMemo(() => createInitialProject('local'), []);
  const [project, setProject] = useState<StoryProject>(initialProj);
  const [scenes, setScenes] = useState<StoryScene[]>(() =>
    createInitialScenes(initialProj.id, 'local'),
  );
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [targetMinutes, setTargetMinutes] = useState(2);
  const [isCustomMinutes, setIsCustomMinutes] = useState(false);
  const [targetScenes, setTargetScenes] = useState<'auto' | number>('auto');
  const [importedScript, setImportedScript] = useState('');
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [customMusicDataUrl, setCustomMusicDataUrl] = useState<string | null>(null);

  const [busyStoryboard, setBusyStoryboard] = useState(false);
  const [busyBatchVisuals, setBusyBatchVisuals] = useState(false);
  const [busyBatchMedia, setBusyBatchMedia] = useState(false);
  const [busySceneId, setBusySceneId] = useState<string | null>(null);
  const [busySaveProject, setBusySaveProject] = useState(false);
  const [exportProgress, setExportProgress] = useState({ active: false, percent: 0, label: '' });

  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [accessStatus, setAccessStatus] = useState<AccessStatusInfo | null>(null);

  const refreshAccessStatus = async () => {
    try {
      const res = await fetchWithAuth('/api/access/status');
      const data = (await res.json()) as AccessStatusInfo;
      setAccessStatus(data);
    } catch {
      setAccessStatus(null);
    }
  };

  // Boot Firebase connection check + auth listener
  useEffect(() => {
    testFirestoreConnection();
    const unsub = initFirebaseAuth(async (nextUser, token) => {
      setUser(nextUser);
      setAccessToken(token);
      setAuthReady(true);

      if (nextUser) {
        try {
          await Promise.all([ensureUserProfile(nextUser), refreshAccessStatus()]);
          setLoadingProjects(true);
          const [loadedPresets, loadedProjects] = await Promise.all([
            fetchWatermarkPresets(nextUser.uid),
            fetchUserProjects(nextUser.uid),
          ]);
          if (loadedPresets.length > 0) {
            setWatermarkPresets(loadedPresets);
            setActiveWatermark(loadedPresets[0]);
          }
          setProjects(loadedProjects);
        } catch (err) {
          setBanner({
            type: 'err',
            text: err instanceof Error ? err.message : 'Gagal memuat data cloud Firestore.',
          });
        } finally {
          setLoadingProjects(false);
        }
      } else {
        setAccessStatus(null);
      }
    });
    return unsub;
  }, []);

  const updateProject = (patch: Partial<StoryProject>) => {
    setProject((prev) => ({ ...prev, ...patch }));
  };

  const updateSceneAt = (idx: number, patch: Partial<StoryScene>) => {
    setScenes((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const handleGoogleLogin = async (mode: GoogleSignInMode = 'basic') => {
    setBanner(null);
    try {
      const { user: signedInUser, accessToken: token } = await googleSignIn(mode);
      setUser(signedInUser);
      if (token) setAccessToken(token);
      setBanner({
        type: 'ok',
        text: `Terhubung sebagai ${signedInUser.displayName || signedInUser.email}.`,
      });
    } catch (err: any) {
      const code = String(err?.code || '');
      let msg = err instanceof Error ? err.message : 'Autentikasi Google dibatalkan atau gagal.';
      if (code.includes('unauthorized-domain')) {
        msg = 'Domain preview belum terdaftar di Authorized Domains Firebase Authentication.';
      } else if (code.includes('popup-closed-by-user')) {
        msg =
          'Jendela login Google ditutup sebelum selesai (atau diblokir Error Otorisasi — pastikan email Anda terdaftar di Test users pada OAuth consent screen GCP).';
      }
      setBanner({
        type: 'err',
        text: msg,
      });
    }
  };

  const ensureAiAccessOrNotify = (): boolean => {
    if (!user) {
      setBanner({
        type: 'err',
        text: 'Silakan klik "Masuk Google" di pojok kanan atas terlebih dahulu untuk memakai fitur AI.',
      });
      return false;
    }
    if (accessStatus && !accessStatus.authorized) {
      setBanner({
        type: 'err',
        text:
          accessStatus.reason ||
          'Akses AI dibatasi oleh pemilik aplikasi. Hubungi pemilik untuk mendaftarkan email Anda.',
      });
      return false;
    }
    return true;
  };

  const handleGenerateStoryboard = async () => {
    if (!ensureAiAccessOrNotify()) return;
    if (!project.topic.trim() || project.topic.trim().length < 3) {
      setBanner({ type: 'err', text: 'Masukkan topik atau tema storytelling terlebih dahulu.' });
      return;
    }
    setBusyStoryboard(true);
    setBanner(null);
    try {
      const res = await fetchWithAuth('/api/story/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: project.topic,
          language: project.language,
          visualStyle: project.visualStyle,
          aspectRatio: project.aspectRatio,
          targetMinutes,
          targetScenes,
          importedScript,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghasilkan naskah storyboard.');

      const uid = user?.uid || 'local';
      const validMotions: CameraMotion[] = [
        'zoom-in',
        'zoom-out',
        'pan-left',
        'pan-right',
        'drift-diagonal',
        'tilt-up',
        'pulse-beat',
        'static',
      ];
      const validAtmospheres: AtmosphereEffect[] = [
        'sunbeams',
        'embers',
        'mist',
        'stars',
        'rain',
        'snow',
        'light-leak',
        'none',
      ];
      const generatedScenes: StoryScene[] = (data.scenes || []).map((item: any, idx: number) => ({
        id: `sc_${Date.now()}_${idx + 1}`,
        ownerId: uid,
        projectId: project.id,
        orderIndex: idx,
        chapterTitle: String(item.chapterTitle || `Adegan ${idx + 1}`).slice(0, 100),
        narrationText: String(item.narrationText || '').slice(0, 2000),
        visualPrompt: String(item.visualPrompt || '').slice(0, 800),
        cameraMotion: (validMotions.includes(item.cameraMotion)
          ? item.cameraMotion
          : validMotions[idx % (validMotions.length - 1)]) as CameraMotion,
        atmosphereEffect: (validAtmospheres.includes(item.atmosphereEffect)
          ? item.atmosphereEffect
          : validAtmospheres[idx % 4]) as AtmosphereEffect,
        durationSec: Math.min(Math.max(Number(item.durationSec) || 12, 3), 120),
        visualSourceType: 'preset',
        presetAssetKey: String(item.presetAssetKey || 'nusantara'),
        svgMarkup: '',
        audioStatus: 'pending',
      }));

      setScenes(generatedScenes);
      setActiveSceneIndex(0);
      setImportedScript('');
      updateProject({
        title: String(data.title || project.title).slice(0, 140),
        seoTitle: String(data.seoTitle || data.title || project.seoTitle).slice(0, 120),
        seoDescription: String(data.seoDescription || project.seoDescription).slice(0, 3000),
        seoTags: Array.isArray(data.seoTags) ? data.seoTags.slice(0, 15) : project.seoTags,
        sceneCount: generatedScenes.length,
        totalDurationSec: generatedScenes.reduce((sum, s) => sum + s.durationSec, 0),
        status: 'draft',
      });
      setBanner({
        type: 'ok',
        text: `Storyboard "${data.title}" (${generatedScenes.length} adegan) dibuat. Sedang menggambar ilustrasi unik tiap adegan...`,
      });
      setBusyStoryboard(false);
      await generateUniqueVisualsForScenes(generatedScenes, project.visualStyle, project.aspectRatio, data.title);
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membuat storyboard.',
      });
    } finally {
      setBusyStoryboard(false);
    }
  };

  const handleGenerateSceneTts = async (idx: number) => {
    if (!ensureAiAccessOrNotify()) return;
    const target = scenes[idx];
    if (!target) return;
    setBusySceneId(target.id);
    setBanner(null);
    try {
      const res = await fetchWithAuth('/api/scene/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: target.narrationText,
          voiceName: project.voiceName,
          voiceStyle: project.voiceStyle,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal membuat sulih suara TTS.');

      const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      await putCachedAsset(`audio_${target.id}`, dataUrl);

      // Detect real WAV duration via AudioContext
      let realDur = target.durationSec;
      try {
        const tmpCtx = new AudioContext();
        const decoded = await tmpCtx.decodeAudioData(await (await fetch(dataUrl)).arrayBuffer());
        realDur = Math.max(Math.round((decoded.duration + 0.4) * 10) / 10, 2.5);
        await tmpCtx.close();
      } catch {
        // keep estimated duration
      }

      updateSceneAt(idx, {
        localAudioDataUrl: dataUrl,
        audioStatus: 'ready',
        durationSec: realDur,
      });
    } catch (err) {
      updateSceneAt(idx, { audioStatus: 'error' });
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghasilkan audio TTS.',
      });
    } finally {
      setBusySceneId(null);
    }
  };

  const generateUniqueVisualsForScenes = async (
    targetScenesList: StoryScene[],
    style: string,
    ratio: AspectRatio,
    storyTitle?: string,
  ) => {
    if (targetScenesList.length === 0) return;
    setBusyBatchVisuals(true);
    let successCount = 0;
    try {
      const batchSize = 4;
      for (let start = 0; start < targetScenesList.length; start += batchSize) {
        const chunk = targetScenesList.slice(start, start + batchSize);
        await Promise.all(
          chunk.map(async (target, offset) => {
            const idx = start + offset;
            try {
              const res = await fetchWithAuth('/api/scene/svg', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  chapterTitle: target.chapterTitle,
                  narrationText: target.narrationText,
                  visualPrompt: target.visualPrompt,
                  visualStyle: style,
                  aspectRatio: ratio,
                  sceneIndex: idx,
                  totalScenes: targetScenesList.length,
                  atmosphereEffect: target.atmosphereEffect,
                }),
              });
              const data = await res.json();
              if (res.ok && data?.svgMarkup) {
                successCount += 1;
                setScenes((prev) =>
                  prev.map((s) =>
                    s.id === target.id
                      ? { ...s, visualSourceType: 'svg', svgMarkup: data.svgMarkup }
                      : s,
                  ),
                );
              }
            } catch {
              // continue with remaining scenes
            }
          }),
        );
      }
      if (successCount > 0) {
        setBanner({
          type: 'ok',
          text: `${storyTitle ? `"${storyTitle}": ` : ''}${successCount}/${targetScenesList.length} adegan kini memiliki ilustrasi unik & animasi sesuai cerita.`,
        });
      }
    } finally {
      setBusyBatchVisuals(false);
    }
  };

  const handleGenerateSceneSvg = async (idx: number) => {
    if (!ensureAiAccessOrNotify()) return;
    const target = scenes[idx];
    if (!target) return;
    setBusySceneId(target.id);
    setBanner(null);
    try {
      const res = await fetchWithAuth('/api/scene/svg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterTitle: target.chapterTitle,
          narrationText: target.narrationText,
          visualPrompt: target.visualPrompt,
          visualStyle: project.visualStyle,
          aspectRatio: project.aspectRatio,
          sceneIndex: idx,
          totalScenes: scenes.length,
          atmosphereEffect: target.atmosphereEffect,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal membuat ilustrasi SVG adegan.');

      setScenes((prev) =>
        prev.map((s) =>
          s.id === target.id
            ? { ...s, visualSourceType: 'svg', svgMarkup: data.svgMarkup }
            : s,
        ),
      );
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membuat ilustrasi vektor adegan.',
      });
    } finally {
      setBusySceneId(null);
    }
  };

  const handleRewriteSceneNarration = async (idx: number) => {
    if (!ensureAiAccessOrNotify()) return;
    const target = scenes[idx];
    if (!target) return;
    setBusySceneId(target.id);
    setBanner(null);
    try {
      const res = await fetchWithAuth('/api/scene/rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          narrationText: target.narrationText,
          language: project.language,
          tone: project.visualStyle,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memoles narasi.');
      updateSceneAt(idx, {
        narrationText: data.narrationText,
        audioStatus: 'pending',
        localAudioDataUrl: undefined,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memoles narasi adegan.',
      });
    } finally {
      setBusySceneId(null);
    }
  };

  const handleBatchProduceAllAudioAndArt = async () => {
    if (scenes.length === 0) return;
    setBusyBatchMedia(true);
    setBanner(null);
    try {
      for (let i = 0; i < scenes.length; i++) {
        setActiveSceneIndex(i);
        await handleGenerateSceneTts(i);
      }
      updateProject({ status: 'ready' });
      setBanner({
        type: 'ok',
        text: 'Seluruh suara narasi TTS untuk semua adegan selesai diproduksi.',
      });
    } finally {
      setBusyBatchMedia(false);
    }
  };

  const handleExportVideo = async () => {
    if (scenes.length === 0) return;
    setExportProgress({ active: true, percent: 2, label: 'Menyiapkan komposisi video...' });
    setBanner(null);
    try {
      const result = await exportStoryVideo({
        scenes,
        aspectRatio: project.aspectRatio,
        watermark: activeWatermark,
        musicMood: project.musicMood,
        customMusicDataUrl,
        showSubtitles,
        onProgress: (percent, label) => setExportProgress({ active: true, percent, label }),
      });

      const url = URL.createObjectURL(result.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.title.replace(/[^a-zA-Z0-9_-]/g, '_') || 'KisahStudio_Video'}.${result.extension}`;
      a.click();
      URL.revokeObjectURL(url);

      updateProject({ status: 'exported' });
      setBanner({
        type: 'ok',
        text: `Video berhasil dirender (${Math.round(result.durationSec)} detik) dan diunduh.`,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal merender video.',
      });
    } finally {
      setExportProgress({ active: false, percent: 0, label: '' });
    }
  };

  const handleSaveProjectToCloud = async () => {
    if (!user) {
      await handleGoogleLogin();
      return;
    }
    setBusySaveProject(true);
    setBanner(null);
    try {
      const updatedProject: StoryProject = {
        ...project,
        ownerId: user.uid,
        watermarkPresetId: activeWatermark.id,
        sceneCount: scenes.length,
        totalDurationSec: scenes.reduce((sum, s) => sum + (s.durationSec || 6), 0),
      };
      const updatedScenes = scenes.map((s) => ({ ...s, ownerId: user.uid, projectId: project.id }));
      await saveStoryProjectAndScenes(user.uid, updatedProject, updatedScenes);
      const refreshed = await fetchUserProjects(user.uid);
      setProjects(refreshed);
      setProject(updatedProject);
      setBanner({ type: 'ok', text: `Proyek "${project.title}" berhasil disimpan ke cloud.` });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan proyek ke Firestore.',
      });
    } finally {
      setBusySaveProject(false);
    }
  };

  const handleOpenCloudProject = async (selected: StoryProject) => {
    if (!user) return;
    setBanner(null);
    try {
      const loadedScenes = await fetchProjectScenes(user.uid, selected.id);
      const hydrated = await Promise.all(
        loadedScenes.map(async (s) => {
          const [cachedImg, cachedAudio] = await Promise.all([
            getCachedAsset(`img_${s.id}`),
            getCachedAsset(`audio_${s.id}`),
          ]);
          return {
            ...s,
            atmosphereEffect: s.atmosphereEffect || 'sunbeams',
            localImageDataUrl: cachedImg || undefined,
            localAudioDataUrl: cachedAudio || undefined,
            audioStatus: cachedAudio ? 'ready' : s.audioStatus,
          } as StoryScene;
        }),
      );
      setProject(selected);
      setScenes(hydrated.length > 0 ? hydrated : createInitialScenes(selected.id, user.uid));
      setActiveSceneIndex(0);
      const matchedWm = watermarkPresets.find((w) => w.id === selected.watermarkPresetId);
      if (matchedWm) setActiveWatermark(matchedWm);
      setActiveTab('studio');
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal membuka proyek.',
      });
    }
  };

  const handleSaveWatermarkPreset = async (preset: WatermarkPreset) => {
    const nextList = watermarkPresets.some((p) => p.id === preset.id)
      ? watermarkPresets.map((p) => (p.id === preset.id ? preset : p))
      : [...watermarkPresets, preset];
    setWatermarkPresets(nextList);
    setActiveWatermark(preset);

    if (user) {
      await saveWatermarkPreset(user.uid, { ...preset, ownerId: user.uid });
    }
  };

  const handleDeleteWatermarkPreset = async (presetId: string) => {
    setWatermarkPresets((prev) => prev.filter((p) => p.id !== presetId));
    if (user) {
      await deleteWatermarkPreset(user.uid, presetId);
    }
  };

  const handleSceneImageUpload = (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl && scenes[idx]) {
        await putCachedAsset(`img_${scenes[idx].id}`, dataUrl);
        updateSceneAt(idx, {
          visualSourceType: 'upload',
          localImageDataUrl: dataUrl,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCustomMusicUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCustomMusicDataUrl(String(reader.result || ''));
      setBanner({ type: 'ok', text: `Musik latar "${file.name}" dimuat ke mixer audio.` });
    };
    reader.readAsDataURL(file);
  };

  const activeScene = scenes[activeSceneIndex] || scenes[0];

  return (
    <div className="min-h-screen bg-[#0B0E14] text-[#F3F4F6] flex flex-col">
      {/* Strict 3-Zone Single-Row Top Bar Contract */}
      <header className="border-b border-white/8 bg-[#0B0E14]/95 sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('studio')}
            className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 font-display cursor-pointer"
          >
            KisahStudio
          </button>

          {/* Zone 2: 4 single-line navigation links */}
          <nav className="flex items-center gap-6 overflow-x-auto">
            {(
              [
                { id: 'studio', label: 'Studio' },
                { id: 'projects', label: 'Proyek' },
                { id: 'watermark', label: 'Watermark' },
                { id: 'integrations', label: 'Integrasi' },
              ] as { id: StudioTab; label: string }[]
            ).map((nav) => {
              const active = activeTab === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setActiveTab(nav.id)}
                  className={`py-5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-[#E5A93C] text-white'
                      : 'border-transparent text-neutral-400 hover:text-neutral-100'
                  }`}
                >
                  {nav.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={handleSaveProjectToCloud}
                disabled={busySaveProject}
                className="flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] rounded-lg hover:bg-[#F0B84E] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{busySaveProject ? 'Menyimpan...' : 'Simpan Proyek'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleGoogleLogin('basic')}
                disabled={!authReady}
                className="px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] rounded-lg hover:bg-[#F0B84E] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                Masuk Google
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-6 space-y-6">
        {banner && (
          <div
            className={`flex items-center justify-between gap-4 px-4 py-3 rounded-xl border text-xs ${
              banner.type === 'ok'
                ? 'bg-emerald-950/35 border-emerald-500/30 text-emerald-300'
                : 'bg-red-950/35 border-red-500/30 text-red-300'
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-neutral-400 hover:text-white shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {activeTab === 'studio' && (
          <>
            {!user ? (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border border-[#E5A93C]/25 bg-[#141821] text-xs">
                <span className="text-neutral-300">
                  Masuk dengan akun Google terdaftar untuk membuat cerita AI, ilustrasi adegan, dan sulih suara.
                </span>
                <button
                  type="button"
                  onClick={() => handleGoogleLogin('basic')}
                  disabled={!authReady}
                  className="px-3.5 py-1.5 font-semibold bg-[#E5A93C] text-[#0B0E14] rounded-lg hover:bg-[#F0B84E] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  Masuk Google
                </button>
              </div>
            ) : accessStatus && !accessStatus.authorized ? (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border border-amber-500/30 bg-amber-950/25 text-xs text-amber-200">
                <span>
                  Akses fitur AI dibatasi oleh pemilik aplikasi. Hubungi pemilik agar email{' '}
                  <strong className="font-mono">{user.email}</strong> ditambahkan ke daftar izin.
                </span>
                <button
                  type="button"
                  onClick={refreshAccessStatus}
                  className="px-3 py-1.5 border border-amber-400/35 rounded-lg hover:bg-amber-500/15 transition-colors cursor-pointer"
                >
                  Periksa Ulang Izin
                </button>
              </div>
            ) : accessStatus?.isOwner ? (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-white/8 bg-[#141821] text-xs">
                <span className="text-neutral-300">
                  Mode Pemilik Aktif (<span className="text-[#E5A93C] font-medium">{user.email}</span>) · Fitur AI terkunci hanya untuk email yang Anda izinkan.
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('integrations')}
                  className="px-3 py-1 border border-white/15 rounded-lg text-neutral-200 hover:bg-white/5 transition-colors cursor-pointer"
                >
                  Kelola Akses Pengguna
                </button>
              </div>
            ) : null}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Sidebar: Story Prompt & Scene Builder */}
            <aside className="lg:col-span-4 space-y-6">
              <section className="bg-[#141821] border border-white/8 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-white/8 pb-3">
                  <h1 className="text-base font-semibold text-white">Generator Cerita Gemini</h1>
                  <span className="text-xs text-neutral-400 font-mono">{project.aspectRatio}</span>
                </div>

                {/* Quick Starter Templates */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-neutral-400">
                    Contoh Tema Sejarah & Mitologi
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {STARTER_PROMPTS.map((sp) => (
                      <button
                        key={sp.title}
                        type="button"
                        onClick={() =>
                          updateProject({
                            title: sp.title,
                            topic: sp.topic,
                            visualStyle: sp.style,
                          })
                        }
                        className="px-2.5 py-1 text-xs bg-[#0B0E14] border border-white/10 text-neutral-300 hover:text-white hover:border-[#E5A93C]/50 rounded-md transition-colors text-left"
                      >
                        {sp.title.split(':')[0]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                    Tema atau Ide Cerita Episode
                  </label>
                  <textarea
                    rows={3}
                    value={project.topic}
                    maxLength={600}
                    onChange={(e) => updateProject({ topic: e.target.value })}
                    placeholder="Contoh: Kisah mitologi Norse tentang runtuhnya Asgard saat Ragnarok..."
                    className="w-full px-3 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#E5A93C]"
                  />
                  {importedScript && (
                    <p className="text-[11px] text-[#E5A93C] mt-1">
                      Naskah dari Google Docs/Sheets siap diadaptasi ({importedScript.length} karakter).
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">
                      Bahasa Narasi
                    </label>
                    <select
                      value={project.language}
                      onChange={(e) => updateProject({ language: e.target.value })}
                      className="w-full px-2.5 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-white"
                    >
                      {STORY_LANGUAGES.map((l) => (
                        <option key={l.value} value={l.value}>
                          {l.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-neutral-300 mb-1">
                        Durasi Video (Menit)
                      </label>
                      <select
                        value={isCustomMinutes ? 'custom' : String(targetMinutes)}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === 'custom') {
                            setIsCustomMinutes(true);
                            return;
                          }
                          setIsCustomMinutes(false);
                          const mins = Number(val);
                          setTargetMinutes(mins);
                        }}
                        className="w-full px-2.5 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-white font-mono"
                      >
                        <option value="0.5">0.5 Menit (Shorts 30s)</option>
                        <option value="1">1 Menit (60s)</option>
                        <option value="2">2 Menit</option>
                        <option value="3">3 Menit</option>
                        <option value="5">5 Menit</option>
                        <option value="8">8 Menit (Mid-roll)</option>
                        <option value="10">10 Menit</option>
                        <option value="custom">Kustom (Menit)...</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-neutral-300 mb-1">
                        Jumlah Adegan
                      </label>
                      <select
                        value={String(targetScenes)}
                        onChange={(e) => {
                          const v = e.target.value;
                          setTargetScenes(v === 'auto' ? 'auto' : Number(v));
                        }}
                        className="w-full px-2.5 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-white font-mono"
                      >
                        <option value="auto">Otomatis (Sesuai Konten)</option>
                        {[3, 4, 5, 6, 8, 10, 12, 14, 16, 18].map((n) => (
                          <option key={n} value={n}>
                            {n} Adegan
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {isCustomMinutes && (
                    <div>
                      <label className="block text-xs font-medium text-neutral-300 mb-1">
                        Masukkan Durasi Kustom (0.5 – 15 Menit)
                      </label>
                      <input
                        type="number"
                        min={0.5}
                        max={15}
                        step={0.5}
                        value={targetMinutes}
                        onChange={(e) => {
                          const mins = Math.min(Math.max(Number(e.target.value) || 1, 0.5), 15);
                          setTargetMinutes(mins);
                        }}
                        className="w-full px-3 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-white font-mono tabular-nums focus:outline-none focus:border-[#E5A93C]"
                      />
                    </div>
                  )}

                  <p className="text-[11px] text-neutral-400 font-mono tabular-nums">
                    Target: {targetMinutes} menit ({Math.round(targetMinutes * 60)}s) ·{' '}
                    {targetScenes === 'auto'
                      ? 'Adegan otomatis sesuai alur cerita'
                      : `${targetScenes} adegan`}{' '}
                    · ~{Math.round(targetMinutes * 140)} kata narasi
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">
                    Gaya Visual Sinematik
                  </label>
                  <select
                    value={project.visualStyle}
                    onChange={(e) => updateProject({ visualStyle: e.target.value })}
                    className="w-full px-2.5 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-white"
                  >
                    {VISUAL_STYLES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">
                      Suara Narator TTS
                    </label>
                    <select
                      value={project.voiceName}
                      onChange={(e) => updateProject({ voiceName: e.target.value as VoiceName })}
                      className="w-full px-2.5 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-white"
                    >
                      {VOICE_OPTIONS.map((v) => (
                        <option key={v.value} value={v.value}>
                          {v.value}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">
                      Musik Latar (Bebas Royalti)
                    </label>
                    <select
                      value={project.musicMood}
                      onChange={(e) => updateProject({ musicMood: e.target.value as MusicMood })}
                      className="w-full px-2.5 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-white"
                    >
                      {MUSIC_MOOD_OPTIONS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <label className="flex items-center gap-1.5 text-xs text-neutral-300 hover:text-white cursor-pointer">
                    <Music className="w-3.5 h-3.5 text-[#E5A93C]" />
                    <span>{customMusicDataUrl ? 'Ganti Audio Latar' : 'Unggah Musik MP3/WAV'}</span>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={handleCustomMusicUpload}
                      className="hidden"
                    />
                  </label>
                  {customMusicDataUrl && (
                    <button
                      type="button"
                      onClick={() => setCustomMusicDataUrl(null)}
                      className="text-xs text-neutral-400 hover:text-white"
                    >
                      Reset
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleGenerateStoryboard}
                    disabled={busyStoryboard || busyBatchVisuals}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] rounded-lg hover:bg-[#F0B84E] disabled:opacity-60 transition-colors"
                  >
                    {busyStoryboard ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    <span>
                      {busyStoryboard
                        ? 'Menyusun Naskah & Adegan...'
                        : 'Buat Naskah & Storyboard Otomatis'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      generateUniqueVisualsForScenes(
                        scenes,
                        project.visualStyle,
                        project.aspectRatio,
                        project.title,
                      )
                    }
                    disabled={busyBatchVisuals || busyStoryboard || scenes.length === 0}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium border border-white/15 text-white hover:bg-white/5 disabled:opacity-50 rounded-lg transition-colors"
                  >
                    {busyBatchVisuals ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E5A93C]" />
                    ) : (
                      <Film className="w-3.5 h-3.5 text-[#E5A93C]" />
                    )}
                    <span>
                      {busyBatchVisuals
                        ? 'Menggambar Visual Unik Tiap Adegan...'
                        : 'Buat Visual Unik Semua Adegan'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleBatchProduceAllAudioAndArt}
                    disabled={busyBatchMedia || scenes.length === 0}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium border border-white/15 text-white hover:bg-white/5 disabled:opacity-50 rounded-lg transition-colors"
                  >
                    {busyBatchMedia ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <AudioLines className="w-3.5 h-3.5 text-[#E5A93C]" />
                    )}
                    <span>
                      {busyBatchMedia
                        ? 'Membuat Sulih Suara...'
                        : 'Hasilkan Suara Narasi Semua Adegan'}
                    </span>
                  </button>
                </div>
              </section>

              {/* Storyboard Scenes List */}
              <section className="bg-[#141821] border border-white/8 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-white/8 pb-3">
                  <h2 className="text-sm font-semibold text-white">Daftar Adegan</h2>
                  <button
                    type="button"
                    onClick={() => {
                      const motionCycle: CameraMotion[] = [
                        'zoom-in',
                        'pan-right',
                        'tilt-up',
                        'zoom-out',
                        'pan-left',
                        'drift-diagonal',
                        'pulse-beat',
                      ];
                      const atmoCycle: AtmosphereEffect[] = [
                        'sunbeams',
                        'mist',
                        'embers',
                        'stars',
                        'rain',
                        'light-leak',
                        'snow',
                      ];
                      const presetCycle = PRESET_BACKDROPS.map((b) => b.key);
                      const nextIdx = scenes.length;
                      const newScene: StoryScene = {
                        id: `sc_${Date.now()}`,
                        ownerId: user?.uid || 'local',
                        projectId: project.id,
                        orderIndex: nextIdx,
                        chapterTitle: `Adegan ${nextIdx + 1}`,
                        narrationText: 'Tulis narasi lanjutan cerita di sini.',
                        visualPrompt: 'Lanskap bersejarah sinematik dengan pencahayaan dramatis',
                        cameraMotion: motionCycle[nextIdx % motionCycle.length],
                        atmosphereEffect: atmoCycle[nextIdx % atmoCycle.length],
                        durationSec: 6,
                        visualSourceType: 'preset',
                        presetAssetKey: presetCycle[nextIdx % presetCycle.length] || 'nusantara',
                        svgMarkup: '',
                        audioStatus: 'pending',
                      };
                      setScenes((prev) => [...prev, newScene]);
                      setActiveSceneIndex(scenes.length);
                    }}
                    className="flex items-center gap-1 text-xs text-[#E5A93C] hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Adegan</span>
                  </button>
                </div>

                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {scenes.map((s, idx) => {
                    const active = idx === activeSceneIndex;
                    const thumbSrc = getSceneThumbnailSrc(s);
                    return (
                      <div
                        key={s.id}
                        className={`p-2.5 rounded-lg border transition-colors ${
                          active
                            ? 'border-[#E5A93C] bg-[#E5A93C]/8'
                            : 'border-white/8 bg-[#0B0E14] hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <button
                            type="button"
                            onClick={() => setActiveSceneIndex(idx)}
                            className="flex items-start gap-2.5 flex-1 text-left min-w-0"
                          >
                            <img
                              src={thumbSrc}
                              alt={s.chapterTitle}
                              className="w-16 h-10 rounded object-cover shrink-0 border border-white/10 bg-[#141821]"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-white truncate">
                                {String(idx + 1).padStart(2, '0')}. {s.chapterTitle}
                              </p>
                              <p className="text-[11px] text-neutral-400 mt-0.5 line-clamp-1">
                                {s.narrationText}
                              </p>
                              <p className="text-[11px] text-neutral-500 mt-1 font-mono tabular-nums truncate">
                                {s.durationSec}s · {s.cameraMotion} · {s.atmosphereEffect || 'sunbeams'} ·{' '}
                                {s.audioStatus === 'ready' ? 'Suara Siap' : 'Belum Ada Suara'}
                              </p>
                            </div>
                          </button>

                          {scenes.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                setScenes((prev) => prev.filter((_, i) => i !== idx));
                                setActiveSceneIndex((curr) => Math.max(0, curr - 1));
                              }}
                              aria-label="Hapus adegan"
                              className="p-1 text-neutral-500 hover:text-red-400 shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </aside>

            {/* Right Workspace: Video Monitor + Scene Editor + Monetization */}
            <div className="lg:col-span-8 space-y-6">
              <StudioCanvas
                scenes={scenes}
                activeSceneIndex={activeSceneIndex}
                onSelectScene={setActiveSceneIndex}
                aspectRatio={project.aspectRatio}
                onChangeAspectRatio={(r: AspectRatio) => updateProject({ aspectRatio: r })}
                watermark={activeWatermark}
                musicMood={project.musicMood}
                customMusicDataUrl={customMusicDataUrl}
                showSubtitles={showSubtitles}
                onToggleSubtitles={() => setShowSubtitles((v) => !v)}
                onExportVideo={handleExportVideo}
                exportProgress={exportProgress}
              />

              {/* Active Scene Inspector */}
              {activeScene && (
                <section className="bg-[#141821] border border-white/8 rounded-xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-3">
                    <div>
                      <h2 className="text-sm font-semibold text-white">
                        Penyunting Adegan {activeSceneIndex + 1}
                      </h2>
                      <p className="text-xs text-neutral-400">
                        Sesuaikan narasi, pilih latar sinematik, buat ilustrasi vektor AI, dan hasilkan sulih suara.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRewriteSceneNarration(activeSceneIndex)}
                        disabled={busySceneId === activeScene.id}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-white/10 text-neutral-200 hover:text-white rounded-lg transition-colors"
                      >
                        <Wand2 className="w-3.5 h-3.5 text-[#E5A93C]" />
                        <span>Poles Narasi</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleGenerateSceneSvg(activeSceneIndex)}
                        disabled={busySceneId === activeScene.id}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-white/10 text-neutral-200 hover:text-white rounded-lg transition-colors"
                      >
                        <Film className="w-3.5 h-3.5 text-[#E5A93C]" />
                        <span>Ilustrasi Vektor AI</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleGenerateSceneTts(activeSceneIndex)}
                        disabled={busySceneId === activeScene.id}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] rounded-lg hover:bg-[#F0B84E] disabled:opacity-50 transition-colors"
                      >
                        {busySceneId === activeScene.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <AudioLines className="w-3.5 h-3.5" />
                        )}
                        <span>Buat Suara TTS</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-neutral-300 mb-1">
                        Judul Babak (Chapter)
                      </label>
                      <input
                        type="text"
                        value={activeScene.chapterTitle}
                        maxLength={100}
                        onChange={(e) =>
                          updateSceneAt(activeSceneIndex, { chapterTitle: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#E5A93C]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-neutral-300 mb-1">
                          Gerak Kamera
                        </label>
                        <select
                          value={activeScene.cameraMotion}
                          onChange={(e) =>
                            updateSceneAt(activeSceneIndex, {
                              cameraMotion: e.target.value as CameraMotion,
                            })
                          }
                          className="w-full px-2.5 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-white"
                        >
                          <option value="zoom-in">Zoom In Halus</option>
                          <option value="zoom-out">Zoom Out Epik</option>
                          <option value="pan-left">Pan ke Kiri</option>
                          <option value="pan-right">Pan ke Kanan</option>
                          <option value="drift-diagonal">Geser Diagonal</option>
                          <option value="tilt-up">Tilt ke Atas</option>
                          <option value="pulse-beat">Detak Sinematik (Pulse)</option>
                          <option value="static">Statis</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-neutral-300 mb-1">
                          Efek Atmosfer
                        </label>
                        <select
                          value={activeScene.atmosphereEffect || 'sunbeams'}
                          onChange={(e) =>
                            updateSceneAt(activeSceneIndex, {
                              atmosphereEffect: e.target.value as AtmosphereEffect,
                            })
                          }
                          className="w-full px-2.5 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-white"
                        >
                          <option value="sunbeams">Sinar Cahaya & Debu Emas</option>
                          <option value="mist">Kabut Bergerak</option>
                          <option value="embers">Bara Api Epik</option>
                          <option value="stars">Bintang Berkelip</option>
                          <option value="rain">Hujan Badai & Kilat</option>
                          <option value="snow">Salju / Abu Melayang</option>
                          <option value="light-leak">Kilau Film Hangat</option>
                          <option value="none">Tanpa Efek</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-neutral-300 mb-1">
                          Durasi (detik)
                        </label>
                        <input
                          type="number"
                          min={2}
                          max={120}
                          step={0.5}
                          value={activeScene.durationSec}
                          onChange={(e) =>
                            updateSceneAt(activeSceneIndex, {
                              durationSec: Math.max(2, Number(e.target.value) || 6),
                            })
                          }
                          className="w-full px-2.5 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-white font-mono tabular-nums"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">
                      Teks Narasi & Subtitle Adegan
                    </label>
                    <textarea
                      rows={3}
                      value={activeScene.narrationText}
                      maxLength={2000}
                      onChange={(e) =>
                        updateSceneAt(activeSceneIndex, {
                          narrationText: e.target.value,
                          audioStatus: 'pending',
                        })
                      }
                      className="w-full px-3 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#E5A93C]"
                    />
                  </div>

                  {/* Visual Source Selector */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-medium text-neutral-300">
                        Visual Pendukung Adegan (Klik Preset, Ilustrasi Vektor, atau Unggah)
                      </label>
                      <label className="flex items-center gap-1.5 text-xs text-[#E5A93C] hover:underline cursor-pointer">
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>Unggah Gambar Sendiri</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleSceneImageUpload(activeSceneIndex, e)}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {PRESET_BACKDROPS.map((b) => {
                        const isSelected =
                          activeScene.visualSourceType === 'preset' &&
                          activeScene.presetAssetKey === b.key;
                        return (
                          <button
                            key={b.key}
                            type="button"
                            onClick={() =>
                              updateSceneAt(activeSceneIndex, {
                                visualSourceType: 'preset',
                                presetAssetKey: b.key,
                              })
                            }
                            className={`group relative rounded-lg overflow-hidden border text-left transition-colors ${
                              isSelected
                                ? 'border-[#E5A93C]'
                                : 'border-white/10 hover:border-white/30'
                            }`}
                          >
                            <img
                              src={b.url}
                              alt={b.label}
                              referrerPolicy="no-referrer"
                              className="w-full h-16 object-cover"
                            />
                            <div className="p-1.5 bg-[#0B0E14]">
                              <p className="text-[11px] text-neutral-200 truncate">{b.label}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-neutral-400 mb-1">
                        Prompt Visual untuk Ilustrasi Vektor AI
                      </label>
                      <input
                        type="text"
                        value={activeScene.visualPrompt}
                        maxLength={800}
                        onChange={(e) =>
                          updateSceneAt(activeSceneIndex, { visualPrompt: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-neutral-200 focus:outline-none focus:border-[#E5A93C]"
                      />
                    </div>
                  </div>

                  {activeScene.localAudioDataUrl && (
                    <div className="pt-2 border-t border-white/8 flex items-center gap-3">
                      <span className="text-xs text-neutral-400 shrink-0">Audio Narasi:</span>
                      <audio controls src={activeScene.localAudioDataUrl} className="h-8 w-full" />
                    </div>
                  )}
                </section>
              )}

              <MonetizationPanel
                project={project}
                scenes={scenes}
                watermark={activeWatermark}
                onUpdateProject={updateProject}
              />
            </div>
          </div>
          </>
        )}

        {activeTab === 'projects' && (
          <ProjectsView
            projects={projects}
            activeProjectId={project.id}
            loading={loadingProjects}
            isAuthenticated={Boolean(user)}
            onSelectProject={handleOpenCloudProject}
            onCreateNewProject={() => {
              const fresh = createInitialProject(user?.uid || 'local');
              setProject(fresh);
              setScenes(createInitialScenes(fresh.id, user?.uid || 'local'));
              setActiveSceneIndex(0);
              setActiveTab('studio');
            }}
            onDeleteProject={async (id) => {
              setProjects((prev) => prev.filter((p) => p.id !== id));
              if (user) {
                await deleteStoryProject(user.uid, id);
              }
            }}
          />
        )}

        {activeTab === 'watermark' && (
          <WatermarkStudio
            activeWatermark={activeWatermark}
            savedPresets={watermarkPresets}
            isAuthenticated={Boolean(user)}
            accessToken={accessToken}
            onConnectYouTube={() => handleGoogleLogin('all')}
            onChangeActiveWatermark={setActiveWatermark}
            onSavePreset={handleSaveWatermarkPreset}
            onDeletePreset={handleDeleteWatermarkPreset}
          />
        )}

        {activeTab === 'integrations' && (
          <IntegrationsHub
            user={user}
            accessToken={accessToken}
            accessStatus={accessStatus}
            onRefreshAccess={refreshAccessStatus}
            onGoogleSignIn={handleGoogleLogin}
            project={project}
            scenes={scenes}
            activeSceneIndex={activeSceneIndex}
            watermark={activeWatermark}
            customMusicDataUrl={customMusicDataUrl}
            showSubtitles={showSubtitles}
            onImportScriptText={(title, scriptText) => {
              updateProject({
                title: title.slice(0, 140),
                topic: `Adaptasi cerita dari dokumen: ${title}`,
              });
              setImportedScript(scriptText);
              setActiveTab('studio');
            }}
            onApplyDriveImageToScene={async (idx, dataUrl) => {
              if (scenes[idx]) {
                await putCachedAsset(`img_${scenes[idx].id}`, dataUrl);
                updateSceneAt(idx, {
                  visualSourceType: 'upload',
                  localImageDataUrl: dataUrl,
                });
              }
            }}
            onUpdateProject={updateProject}
            onRequestConfirm={setConfirmDialog}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/8 py-4 px-6">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-500">
          <span>KisahStudio · Studio Storytelling YouTube 16:9 & 9:16</span>
          {user && (
            <div className="flex items-center gap-4">
              <span>{user.email}</span>
              <button
                type="button"
                onClick={async () => {
                  await googleSignOut();
                  setBanner({ type: 'ok', text: 'Anda telah keluar dari akun Google.' });
                }}
                className="text-neutral-400 hover:text-white transition-colors"
              >
                Keluar
              </button>
            </div>
          )}
        </div>
      </footer>

      <ConfirmActionModal dialog={confirmDialog} onClose={() => setConfirmDialog(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudioApp />
    </ErrorBoundary>
  );
}
