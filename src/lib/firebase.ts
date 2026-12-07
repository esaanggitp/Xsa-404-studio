import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { AllowedUserEntry, StoryProject, StoryScene, WatermarkPreset } from '../types/studio';

const app = initializeApp(firebaseConfig);
const firestoreDatabaseId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-ba59a831-60fb-475a-a583-700663a8d1cf';
export const db = getFirestore(app, firestoreDatabaseId);
export const auth = getAuth(app);

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/documents.readonly',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
  'https://www.googleapis.com/auth/calendar.events',
];

export const YOUTUBE_READ_SCOPES = [
  'https://www.googleapis.com/auth/youtube.readonly',
];

export const YOUTUBE_SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.readonly',
];

export const GOOGLE_SCOPES = [...WORKSPACE_SCOPES, ...YOUTUBE_SCOPES];

export type GoogleSignInMode = 'basic' | 'workspace' | 'youtube-read' | 'youtube' | 'all';

// Strictly in-memory OAuth token & scope state (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
let grantedWorkspaceScope = false;
let grantedYouTubeScope = false;
let isSigningIn = false;

function createGoogleProvider(mode: GoogleSignInMode): GoogleAuthProvider {
  const nextProvider = new GoogleAuthProvider();
  if (mode === 'workspace') {
    for (const scope of WORKSPACE_SCOPES) {
      nextProvider.addScope(scope);
    }
  } else if (mode === 'youtube-read') {
    if (grantedWorkspaceScope) {
      for (const scope of WORKSPACE_SCOPES) {
        nextProvider.addScope(scope);
      }
    }
    for (const scope of YOUTUBE_READ_SCOPES) {
      nextProvider.addScope(scope);
    }
  } else if (mode === 'youtube') {
    if (grantedWorkspaceScope) {
      for (const scope of WORKSPACE_SCOPES) {
        nextProvider.addScope(scope);
      }
    }
    for (const scope of YOUTUBE_SCOPES) {
      nextProvider.addScope(scope);
    }
  } else if (mode === 'all') {
    for (const scope of GOOGLE_SCOPES) {
      nextProvider.addScope(scope);
    }
  }

  const params: Record<string, string> = {
    prompt: mode === 'basic' ? 'select_account' : 'consent',
  };
  if (mode !== 'basic') {
    params.include_granted_scopes = 'true';
  }
  if (auth.currentUser?.email) {
    params.login_hint = auth.currentUser.email;
  }
  nextProvider.setCustomParameters(params);
  return nextProvider;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firebase client is offline. Periksa konfigurasi Firebase Anda.');
    }
  }
}

export function initFirebaseAuth(
  onUserChange: (user: User | null, accessToken: string | null) => void,
): () => void {
  setPersistence(auth, browserLocalPersistence).catch(() => {
    // Fallback gracefully if browser storage restricts persistence
  });
  return onAuthStateChanged(auth, (user) => {
    if (!user && !isSigningIn) {
      cachedAccessToken = null;
      grantedWorkspaceScope = false;
      grantedYouTubeScope = false;
    }
    onUserChange(user, user ? cachedAccessToken : null);
  });
}

export async function googleSignIn(
  mode: GoogleSignInMode = 'basic',
): Promise<{
  user: User;
  accessToken: string;
  hasWorkspaceScope: boolean;
  hasYouTubeScope: boolean;
}> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, createGoogleProvider(mode));
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const rawAccessToken = credential?.accessToken ?? '';

    if (mode === 'basic') {
      // Do NOT treat basic sign-in credential as a Workspace/YouTube OAuth token
      cachedAccessToken = null;
      grantedWorkspaceScope = false;
      grantedYouTubeScope = false;
      return {
        user: result.user,
        accessToken: '',
        hasWorkspaceScope: false,
        hasYouTubeScope: false,
      };
    }

    if (rawAccessToken) {
      cachedAccessToken = rawAccessToken;
      if (mode === 'workspace' || mode === 'all') {
        grantedWorkspaceScope = true;
      }
      if (mode === 'youtube-read' || mode === 'youtube' || mode === 'all') {
        grantedYouTubeScope = true;
      }
    }

    return {
      user: result.user,
      accessToken: cachedAccessToken ?? '',
      hasWorkspaceScope: grantedWorkspaceScope,
      hasYouTubeScope: grantedYouTubeScope,
    };
  } finally {
    isSigningIn = false;
  }
}

