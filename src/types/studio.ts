export type AspectRatio = '16:9' | '9:16';
export type CameraMotion =
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'drift-diagonal'
  | 'tilt-up'
  | 'pulse-beat'
  | 'static';
export type AtmosphereEffect =
  | 'sunbeams'
  | 'embers'
  | 'mist'
  | 'stars'
  | 'rain'
  | 'snow'
  | 'light-leak'
  | 'none';
export type VoiceName = 'Charon' | 'Kore' | 'Fenrir' | 'Puck' | 'Zephyr';
export type MusicMood = 'none' | 'epic-orchestral' | 'ancient-mystic' | 'deep-cosmos' | 'gentle-history';
export type VisualSourceType = 'preset' | 'svg' | 'upload' | 'drive';
export type WatermarkPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
export type WatermarkFontStyle = 'editorial' | 'cinema' | 'mono';

export interface WatermarkPreset {
  id: string;
  ownerId: string;
  name: string;
  mode: 'text' | 'image';
  channelText: string;
  imageDataUrl: string;
  position: WatermarkPosition;
  opacity: number;
  scale: number;
  accentColor: string;
  fontStyle: WatermarkFontStyle;
}

export interface StoryScene {
  id: string;
  ownerId: string;
  projectId: string;
  orderIndex: number;
  chapterTitle: string;
  narrationText: string;
  visualPrompt: string;
  cameraMotion: CameraMotion;
  atmosphereEffect: AtmosphereEffect;
  durationSec: number;
  visualSourceType: VisualSourceType;
  presetAssetKey: string;
  svgMarkup: string;
  audioStatus: 'pending' | 'ready' | 'error';
  audioError?: string;
  // Client-side hydrated media (never pushed as large blobs to Firestore)
  localImageDataUrl?: string;
  localAudioDataUrl?: string;
}

export interface StoryProject {
  id: string;
  ownerId: string;
  title: string;
  topic: string;
  language: string;
  visualStyle: string;
  aspectRatio: AspectRatio;
  voiceName: VoiceName;
  voiceStyle: string;
  musicMood: MusicMood;
  watermarkPresetId: string;
  status: 'draft' | 'ready' | 'exported';
  seoTitle: string;
  seoDescription: string;
  seoTags: string[];
  monetizationSyntheticDisclosure: boolean;
  monetizationOriginalityChecked: boolean;
  driveVideoFileId: string;
  youtubeVideoId: string;
  calendarEventId: string;
  sceneCount: number;
  totalDurationSec: number;
}

export interface YouTubeChannelInfo {
  id: string;
  title: string;
  customUrl?: string;
  thumbnailUrl?: string;
  subscriberCount?: string;
}

export interface ConfirmDialogState {
  open: boolean;
  title: string;
  description: string;
  details: string[];
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void>;
}

export interface AllowedUserEntry {
  email: string;
  active: boolean;
  note: string;
  rateLimitPerHour?: number;
  addedBy: string;
}

export interface GeminiQuotaStatus {
  user: {
    email: string;
    role: 'owner' | 'allowed';
    used: number;
    limit: number;
    remaining: number;
    resetInSec: number;
    windowSeconds: number;
  };
  upstream: {
    health: 'healthy' | 'throttled' | 'high_demand';
    cooldownRemainingSec: number;
    last429At: string | null;
    last503At?: string | null;
    lastSuccessAt: string | null;
    lastErrorMessage: string | null;
  };
  global?: {
    hasApiKey: boolean;
    dayKey: string;
    rpmLastMinute: number;
    requestsLastHour: number;
    dayRequests: {
      total: number;
      story: number;
      svg: number;
      rewrite: number;
      tts: number;
    };
    dayTokens: {
      prompt: number;
      candidates: number;
      total: number;
    };
    dayErrors429: number;
    dayErrors503?: number;
    activeUsersThisHour: number;
  };
  perEmailUsage?: Record<string, { used: number; resetInSec: number }>;
}

export interface AccessStatusInfo {
  authorized: boolean;
  isOwner: boolean;
  email: string;
  role: 'owner' | 'allowed' | 'denied';
  rateLimitPerHour?: number;
  quota?: GeminiQuotaStatus;
  reason?: string;
}

