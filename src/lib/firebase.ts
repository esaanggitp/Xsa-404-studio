import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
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
import { StoryProject, StoryScene, WatermarkPreset } from '../types/studio';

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

export const YOUTUBE_SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.readonly',
];

export const GOOGLE_SCOPES = [...WORKSPACE_SCOPES, ...YOUTUBE_SCOPES];

export type GoogleSignInMode = 'basic' | 'workspace' | 'all';

function createGoogleProvider(mode: GoogleSignInMode): GoogleAuthProvider {
  const nextProvider = new GoogleAuthProvider();
  if (mode === 'workspace') {
    for (const scope of WORKSPACE_SCOPES) {
      nextProvider.addScope(scope);
    }
    nextProvider.setCustomParameters({ prompt: 'consent' });
  } else if (mode === 'all') {
    for (const scope of GOOGLE_SCOPES) {
      nextProvider.addScope(scope);
    }
    nextProvider.setCustomParameters({ prompt: 'consent' });
  } else {
    nextProvider.setCustomParameters({ prompt: 'select_account' });
  }

  if (auth.currentUser?.email) {
    nextProvider.setCustomParameters({
      prompt: mode === 'basic' ? 'select_account' : 'consent',
      login_hint: auth.currentUser.email,
    });
  }
  return nextProvider;
}

// Strictly in-memory OAuth token cache (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
let isSigningIn = false;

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
  return onAuthStateChanged(auth, (user) => {
    if (!user && !isSigningIn) {
      cachedAccessToken = null;
    }
    onUserChange(user, user ? cachedAccessToken : null);
  });
}

export async function googleSignIn(
  mode: GoogleSignInMode = 'basic',
): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, createGoogleProvider(mode));
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken ?? '';
    cachedAccessToken = accessToken || cachedAccessToken || null;
    return { user: result.user, accessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getCachedGoogleAccessToken(): string | null {
  return cachedAccessToken;
}

export async function googleSignOut(): Promise<void> {
  cachedAccessToken = null;
  await signOut(auth);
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
