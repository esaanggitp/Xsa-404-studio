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
  GeminiQuotaStatus,
  MusicMood,
  StoryProject,
  StoryScene,
  VoiceName,
  WatermarkPreset,
} from './types/studio';
import {
  DEFAULT_WATERMARK_PRESET,
  getMusicMoodLabel,
  getPresetBackdropLabel,
  MUSIC_MOOD_OPTIONS,
  PRESET_BACKDROPS,
  STARTER_PROMPTS,
  STORY_LANGUAGES,
  VISUAL_STYLE_ITEMS,
  VOICE_OPTIONS,
} from './constants/presets';
import {
  ApiResponseError,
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
  parseApiJsonResponse,
  saveStoryProjectAndScenes,
  saveWatermarkPreset,
  testFirestoreConnection,
} from './lib/firebase';
import { getCachedAsset, putCachedAsset } from './lib/mediaCache';
import { exportStoryVideo, getSceneThumbnailSrc } from './lib/videoRenderer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ConfirmActionModal } from './components/ConfirmActionModal';
import { LoginGate } from './components/LoginGate';
import { StudioCanvas } from './components/StudioCanvas';
import { WatermarkStudio } from './components/WatermarkStudio';
import { MonetizationPanel } from './components/MonetizationPanel';
import { IntegrationsHub } from './components/IntegrationsHub';
import { ProjectsView } from './components/ProjectsView';
import { PreferencesControls } from './components/PreferencesControls';
import { GeminiQuotaMonitor } from './components/GeminiQuotaMonitor';
import {
  AppPreferencesProvider,
  formatMsg,
  UiLanguage,
  useAppPreferences,
} from './contexts/AppPreferencesContext';

type StudioTab = 'studio' | 'projects' | 'watermark' | 'integrations';

function createInitialProject(uid = 'local', uiLang: UiLanguage = 'id'): StoryProject {
  const id = `proj_${Date.now()}`;
  const isEn = uiLang === 'en';
  return {
    id,
    ownerId: uid,
    title: isEn
      ? 'The Palapa Oath & Majapahit Maritime Glory'
      : 'Sumpah Palapa & Kejayaan Maritim Majapahit',
    topic: isEn
      ? 'The true chronicle of Prime Minister Gajah Mada uniting the archipelago through the Palapa Oath and the 14th-century Majapahit naval fleet.'
      : 'Kisah nyata strategi Mahapatih Gajah Mada menyatukan Nusantara melalui Sumpah Palapa dan armada laut Majapahit abad ke-14.',
    language: isEn ? 'English' : 'Indonesian',
    visualStyle: 'Arsip Kerajaan Nusantara Epik',
    aspectRatio: '16:9',
    voiceName: 'Charon',
    voiceStyle: isEn
      ? 'Authoritative, cinematic, and calm like a historical documentary narrator'
      : 'Berwibawa, sinematik, dan tenang seperti narator film dokumenter sejarah',
    musicMood: 'ancient-mystic',
    watermarkPresetId: DEFAULT_WATERMARK_PRESET.id,
    status: 'draft',
    seoTitle: isEn
      ? 'Secret of the Palapa Oath: How Majapahit Ruled the Nusantara Seas'
      : 'Rahasia Sumpah Palapa: Bagaimana Majapahit Menguasai Lautan Nusantara',
    seoDescription: isEn
      ? 'Exploring the maritime strategy and diplomacy of Mahapatih Gajah Mada in building the Majapahit Empire during the 14th century.'
      : 'Menelusuri strategi maritim dan diplomasi Mahapatih Gajah Mada dalam membangun kejayaan Kerajaan Majapahit pada abad ke-14.',
    seoTags: isEn
      ? ['nusantara history', 'majapahit', 'gajah mada', 'palapa oath', 'history documentary']
      : ['sejarah nusantara', 'majapahit', 'gajah mada', 'sumpah palapa', 'dokumenter sejarah'],
    monetizationSyntheticDisclosure: true,
    monetizationOriginalityChecked: true,
    driveVideoFileId: '',
    youtubeVideoId: '',
    calendarEventId: '',
    sceneCount: 3,
    totalDurationSec: 21,
  };
}