export function getCachedGoogleAccessToken(): string | null {
  return cachedAccessToken;
}

export function getGrantedGoogleScopes(): {
  hasWorkspaceScope: boolean;
  hasYouTubeScope: boolean;
} {
  return {
    hasWorkspaceScope: grantedWorkspaceScope,
    hasYouTubeScope: grantedYouTubeScope,
  };
}

export async function googleSignOut(): Promise<void> {
  cachedAccessToken = null;
  grantedWorkspaceScope = false;
  grantedYouTubeScope = false;
  await signOut(auth);
}

export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  const user = auth.currentUser;
  if (!user) return null;
  return await user.getIdToken(forceRefresh);
}

export type ApiErrorKind = 'session_cookie' | 'static_spa' | 'gateway' | 'generic';

export class ApiResponseError extends Error {
  readonly kind: ApiErrorKind;
  readonly httpStatus: number;

  constructor(message: string, kind: ApiErrorKind = 'generic', httpStatus = 0) {
    super(message);
    this.name = 'ApiResponseError';
    this.kind = kind;
    this.httpStatus = httpStatus;
  }
}

async function isWarmupHtmlResponse(res: Response): Promise<boolean> {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('text/html')) return false;
  try {
    const text = (await res.clone().text()).toLowerCase();
    return (
      text.includes('<title>starting server') ||
      text.includes('please wait while your application starts')
    );
  } catch {
    return false;
  }
}

export async function fetchWithAuth(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const warmupDelaysMs = [2000, 2500, 3000, 3500];
  let res!: Response;

  for (let attempt = 0; attempt <= warmupDelaysMs.length; attempt++) {
    const token = await getFirebaseIdToken();
    const headers = new Headers(init.headers);
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    res = await fetch(input, {
      credentials: init.credentials ?? 'same-origin',
      ...init,
      headers,
    });

    if (attempt < warmupDelaysMs.length && (await isWarmupHtmlResponse(res))) {
      await new Promise((r) => setTimeout(r, warmupDelaysMs[attempt]));
      continue;
    }
    break;
  }

  const limitHeader = res.headers.get('X-RateLimit-Limit');
  const remainingHeader = res.headers.get('X-RateLimit-Remaining');
  const resetHeader = res.headers.get('X-RateLimit-Reset');
  if (
    typeof window !== 'undefined' &&
    limitHeader !== null &&
    remainingHeader !== null
  ) {
    window.dispatchEvent(
      new CustomEvent('kisahstudio:quota-header', {
        detail: {
          limit: Number(limitHeader),
          remaining: Number(remainingHeader),
          resetInSec: Number(resetHeader || 0),
        },
      }),
    );
  }
  return res;
}

export async function parseApiJsonResponse<T = any>(
  res: Response,
  fallbackError = 'Terjadi kesalahan pada respons server.',
): Promise<T> {
  const rawText = await res.text();
  if (!rawText || !rawText.trim()) {
    if (!res.ok) {
      throw new ApiResponseError(`${fallbackError} (HTTP ${res.status})`, 'generic', res.status);
    }
    return {} as T;
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    const trimmed = rawText.trim().toLowerCase();
    const resUrlLower = (res.url || '').toLowerCase();
    const titleMatch = rawText.match(/<title[^>]*>([\s\S]{1,100}?)<\/title>/i);
    const htmlTitle = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';
    const plainSnippet = rawText
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120);

    let resPath = '';
    try {
      if (res.url) resPath = new URL(res.url, window.location.origin).pathname;
    } catch {
      resPath = res.url || '';
    }

    const isWarmup =
      trimmed.includes('<title>starting server') ||
      trimmed.includes('please wait while your application starts');

    if (isWarmup) {
      console.warn('[API Warmup HTML Response]', { status: res.status, path: resPath });
      throw new ApiResponseError(
        'Server aplikasi masih dalam proses startup/bangun (Starting Server...). Tunggu 3–5 detik lalu klik coba lagi.',
        'gateway',
        503,
      );
    }

    console.warn('[API Non-JSON HTML Response]', {
      status: res.status,
      redirected: res.redirected,
      url: res.url,
      contentType: res.headers.get('content-type'),
      title: htmlTitle,
      snippet: plainSnippet,
    });

    const isCookieCheck =
      resUrlLower.includes('__cookie_check') ||
      resUrlLower.includes('accounts.google.com') ||
      trimmed.includes('<title>cookie check</title>') ||
      trimmed.includes('grantstorageaccess') ||
      trimmed.includes('_aistudio-iframe');

    if (isCookieCheck) {
      throw new ApiResponseError(
        'Sesi cookie preview AI Studio kedaluwarsa atau terblokir browser (mis. mode Incognito / Safari iframe). Klik "Muat Ulang Halaman" atau buka aplikasi di tab baru.',
        'session_cookie',
        res.status,
      );
    }

    const isStaticSpaFallback =
      trimmed.includes('<title>kisahstudio') || trimmed.includes('src="/src/main.tsx"');
    if (isStaticSpaFallback) {
      throw new ApiResponseError(
        `${fallbackError} (Server API backend tidak aktif pada URL statis ini — gunakan URL aplikasi full-stack atau muat ulang halaman).`,
        'static_spa',
        res.status,
      );
    }

    const isHtml =
      trimmed.startsWith('<!doctype') ||
      trimmed.startsWith('<html') ||
      trimmed.startsWith('<');

    if (res.status === 502 || res.status === 503 || res.status === 504) {
      throw new ApiResponseError(
        `Server sementara sibuk atau timeout (HTTP ${res.status}). Tunggu beberapa detik lalu coba ulang.`,
        'gateway',
        res.status,
      );
    }
    if (res.status === 401 || res.status === 403) {
      throw new ApiResponseError(
        `Sesi akses server perlu dimuat ulang (HTTP ${res.status}). Silakan muat ulang halaman lalu coba kembali.`,
        'session_cookie',
        res.status,
      );
    }
    if (isHtml) {
      const detailParts = [
        htmlTitle ? `Judul: "${htmlTitle}"` : '',
        resPath ? `Path: ${resPath}` : '',
        !htmlTitle && plainSnippet ? `Isi: "${plainSnippet}"` : '',
      ]
        .filter(Boolean)
        .join(' · ');
      throw new ApiResponseError(
        `${fallbackError} (Respons HTML HTTP ${res.status}${detailParts ? ` [${detailParts}]` : ''} — muat ulang halaman atau buka di tab baru).`,
        'session_cookie',
        res.status,
      );
    }
    throw new ApiResponseError(`${fallbackError} (HTTP ${res.status})`, 'generic', res.status);
  }
}