function createInitialScenes(
  projectId: string,
  uid = 'local',
  uiLang: UiLanguage = 'id',
): StoryScene[] {
  const isEn = uiLang === 'en';
  return [
    {
      id: `sc_${Date.now()}_1`,
      ownerId: uid,
      projectId,
      orderIndex: 0,
      chapterTitle: isEn
        ? 'Opening: Echoes in the Grand Pavilion'
        : 'Pembuka: Gema di Pendopo Agung',
      narrationText: isEn
        ? 'In 1336 AD, before the nobles of the Majapahit Empire, a commander swore a sacred vow that would reshape the map of Southeast Asia.'
        : 'Tahun 1336 Masehi, di hadapan para pembesar Kerajaan Majapahit, seorang panglima mengucapkan ikrar yang kelak mengubah peta Asia Tenggara.',
      visualPrompt:
        'Majestic Majapahit stone temple shrouded in morning mist with golden rays of sunlight',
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
      chapterTitle: isEn ? 'The Jong Fleet Across the Seas' : 'Armada Jong di Lautan',
      narrationText: isEn
        ? 'Not relying on land forces alone, Majapahit built colossal jong ships connecting the spice routes from Sumatra to the Maluku islands.'
        : 'Tidak hanya mengandalkan pasukan darat, Majapahit membangun kapal-kapal jong raksasa yang menghubungkan jalur rempah dari Sumatera hingga Maluku.',
      visualPrompt:
        'Silhouette of ancient Nusantara sailing ship crossing misty ocean at golden dusk',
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
      chapterTitle: isEn ? 'Legacy of Archipelago Unity' : 'Warisan Persatuan Nusantara',
      narrationText: isEn
        ? 'The Palapa Oath stands as a timeless reminder that grand visions demand years of perseverance before history records their triumph.'
        : 'Sumpah Palapa menjadi pengingat bahwa visi besar membutuhkan ketekunan bertahun-tahun sebelum sejarah mencatat hasilnya.',
      visualPrompt:
        'Ancient brass astrolabe and navigation maps on wooden desk under dramatic documentary lighting',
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

const CAMERA_MOTION_KEYS: CameraMotion[] = [
  'zoom-in',
  'zoom-out',
  'pan-left',
  'pan-right',
  'drift-diagonal',
  'tilt-up',
  'pulse-beat',
  'static',
];

const ATMOSPHERE_KEYS: AtmosphereEffect[] = [
  'sunbeams',
  'mist',
  'embers',
  'stars',
  'rain',
  'snow',
  'light-leak',
  'none',
];

function StudioApp() {
  const { t, uiLang } = useAppPreferences();
  const [activeTab, setActiveTab] = useState<StudioTab>('studio');
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [hasYouTubeScope, setHasYouTubeScope] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  const [projects, setProjects] = useState<StoryProject[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [watermarkPresets, setWatermarkPresets] = useState<WatermarkPreset[]>([
    DEFAULT_WATERMARK_PRESET,
  ]);
  const [activeWatermark, setActiveWatermark] = useState<WatermarkPreset>(DEFAULT_WATERMARK_PRESET);

  const initialProj = useMemo(() => createInitialProject('local', uiLang), []);
  const [project, setProject] = useState<StoryProject>(initialProj);
  const [scenes, setScenes] = useState<StoryScene[]>(() =>
    createInitialScenes(initialProj.id, 'local', uiLang),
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
  const [ttsProgress, setTtsProgress] = useState<{ done: number; total: number } | null>(null);
  const [busySceneId, setBusySceneId] = useState<string | null>(null);
  const [busySaveProject, setBusySaveProject] = useState(false);
  const [exportProgress, setExportProgress] = useState({ active: false, percent: 0, label: '' });

  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [accessStatus, setAccessStatus] = useState<AccessStatusInfo | null>(null);
  const [quotaStatus, setQuotaStatus] = useState<GeminiQuotaStatus | null>(null);
  const [loadingQuota, setLoadingQuota] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(false);

  const refreshQuotaStatus = async () => {
    setLoadingQuota(true);
    try {
      const res = await fetchWithAuth('/api/quota/status');
      if (res.ok) {
        const data = await parseApiJsonResponse<GeminiQuotaStatus>(
          res,
          'Gagal memuat status kuota.',
        );
        setQuotaStatus(data);
      }
    } catch {
      // ignore transient network errors on background monitor refresh
    } finally {
      setLoadingQuota(false);
    }
  };

  const refreshAccessStatus = async () => {
    setCheckingAccess(true);
    try {
      const res = await fetchWithAuth('/api/access/status');
      const data = await parseApiJsonResponse<AccessStatusInfo>(
        res,
        'Gagal memeriksa izin akses akun.',
      );
      setAccessStatus(data);
      if (data?.quota) {
        setQuotaStatus(data.quota);
      }
    } catch (err) {
      setAccessStatus(null);
      if (
        err instanceof ApiResponseError &&
        (err.kind === 'session_cookie' || err.kind === 'static_spa')
      ) {
        setBanner({ type: 'err', text: err.message });
      }
    } finally {
      setCheckingAccess(false);
    }
  };

  useEffect(() => {
    const onQuotaHeader = (ev: Event) => {
      const detail = (ev as CustomEvent<{ limit: number; remaining: number; resetInSec: number }>)
        .detail;
      if (!detail || !Number.isFinite(detail.limit)) return;
      setQuotaStatus((prev) =>
        prev
          ? {
              ...prev,
              user: {
                ...prev.user,
                limit: detail.limit,
                remaining: detail.remaining,
                used: Math.max(0, detail.limit - detail.remaining),
                resetInSec: detail.resetInSec,
              },
            }
          : prev,
      );
    };
    window.addEventListener('kisahstudio:quota-header', onQuotaHeader);
    return () => window.removeEventListener('kisahstudio:quota-header', onQuotaHeader);
  }, []);

  useEffect(() => {
    if (user && activeTab === 'integrations') {
      refreshQuotaStatus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, user?.uid]);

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
            text: err instanceof Error ? err.message : t.messages.firestoreLoadErr,
          });
        } finally {
          setLoadingProjects(false);
        }
      } else {
        setAccessStatus(null);
        setQuotaStatus(null);
        setCheckingAccess(false);
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateProject = (patch: Partial<StoryProject>) => {
    setProject((prev) => ({ ...prev, ...patch }));
  };

  const updateSceneAt = (idx: number, patch: Partial<StoryScene>) => {
    setScenes((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const handleGoogleLogin = async (
    mode: GoogleSignInMode = 'basic',
  ): Promise<string | null> => {
    setBanner(null);
    try {
      const {
        user: signedInUser,
        accessToken: token,
        hasYouTubeScope: ytGranted,
      } = await googleSignIn(mode);
      setUser(signedInUser);
      setAccessToken(token || null);
      setHasYouTubeScope(ytGranted);
      setBanner({
        type: 'ok',
        text: formatMsg(t.messages.signedInAs, {
          name: signedInUser.displayName || signedInUser.email || '',
        }),
      });
      return token || null;
    } catch (err: any) {
      const code = String(err?.code || '');
      let msg = err instanceof Error ? err.message : t.messages.authCancelled;
      if (code.includes('unauthorized-domain')) {
        msg = t.messages.unauthorizedDomain;
      } else if (code.includes('popup-closed-by-user')) {
        msg = t.messages.popupBlocked;
      }
      setBanner({
        type: 'err',
        text: msg,
      });
      return null;
    }
  };

  const ensureAiAccessOrNotify = (): boolean => {
    if (!user) {
      setBanner({
        type: 'err',
        text: t.messages.loginRequiredAi,
      });
      return false;
    }
    if (accessStatus && !accessStatus.authorized) {
      setBanner({
        type: 'err',
        text: accessStatus.reason || t.messages.aiRestricted,
      });
      return false;
    }
    return true;
  };

  const handleGenerateStoryboard = async () => {
    if (!ensureAiAccessOrNotify()) return;
    if (!project.topic.trim() || project.topic.trim().length < 3) {
      setBanner({ type: 'err', text: t.messages.enterTopicFirst });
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
      const data = await parseApiJsonResponse(res, t.messages.storyboardFailed);
      if (!res.ok) throw new Error(data.error || t.messages.storyboardFailed);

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
        chapterTitle: String(item.chapterTitle || `Scene ${idx + 1}`).slice(0, 100),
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
        text: formatMsg(t.messages.storyboardCreated, {
          title: data.title || project.title,
          count: generatedScenes.length,
        }),
      });
      setBusyStoryboard(false);
      await generateUniqueVisualsForScenes(
        generatedScenes,
        project.visualStyle,
        project.aspectRatio,
        data.title,
      );
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : t.messages.storyboardFailed,
      });
    } finally {
      setBusyStoryboard(false);
      refreshQuotaStatus();
    }
  };

  const handleGenerateSceneTts = async (
    idx: number,
    options?: { silentBanner?: boolean; sceneOverride?: StoryScene },
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!ensureAiAccessOrNotify()) {
      return { ok: false, error: t.messages.aiRestricted };
    }
    const target = options?.sceneOverride || scenes[idx];
    if (!target) return { ok: false, error: t.messages.ttsFailed };
    setBusySceneId(target.id);
    if (!options?.silentBanner) {
      setBanner(null);
    }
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
      const data = await parseApiJsonResponse(res, t.messages.ttsFailed);
      if (!res.ok) throw new Error(data.error || t.messages.ttsFailed);

      const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      await putCachedAsset(`audio_${target.id}`, dataUrl);

      let realDur = target.durationSec;
      try {
        const tmpCtx = new AudioContext();
        const decoded = await tmpCtx.decodeAudioData(await (await fetch(dataUrl)).arrayBuffer());
        realDur = Math.max(Math.round((decoded.duration + 0.4) * 10) / 10, 2.5);
        await tmpCtx.close();
      } catch {
        // keep estimated duration
      }

      setScenes((prev) =>
        prev.map((s) =>
          s.id === target.id
            ? {
                ...s,
                localAudioDataUrl: dataUrl,
                audioStatus: 'ready',
                audioError: undefined,
                durationSec: realDur,
              }
            : s,
        ),
      );
      return { ok: true };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : t.messages.ttsErr;
      setScenes((prev) =>
        prev.map((s) =>
          s.id === target.id
            ? { ...s, audioStatus: 'error', audioError: errMsg }
            : s,
        ),
      );
      if (!options?.silentBanner) {
        setBanner({
          type: 'err',
          text: errMsg,
        });
      }
      return { ok: false, error: errMsg };
    } finally {
      setBusySceneId(null);
      if (!options?.silentBanner) {
        refreshQuotaStatus();
      }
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

    const indexedScenes = targetScenesList.map((scene, idx) => ({ scene, idx }));
    const missingOnly = indexedScenes.filter(
      ({ scene }) => scene.visualSourceType !== 'svg' || !scene.svgMarkup,
    );
    const workQueue = missingOnly.length > 0 ? missingOnly : indexedScenes;
    const alreadyReadyCount =
      missingOnly.length > 0 ? targetScenesList.length - missingOnly.length : 0;

    let successCount = 0;
    let firstErr = '';

    const requestSceneSvg = async (
      item: { scene: StoryScene; idx: number },
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetchWithAuth('/api/scene/svg', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chapterTitle: item.scene.chapterTitle,
            narrationText: item.scene.narrationText,
            visualPrompt: item.scene.visualPrompt,
            visualStyle: style,
            aspectRatio: ratio,
            sceneIndex: item.idx,
            totalScenes: targetScenesList.length,
            atmosphereEffect: item.scene.atmosphereEffect,
          }),
        });
        const data = await parseApiJsonResponse(res, t.messages.svgFailed);
        if (res.ok && data?.svgMarkup) {
          setScenes((prev) =>
            prev.map((s) =>
              s.id === item.scene.id
                ? { ...s, visualSourceType: 'svg', svgMarkup: data.svgMarkup }
                : s,
            ),
          );
          return { ok: true };
        }
        return { ok: false, error: data?.error || t.messages.svgFailed };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : t.messages.svgErr,
        };
      }
    };

    try {
      const batchSize = 2;
      let failedQueue: { scene: StoryScene; idx: number }[] = [];

      for (let start = 0; start < workQueue.length; start += batchSize) {
        const chunk = workQueue.slice(start, start + batchSize);
        const results = await Promise.all(chunk.map((item) => requestSceneSvg(item)));
        results.forEach((r, i) => {
          if (r.ok) {
            successCount += 1;
          } else {
            failedQueue.push(chunk[i]);
            if (!firstErr && r.error) firstErr = r.error;
          }
        });
        if (start + batchSize < workQueue.length) {
          await new Promise((r) => setTimeout(r, 350));
        }
      }

      // Single gentle recovery pass for failed scenes (e.g., temporary 503 demand spike)
      if (failedQueue.length > 0) {
        await new Promise((r) => setTimeout(r, 1200));
        const stillFailed: { scene: StoryScene; idx: number }[] = [];
        for (let start = 0; start < failedQueue.length; start += batchSize) {
          const chunk = failedQueue.slice(start, start + batchSize);
          const results = await Promise.all(chunk.map((item) => requestSceneSvg(item)));
          results.forEach((r, i) => {
            if (r.ok) {
              successCount += 1;
            } else {
              stillFailed.push(chunk[i]);
              if (r.error) firstErr = r.error;
            }
          });
          if (start + batchSize < failedQueue.length) {
            await new Promise((r) => setTimeout(r, 450));
          }
        }
        failedQueue = stillFailed;
      }

      const readyTotal = alreadyReadyCount + successCount;
      if (failedQueue.length === 0 && readyTotal > 0) {
        setBanner({
          type: 'ok',
          text: formatMsg(t.messages.visualsSuccess, {
            titlePrefix: storyTitle ? `"${storyTitle}": ` : '',
            ok: readyTotal,
            total: targetScenesList.length,
          }),
        });
      } else if (readyTotal > 0) {
        setBanner({
          type: 'err',
          text: formatMsg(t.messages.visualsPartial, {
            ok: readyTotal,
            total: targetScenesList.length,
            reason: firstErr || t.messages.svgFailed,
          }),
        });
      } else {
        setBanner({
          type: 'err',
          text: firstErr || t.messages.svgFailed,
        });
      }
    } finally {
      setBusyBatchVisuals(false);
      refreshQuotaStatus();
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
      const data = await parseApiJsonResponse(res, t.messages.svgFailed);
      if (!res.ok) throw new Error(data.error || t.messages.svgFailed);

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
        text: err instanceof Error ? err.message : t.messages.svgErr,
      });
    } finally {
      setBusySceneId(null);
      refreshQuotaStatus();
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
      const data = await parseApiJsonResponse(res, t.messages.rewriteFailed);
      if (!res.ok) throw new Error(data.error || t.messages.rewriteFailed);
      updateSceneAt(idx, {
        narrationText: data.narrationText,
        audioStatus: 'pending',
        localAudioDataUrl: undefined,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : t.messages.rewriteErr,
      });
    } finally {
      setBusySceneId(null);
      refreshQuotaStatus();
    }
  };

  const handleBatchProduceAllAudioAndArt = async () => {
    if (scenes.length === 0) return;
    if (!ensureAiAccessOrNotify()) return;

    const pendingIndices = scenes
      .map((s, idx) => ({ s, idx }))
      .filter(({ s }) => s.audioStatus !== 'ready' || !s.localAudioDataUrl)
      .map(({ idx }) => idx);

    // If every scene already has ready audio, regenerate all; otherwise generate only missing/failed scenes
    const queue = pendingIndices.length > 0 ? pendingIndices : scenes.map((_, idx) => idx);

    setBusyBatchMedia(true);
    setTtsProgress({ done: 0, total: queue.length });
    setBanner(null);

    try {
      let doneCount = 0;
      const failedItems: { idx: number; error: string }[] = [];

      for (const idx of queue) {
        setActiveSceneIndex(idx);
        const result = await handleGenerateSceneTts(idx, {
          silentBanner: true,
          sceneOverride: scenes[idx],
        });
        if (result.ok) {
          doneCount += 1;
        } else {
          failedItems.push({ idx, error: result.error || t.messages.ttsErr });
        }
        setTtsProgress({ done: doneCount, total: queue.length });
        if (queue.length > 1) {
          await new Promise((r) => setTimeout(r, 450));
        }
      }

      // Automatic second recovery pass for any transient failures
      const remainingFailed: { idx: number; error: string }[] = [];
      if (failedItems.length > 0) {
        await new Promise((r) => setTimeout(r, 1500));
        for (const item of failedItems) {
          setActiveSceneIndex(item.idx);
          const retryRes = await handleGenerateSceneTts(item.idx, {
            silentBanner: true,
            sceneOverride: scenes[item.idx],
          });
          if (retryRes.ok) {
            doneCount += 1;
            setTtsProgress({ done: doneCount, total: queue.length });
          } else {
            remainingFailed.push({ idx: item.idx, error: retryRes.error || item.error });
          }
          await new Promise((r) => setTimeout(r, 500));
        }
      }

      if (remainingFailed.length === 0) {
        updateProject({ status: 'ready' });
        setBanner({
          type: 'ok',
          text: t.messages.batchTtsDone,
        });
      } else {
        const failedSceneNums = remainingFailed.map((f) => f.idx + 1).join(', ');
        setBanner({
          type: 'err',
          text: formatMsg(t.messages.batchTtsPartial, {
            ok: doneCount,
            total: queue.length,
            failed: failedSceneNums,
            reason: remainingFailed[0].error,
          }),
        });
      }
    } finally {
      setBusyBatchMedia(false);
      setTtsProgress(null);
      refreshQuotaStatus();
    }
  };

  const handleExportVideo = async () => {
    if (scenes.length === 0) return;
    setExportProgress({ active: true, percent: 2, label: t.messages.exportPreparing });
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
        text: formatMsg(t.messages.exportSuccess, { secs: Math.round(result.durationSec) }),
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : t.messages.exportErr,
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
      setBanner({
        type: 'ok',
        text: formatMsg(t.messages.projectSaved, { title: project.title }),
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : t.messages.projectSaveErr,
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
      setScenes(
        hydrated.length > 0 ? hydrated : createInitialScenes(selected.id, user.uid, uiLang),
      );
      setActiveSceneIndex(0);
      const matchedWm = watermarkPresets.find((w) => w.id === selected.watermarkPresetId);
      if (matchedWm) setActiveWatermark(matchedWm);
      setActiveTab('studio');
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : t.messages.projectOpenErr,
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
      setBanner({
        type: 'ok',
        text: formatMsg(t.messages.customMusicLoaded, { name: file.name }),
      });
    };
    reader.readAsDataURL(file);
  };

  const activeScene = scenes[activeSceneIndex] || scenes[0];

  if (!authReady || !user || checkingAccess || !accessStatus?.authorized) {
    return (
      <LoginGate
        authReady={authReady}
        user={user}
        checkingAccess={checkingAccess}
        accessStatus={accessStatus}
        errorBanner={banner?.type === 'err' ? banner.text : null}
        onGoogleLogin={async (mode) => {
          await handleGoogleLogin(mode);
        }}
        onRefreshAccess={refreshAccessStatus}
        onSignOut={async () => {
          await googleSignOut();
          setAccessToken(null);
          setHasYouTubeScope(false);
          setAccessStatus(null);
          setBanner(null);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F4F0] text-neutral-900 dark:bg-[#0B0E14] dark:text-[#F3F4F6] flex flex-col transition-colors">
      {/* Strict 3-Zone Single-Row Top Bar Contract */}
      <header className="border-b border-neutral-200 dark:border-white/8 bg-white/95 dark:bg-[#0B0E14]/95 backdrop-blur-xs sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('studio')}
            className="text-lg font-bold tracking-tight text-neutral-950 dark:text-white whitespace-nowrap shrink-0 font-display cursor-pointer"
          >
            KisahStudio
          </button>

          {/* Zone 2: 4 single-line navigation links */}
          <nav className="flex items-center gap-4 sm:gap-6 overflow-x-auto">
            {(
              [
                { id: 'studio', label: t.nav.studio },
                { id: 'projects', label: t.nav.projects },
                { id: 'watermark', label: t.nav.watermark },
                { id: 'integrations', label: t.nav.integrations },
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
                      ? 'border-[#E5A93C] text-neutral-950 dark:text-white'
                      : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100'
                  }`}
                >
                  {nav.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Language & Theme controls + Primary Action */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <PreferencesControls compact />

            {user ? (
              <button
                type="button"
                onClick={handleSaveProjectToCloud}
                disabled={busySaveProject}
                className="flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] rounded-lg hover:bg-[#F0B84E] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {busySaveProject ? t.common.saving : t.nav.saveProject}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleGoogleLogin('basic')}
                disabled={!authReady}
                className="px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] rounded-lg hover:bg-[#F0B84E] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                {t.nav.signInGoogle}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {banner && (
          <div
            className={`flex items-center justify-between gap-4 px-4 py-3 rounded-xl border text-xs ${
              banner.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/35 dark:border-emerald-500/30 dark:text-emerald-300'
                : 'bg-red-50 border-red-200 text-red-700 dark:bg-red-950/35 dark:border-red-500/30 dark:text-red-300'
            }`}
          >
            <span>{banner.text}</span>
            <div className="flex items-center gap-2 shrink-0">
              {banner.type === 'err' &&
                (banner.text.toLowerCase().includes('muat ulang') ||
                  banner.text.toLowerCase().includes('cookie') ||
                  banner.text.toLowerCase().includes('reload')) && (
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="px-2.5 py-1 rounded-md bg-red-600 text-white hover:bg-red-500 dark:bg-red-500 dark:hover:bg-red-400 font-medium transition-colors"
                  >
                    {t.common.reloadPage}
                  </button>
                )}
              <button
                type="button"
                onClick={() => setBanner(null)}
                className="text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
              >
                {t.common.close}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'studio' && (
          <>
            <GeminiQuotaMonitor
              quota={quotaStatus}
              loading={loadingQuota}
              compact
              onRefresh={refreshQuotaStatus}
              onManageAccess={
                accessStatus?.isOwner ? () => setActiveTab('integrations') : undefined
              }
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Sidebar: Story Prompt & Scene Builder */}
              <aside className="lg:col-span-4 space-y-6">
                <section className="bg-white dark:bg-[#141821] border border-neutral-200 dark:border-white/8 rounded-xl p-5 space-y-4 shadow-xs dark:shadow-none">
                  <div className="flex items-center justify-between gap-2 border-b border-neutral-200 dark:border-white/8 pb-3">
                    <h1 className="text-base font-semibold text-neutral-900 dark:text-white">
                      {t.studio.generatorTitle}
                    </h1>
                    <span className="text-xs text-neutral-500 dark:text-neutral-400 font-mono">
                      {project.aspectRatio}
                    </span>
                  </div>

                  {/* Quick Starter Templates */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400">
                      {t.studio.starterLabel}
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {STARTER_PROMPTS.map((sp) => {
                        const displayTitle = uiLang === 'en' ? sp.titleEn : sp.title;
                        const displayTopic = uiLang === 'en' ? sp.topicEn : sp.topic;
                        return (
                          <button
                            key={sp.title}
                            type="button"
                            onClick={() =>
                              updateProject({
                                title: displayTitle,
                                topic: displayTopic,
                                visualStyle: sp.style,
                              })
                            }
                            className="px-2.5 py-1 text-xs bg-neutral-100 border border-neutral-200 text-neutral-700 hover:text-neutral-950 hover:border-amber-500 dark:bg-[#0B0E14] dark:border-white/10 dark:text-neutral-300 dark:hover:text-white dark:hover:border-[#E5A93C]/50 rounded-md transition-colors text-left"
                          >
                            {displayTitle.split(':')[0]}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                      {t.studio.topicLabel}
                    </label>
                    <textarea
                      rows={3}
                      value={project.topic}
                      maxLength={600}
                      onChange={(e) => updateProject({ topic: e.target.value })}
                      placeholder={t.studio.topicPlaceholder}
                      className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white focus:outline-none focus:border-[#E5A93C]"
                    />
                    {importedScript && (
                      <p className="text-[11px] text-amber-700 dark:text-[#E5A93C] mt-1">
                        {formatMsg(t.studio.importedScriptReady, {
                          count: importedScript.length,
                        })}
                      </p>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                        {t.studio.narrationLangLabel}
                      </label>
                      <select
                        value={project.language}
                        onChange={(e) => updateProject({ language: e.target.value })}
                        className="w-full px-2.5 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white"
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
                        <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                          {t.studio.durationLabel}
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
                            setTargetMinutes(Number(val));
                          }}
                          className="w-full px-2.5 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white font-mono"
                        >
                          <option value="0.5">{t.studio.durHalf}</option>
                          <option value="1">{t.studio.durOne}</option>
                          <option value="2">{t.studio.durTwo}</option>
                          <option value="3">{t.studio.durThree}</option>
                          <option value="5">{t.studio.durFive}</option>
                          <option value="8">{t.studio.durEight}</option>
                          <option value="10">{t.studio.durTen}</option>
                          <option value="custom">{t.studio.durCustomOption}</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                          {t.studio.sceneCountLabel}
                        </label>
                        <select
                          value={String(targetScenes)}
                          onChange={(e) => {
                            const v = e.target.value;
                            setTargetScenes(v === 'auto' ? 'auto' : Number(v));
                          }}
                          className="w-full px-2.5 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white font-mono"
                        >
                          <option value="auto">{t.studio.scenesAuto}</option>
                          {[3, 4, 5, 6, 8, 10, 12, 14, 16, 18].map((n) => (
                            <option key={n} value={n}>
                              {n} {t.studio.scenesUnit}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {isCustomMinutes && (
                      <div>
                        <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                          {t.studio.customDurLabel}
                        </label>
                        <input
                          type="number"
                          min={0.5}
                          max={15}
                          step={0.5}
                          value={targetMinutes}
                          onChange={(e) => {
                            const mins = Math.min(
                              Math.max(Number(e.target.value) || 1, 0.5),
                              15,
                            );
                            setTargetMinutes(mins);
                          }}
                          className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white font-mono tabular-nums focus:outline-none focus:border-[#E5A93C]"
                        />
                      </div>
                    )}

                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
                      {formatMsg(t.studio.targetSummaryLine, {
                        mins: targetMinutes,
                        secs: Math.round(targetMinutes * 60),
                        scenesPart:
                          targetScenes === 'auto'
                            ? t.studio.targetSummaryAuto
                            : formatMsg(t.studio.targetSummaryFixed, { count: targetScenes }),
                        words: Math.round(targetMinutes * 140),
                      })}
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                      {t.studio.visualStyleLabel}
                    </label>
                    <select
                      value={project.visualStyle}
                      onChange={(e) => updateProject({ visualStyle: e.target.value })}
                      className="w-full px-2.5 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white"
                    >
                      {VISUAL_STYLE_ITEMS.map((st) => (
                        <option key={st.value} value={st.value}>
                          {uiLang === 'en' ? st.labelEn : st.labelId}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                        {t.studio.voiceLabel}
                      </label>
                      <select
                        value={project.voiceName}
                        onChange={(e) => updateProject({ voiceName: e.target.value as VoiceName })}
                        className="w-full px-2.5 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white"
                      >
                        {VOICE_OPTIONS.map((v) => (
                          <option key={v.value} value={v.value}>
                            {v.value}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                        {t.studio.musicLabel}
                      </label>
                      <select
                        value={project.musicMood}
                        onChange={(e) => updateProject({ musicMood: e.target.value as MusicMood })}
                        className="w-full px-2.5 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white"
                      >
                        {MUSIC_MOOD_OPTIONS.map((m) => (
                          <option key={m.value} value={m.value}>
                            {getMusicMoodLabel(m, uiLang)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <label className="flex items-center gap-1.5 text-xs text-neutral-700 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-white cursor-pointer">
                      <Music className="w-3.5 h-3.5 text-amber-600 dark:text-[#E5A93C]" />
                      <span>
                        {customMusicDataUrl ? t.studio.changeBgMusic : t.studio.uploadBgMusic}
                      </span>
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
                        className="text-xs text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
                      >
                        {t.common.reset}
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
                        {busyStoryboard ? t.studio.btnGeneratingStory : t.studio.btnGenerateStory}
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
                      className="w-full flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium border border-neutral-300 text-neutral-800 hover:bg-neutral-100 dark:border-white/15 dark:text-white dark:hover:bg-white/5 disabled:opacity-50 rounded-lg transition-colors"
                    >
                      {busyBatchVisuals ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600 dark:text-[#E5A93C]" />
                      ) : (
                        <Film className="w-3.5 h-3.5 text-amber-600 dark:text-[#E5A93C]" />
                      )}
                      <span>
                        {busyBatchVisuals
                          ? t.studio.btnGeneratingVisuals
                          : t.studio.btnGenerateVisuals}
                      </span>
                    </button>

                    {(() => {
                      const failedCount = scenes.filter((s) => s.audioStatus === 'error').length;
                      const pendingCount = scenes.filter(
                        (s) => s.audioStatus !== 'ready' || !s.localAudioDataUrl,
                      ).length;
                      const btnLabel = busyBatchMedia
                        ? ttsProgress
                          ? formatMsg(t.studio.btnGeneratingTtsProgress, {
                              done: ttsProgress.done,
                              total: ttsProgress.total,
                            })
                          : t.studio.btnGeneratingTtsAll
                        : failedCount > 0
                          ? formatMsg(t.studio.btnRetryFailedTts, { count: failedCount })
                          : pendingCount > 0 && pendingCount < scenes.length
                            ? formatMsg(t.studio.btnGenerateTtsMissing, { count: pendingCount })
                            : t.studio.btnGenerateTtsAll;

                      return (
                        <button
                          type="button"
                          onClick={handleBatchProduceAllAudioAndArt}
                          disabled={busyBatchMedia || scenes.length === 0}
                          className="w-full flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium border border-neutral-300 text-neutral-800 hover:bg-neutral-100 dark:border-white/15 dark:text-white dark:hover:bg-white/5 disabled:opacity-50 rounded-lg transition-colors"
                        >
                          {busyBatchMedia ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <AudioLines className="w-3.5 h-3.5 text-amber-600 dark:text-[#E5A93C]" />
                          )}
                          <span>{btnLabel}</span>
                        </button>
                      );
                    })()}
                  </div>
                </section>

                {/* Storyboard Scenes List */}
                <section className="bg-white dark:bg-[#141821] border border-neutral-200 dark:border-white/8 rounded-xl p-5 space-y-3 shadow-xs dark:shadow-none">
                  <div className="flex items-center justify-between gap-2 border-b border-neutral-200 dark:border-white/8 pb-3">
                    <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
                      {t.studio.sceneListTitle}
                    </h2>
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
                          chapterTitle: formatMsg(t.studio.newSceneChapter, { n: nextIdx + 1 }),
                          narrationText: t.studio.newSceneNarration,
                          visualPrompt: t.studio.newSceneVisualPrompt,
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
                      className="flex items-center gap-1 text-xs text-amber-700 dark:text-[#E5A93C] hover:underline"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{t.studio.addScene}</span>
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
                              ? 'border-[#E5A93C] bg-[#E5A93C]/12 dark:bg-[#E5A93C]/8'
                              : 'border-neutral-200 bg-neutral-50 hover:border-neutral-300 dark:border-white/8 dark:bg-[#0B0E14] dark:hover:border-white/20'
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
                                className="w-16 h-10 rounded object-cover shrink-0 border border-neutral-300 dark:border-white/10 bg-neutral-200 dark:bg-[#141821]"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-neutral-900 dark:text-white truncate">
                                  {String(idx + 1).padStart(2, '0')}. {s.chapterTitle}
                                </p>
                                <p className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-0.5 line-clamp-1">
                                  {s.narrationText}
                                </p>
                                <p className="text-[11px] text-neutral-500 mt-1 font-mono tabular-nums truncate">
                                  {s.durationSec}s · {s.cameraMotion} ·{' '}
                                  {s.atmosphereEffect || 'sunbeams'} ·{' '}
                                  {s.audioStatus === 'ready' ? (
                                    <span className="text-emerald-600 dark:text-emerald-400">
                                      {t.studio.audioReady}
                                    </span>
                                  ) : s.audioStatus === 'error' ? (
                                    <span className="text-red-600 dark:text-red-400">
                                      {t.studio.audioError}
                                    </span>
                                  ) : (
                                    t.studio.audioPending
                                  )}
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
                                aria-label={t.studio.deleteSceneAria}
                                className="p-1 text-neutral-500 hover:text-red-600 dark:hover:text-red-400 shrink-0"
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
                  <section className="bg-white dark:bg-[#141821] border border-neutral-200 dark:border-white/8 rounded-xl p-5 space-y-4 shadow-xs dark:shadow-none">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 dark:border-white/8 pb-3">
                      <div>
                        <h2 className="text-sm font-semibold text-neutral-900 dark:text-white">
                          {formatMsg(t.studio.sceneInspectorTitle, { n: activeSceneIndex + 1 })}
                        </h2>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          {t.studio.sceneInspectorDesc}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRewriteSceneNarration(activeSceneIndex)}
                          disabled={busySceneId === activeScene.id}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-neutral-300 text-neutral-700 hover:text-neutral-950 dark:border-white/10 dark:text-neutral-200 dark:hover:text-white rounded-lg transition-colors"
                        >
                          <Wand2 className="w-3.5 h-3.5 text-amber-600 dark:text-[#E5A93C]" />
                          <span>{t.studio.btnRewrite}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleGenerateSceneSvg(activeSceneIndex)}
                          disabled={busySceneId === activeScene.id}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-neutral-300 text-neutral-700 hover:text-neutral-950 dark:border-white/10 dark:text-neutral-200 dark:hover:text-white rounded-lg transition-colors"
                        >
                          <Film className="w-3.5 h-3.5 text-amber-600 dark:text-[#E5A93C]" />
                          <span>{t.studio.btnVectorArt}</span>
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
                          <span>{t.studio.btnSceneTts}</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                          {t.studio.chapterTitleLabel}
                        </label>
                        <input
                          type="text"
                          value={activeScene.chapterTitle}
                          maxLength={100}
                          onChange={(e) =>
                            updateSceneAt(activeSceneIndex, { chapterTitle: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white focus:outline-none focus:border-[#E5A93C]"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                            {t.studio.cameraMotionLabel}
                          </label>
                          <select
                            value={activeScene.cameraMotion}
                            onChange={(e) =>
                              updateSceneAt(activeSceneIndex, {
                                cameraMotion: e.target.value as CameraMotion,
                              })
                            }
                            className="w-full px-2.5 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white"
                          >
                            {CAMERA_MOTION_KEYS.map((key) => (
                              <option key={key} value={key}>
                                {t.studio.motions[key]}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                            {t.studio.atmosphereLabel}
                          </label>
                          <select
                            value={activeScene.atmosphereEffect || 'sunbeams'}
                            onChange={(e) =>
                              updateSceneAt(activeSceneIndex, {
                                atmosphereEffect: e.target.value as AtmosphereEffect,
                              })
                            }
                            className="w-full px-2.5 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white"
                          >
                            {ATMOSPHERE_KEYS.map((key) => (
                              <option key={key} value={key}>
                                {t.studio.atmospheres[key]}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                            {t.studio.durationSecLabel}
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
                            className="w-full px-2.5 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white font-mono tabular-nums"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                        {t.studio.narrationTextLabel}
                      </label>
                      <textarea
                        rows={3}
                        value={activeScene.narrationText}
                        maxLength={2000}
                        onChange={(e) =>
                          updateSceneAt(activeSceneIndex, {
                            narrationText: e.target.value,
                            audioStatus: 'pending',
                            audioError: undefined,
                          })
                        }
                        className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white focus:outline-none focus:border-[#E5A93C]"
                      />
                    </div>

                    {activeScene.audioStatus === 'error' && activeScene.audioError && (
                      <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-950/35 dark:text-red-300 text-xs">
                        <span>{activeScene.audioError}</span>
                        <button
                          type="button"
                          onClick={() => handleGenerateSceneTts(activeSceneIndex)}
                          disabled={busySceneId === activeScene.id}
                          className="px-2.5 py-1 rounded bg-red-600 text-white hover:bg-red-700 text-[11px] font-medium shrink-0 cursor-pointer"
                        >
                          {t.studio.btnSceneTts}
                        </button>
                      </div>
                    )}

                    {/* Visual Source Selector */}
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                          {t.studio.visualSourceLabel}
                        </label>
                        <label className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-[#E5A93C] hover:underline cursor-pointer">
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>{t.studio.uploadOwnImage}</span>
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
                          const label = getPresetBackdropLabel(b, uiLang);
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
                                  ? 'border-[#E5A93C] ring-1 ring-[#E5A93C]/40'
                                  : 'border-neutral-200 hover:border-neutral-400 dark:border-white/10 dark:hover:border-white/30'
                              }`}
                            >
                              <img
                                src={b.url}
                                alt={label}
                                referrerPolicy="no-referrer"
                                className="w-full h-16 object-cover"
                              />
                              <div className="p-1.5 bg-neutral-50 dark:bg-[#0B0E14]">
                                <p className="text-[11px] text-neutral-800 dark:text-neutral-200 truncate">
                                  {label}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-1">
                          {t.studio.visualPromptLabel}
                        </label>
                        <input
                          type="text"
                          value={activeScene.visualPrompt}
                          maxLength={800}
                          onChange={(e) =>
                            updateSceneAt(activeSceneIndex, { visualPrompt: e.target.value })
                          }
                          className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-[#E5A93C]"
                        />
                      </div>
                    </div>

                    {activeScene.localAudioDataUrl && (
                      <div className="pt-2 border-t border-neutral-200 dark:border-white/8 flex items-center gap-3">
                        <span className="text-xs text-neutral-500 dark:text-neutral-400 shrink-0">
                          {t.studio.sceneAudioLabel}
                        </span>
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
              const fresh = createInitialProject(user?.uid || 'local', uiLang);
              setProject(fresh);
              setScenes(createInitialScenes(fresh.id, user?.uid || 'local', uiLang));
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
            hasYouTubeScope={hasYouTubeScope}
            onConnectYouTube={() => handleGoogleLogin('youtube-read')}
            onChangeActiveWatermark={setActiveWatermark}
            onSavePreset={handleSaveWatermarkPreset}
            onDeletePreset={handleDeleteWatermarkPreset}
          />
        )}

        {activeTab === 'integrations' && (
          <IntegrationsHub
            user={user}
            accessToken={accessToken}
            hasYouTubeScope={hasYouTubeScope}
            accessStatus={accessStatus}
            quotaStatus={quotaStatus}
            loadingQuota={loadingQuota}
            onRefreshAccess={refreshAccessStatus}
            onRefreshQuota={refreshQuotaStatus}
            onGoogleSignIn={async (mode) => {
              await handleGoogleLogin(mode);
            }}
            project={project}
            scenes={scenes}
            activeSceneIndex={activeSceneIndex}
            watermark={activeWatermark}
            customMusicDataUrl={customMusicDataUrl}
            showSubtitles={showSubtitles}
            onImportScriptText={(title, scriptText) => {
              updateProject({
                title: title.slice(0, 140),
                topic: formatMsg(t.messages.docAdaptedTopic, { title }),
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
      <footer className="border-t border-neutral-200 dark:border-white/8 py-4 px-6">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-500">
          <span>{t.footer.tagline}</span>
          {user && (
            <div className="flex items-center gap-4">
              <span>{user.email}</span>
              <button
                type="button"
                onClick={async () => {
                  await googleSignOut();
                  setBanner({ type: 'ok', text: t.footer.signedOut });
                }}
                className="text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white transition-colors"
              >
                {t.common.signOut}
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
      <AppPreferencesProvider>
        <StudioApp />
      </AppPreferencesProvider>
    </ErrorBoundary>
  );
}