// --- Firestore CRUD Helpers (adhering strictly to firebase-blueprint.json & firestore.rules) ---

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || 'Kreator KisahStudio').slice(0, 120),
        defaultLanguage: 'Indonesian',
        defaultAspectRatio: '16:9',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchWatermarkPresets(uid: string): Promise<WatermarkPreset[]> {
  const path = `users/${uid}/watermarkPresets`;
  try {
    const q = query(
      collection(db, 'users', uid, 'watermarkPresets'),
      where('ownerId', '==', uid),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as WatermarkPreset);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveWatermarkPreset(uid: string, preset: WatermarkPreset): Promise<void> {
  const safeId = preset.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'preset_1';
  const path = `users/${uid}/watermarkPresets/${safeId}`;
  const ref = doc(db, 'users', uid, 'watermarkPresets', safeId);
  try {
    const existing = await getDoc(ref);
    const payload = {
      id: safeId,
      ownerId: uid,
      name: preset.name.slice(0, 80) || 'Preset Watermark',
      mode: preset.mode === 'image' ? 'image' : 'text',
      channelText: preset.channelText.slice(0, 60),
      imageDataUrl: preset.imageDataUrl.slice(0, 160000),
      position: preset.position,
      opacity: Math.min(Math.max(preset.opacity, 0.05), 1.0),
      scale: Math.min(Math.max(preset.scale, 0.4), 2.0),
      accentColor: preset.accentColor.slice(0, 20),
      fontStyle: preset.fontStyle,
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteWatermarkPreset(uid: string, presetId: string): Promise<void> {
  const path = `users/${uid}/watermarkPresets/${presetId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'watermarkPresets', presetId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchUserProjects(uid: string): Promise<StoryProject[]> {
  const path = `users/${uid}/projects`;
  try {
    const q = query(
      collection(db, 'users', uid, 'projects'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StoryProject);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchProjectScenes(uid: string, projectId: string): Promise<StoryScene[]> {
  const path = `users/${uid}/projects/${projectId}/scenes`;
  try {
    const q = query(
      collection(db, 'users', uid, 'projects', projectId, 'scenes'),
      where('ownerId', '==', uid),
      orderBy('orderIndex', 'asc'),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StoryScene);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveStoryProjectAndScenes(
  uid: string,
  project: StoryProject,
  scenes: StoryScene[],
): Promise<void> {
  const safeProjectId = project.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const projectPath = `users/${uid}/projects/${safeProjectId}`;
  const projectRef = doc(db, 'users', uid, 'projects', safeProjectId);

  try {
    const existingProject = await getDoc(projectRef);
    const cleanTags = project.seoTags
      .map((t) => String(t).trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 15);

    const projectPayload = {
      id: safeProjectId,
      ownerId: uid,
      title: project.title.slice(0, 140) || 'Proyek Tanpa Judul',
      topic: project.topic.slice(0, 600) || 'Cerita Storytelling',
      language: project.language.slice(0, 32) || 'Indonesian',
      visualStyle: project.visualStyle.slice(0, 80) || 'Dokumenter Sejarah Sinematik',
      aspectRatio: project.aspectRatio === '9:16' ? '9:16' : '16:9',
      voiceName: project.voiceName,
      voiceStyle: project.voiceStyle.slice(0, 160),
      musicMood: project.musicMood,
      watermarkPresetId: project.watermarkPresetId.slice(0, 128),
      status: project.status,
      seoTitle: project.seoTitle.slice(0, 120),
      seoDescription: project.seoDescription.slice(0, 3000),
      seoTags: cleanTags,
      monetizationSyntheticDisclosure: Boolean(project.monetizationSyntheticDisclosure),
      monetizationOriginalityChecked: Boolean(project.monetizationOriginalityChecked),
      driveVideoFileId: project.driveVideoFileId.slice(0, 160),
      youtubeVideoId: project.youtubeVideoId.slice(0, 160),
      calendarEventId: project.calendarEventId.slice(0, 160),
      sceneCount: Math.min(Math.max(scenes.length, 0), 50),
      totalDurationSec: Math.min(
        Math.max(scenes.reduce((acc, s) => acc + (s.durationSec || 6), 0), 0),
        3600,
      ),
      updatedAt: serverTimestamp(),
    };

    if (existingProject.exists()) {
      const {
        driveVideoFileId: _d,
        youtubeVideoId: _y,
        calendarEventId: _c,
        ...editableFields
      } = projectPayload;
      await updateDoc(projectRef, editableFields);
      if (
        project.driveVideoFileId ||
        project.youtubeVideoId ||
        project.calendarEventId
      ) {
        await updateDoc(projectRef, {
          driveVideoFileId: projectPayload.driveVideoFileId,
          youtubeVideoId: projectPayload.youtubeVideoId,
          calendarEventId: projectPayload.calendarEventId,
          status: projectPayload.status,
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      await setDoc(projectRef, { ...projectPayload, createdAt: serverTimestamp() });
    }

    // Batch save scenes (keeping svgMarkup bounded and excluding large local dataURLs)
    const batch = writeBatch(db);
    for (let i = 0; i < scenes.length && i < 50; i++) {
      const s = scenes[i];
      const safeSceneId = s.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
      const sceneRef = doc(db, 'users', uid, 'projects', safeProjectId, 'scenes', safeSceneId);
      const existingScene = await getDoc(sceneRef);
      const scenePayload = {
        id: safeSceneId,
        ownerId: uid,
        projectId: safeProjectId,
        orderIndex: i,
        chapterTitle: s.chapterTitle.slice(0, 100) || `Adegan ${i + 1}`,
        narrationText: s.narrationText.slice(0, 2000) || 'Narasi adegan.',
        visualPrompt: s.visualPrompt.slice(0, 800) || 'Ilustrasi sinematik.',
        cameraMotion: s.cameraMotion,
        atmosphereEffect: s.atmosphereEffect || 'sunbeams',
        durationSec: Math.min(Math.max(Number(s.durationSec) || 6, 1), 180),
        visualSourceType: s.visualSourceType,
        presetAssetKey: (s.presetAssetKey || 'nusantara').slice(0, 80),
        svgMarkup: (s.svgMarkup || '').slice(0, 36000),
        audioStatus: s.audioStatus,
        updatedAt: serverTimestamp(),
      };
      if (existingScene.exists()) {
        batch.update(sceneRef, scenePayload);
      } else {
        batch.set(sceneRef, { ...scenePayload, createdAt: serverTimestamp() });
      }
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, projectPath);
  }
}

export async function deleteStoryProject(uid: string, projectId: string): Promise<void> {
  const path = `users/${uid}/projects/${projectId}`;
  try {
    const scenesSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'projects', projectId, 'scenes'),
        where('ownerId', '==', uid),
        limit(50),
      ),
    );
    const batch = writeBatch(db);
    scenesSnap.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'users', uid, 'projects', projectId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Owner-managed AI Access Allowlist Helpers (/allowedUsers/{emailId}) ---

export function normalizeAllowedEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmailAddress(email: string): boolean {
  const normalized = normalizeAllowedEmail(email);
  return (
    normalized.length >= 3 &&
    normalized.length <= 120 &&
    !normalized.includes('..') &&
    /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(normalized)
  );
}

export async function fetchAllowedUsers(): Promise<AllowedUserEntry[]> {
  const path = 'allowedUsers';
  try {
    const q = query(collection(db, 'allowedUsers'), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as AllowedUserEntry)
      .sort((a, b) => a.email.localeCompare(b.email));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export const DEFAULT_ALLOWED_USER_RATE_LIMIT = 120;

export function clampRateLimitPerHour(val?: number): number {
  const num = Math.round(Number(val));
  if (!Number.isFinite(num)) return DEFAULT_ALLOWED_USER_RATE_LIMIT;
  return Math.min(Math.max(num, 5), 1000);
}

export async function upsertAllowedUser(
  adminUid: string,
  email: string,
  note: string,
  active = true,
  rateLimitPerHour = DEFAULT_ALLOWED_USER_RATE_LIMIT,
): Promise<void> {
  const normalizedEmail = normalizeAllowedEmail(email);
  if (!isValidEmailAddress(normalizedEmail)) {
    throw new Error('Format alamat email Google tidak valid.');
  }
  const safeLimit = clampRateLimitPerHour(rateLimitPerHour);
  const path = `allowedUsers/${normalizedEmail}`;
  const ref = doc(db, 'allowedUsers', normalizedEmail);
  try {
    const existing = await getDoc(ref);
    const cleanNote = note.trim().slice(0, 100);
    if (existing.exists()) {
      await updateDoc(ref, {
        active: Boolean(active),
        note: cleanNote,
        rateLimitPerHour: safeLimit,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        email: normalizedEmail,
        active: Boolean(active),
        note: cleanNote,
        rateLimitPerHour: safeLimit,
        addedBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeAllowedUser(email: string): Promise<void> {
  const normalizedEmail = normalizeAllowedEmail(email);
  const path = `allowedUsers/${normalizedEmail}`;
  try {
    await deleteDoc(doc(db, 'allowedUsers', normalizedEmail));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

