import React, { useEffect, useState } from 'react';
import {
  Calendar,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  RefreshCw,
  UploadCloud,
  Youtube,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  AccessStatusInfo,
  ConfirmDialogState,
  GeminiQuotaStatus,
  StoryProject,
  StoryScene,
  WatermarkPreset,
  YouTubeChannelInfo,
} from '../types/studio';
import { AccessControlPanel } from './AccessControlPanel';
import {
  CalendarEventItem,
  createReleaseCalendarEvent,
  DriveFileItem,
  fetchDriveImageAsDataUrl,
  fetchMyYouTubeChannel,
  listDriveFiles,
  listUpcomingCalendarEvents,
  readGoogleDocText,
  readGoogleSheetTopics,
  uploadBlobToDrive,
  uploadVideoToYouTube,
} from '../lib/googleApis';
import {
  captureThumbnailPng,
  exportStoryVideo,
  generateChaptersText,
  generateSrtSubtitles,
} from '../lib/videoRenderer';
import { GoogleSignInMode } from '../lib/firebase';
import { formatMsg, useAppPreferences } from '../contexts/AppPreferencesContext';

interface IntegrationsHubProps {
  user: User | null;
  accessToken: string | null;
  hasYouTubeScope: boolean;
  accessStatus: AccessStatusInfo | null;
  quotaStatus: GeminiQuotaStatus | null;
  loadingQuota?: boolean;
  onRefreshAccess: () => Promise<void>;
  onRefreshQuota: () => Promise<void>;
  onGoogleSignIn: (mode?: GoogleSignInMode) => Promise<void>;
  project: StoryProject;
  scenes: StoryScene[];
  activeSceneIndex: number;
  watermark: WatermarkPreset;
  customMusicDataUrl: string | null;
  showSubtitles: boolean;
  onImportScriptText: (title: string, scriptText: string) => void;
  onApplyDriveImageToScene: (sceneIndex: number, dataUrl: string) => void;
  onUpdateProject: (patch: Partial<StoryProject>) => void;
  onRequestConfirm: (dialog: ConfirmDialogState) => void;
}

export const IntegrationsHub: React.FC<IntegrationsHubProps> = ({
  user,
  accessToken,
  hasYouTubeScope,
  accessStatus,
  quotaStatus,
  loadingQuota = false,
  onRefreshAccess,
  onRefreshQuota,
  onGoogleSignIn,
  project,
  scenes,
  activeSceneIndex,
  watermark,
  customMusicDataUrl,
  showSubtitles,
  onImportScriptText,
  onApplyDriveImageToScene,
  onUpdateProject,
  onRequestConfirm,
}) => {
  const { t, uiLang } = useAppPreferences();
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);
  const [channelInfo, setChannelInfo] = useState<YouTubeChannelInfo | null>(null);
  const [docInput, setDocInput] = useState('');
  const [sheetInput, setSheetInput] = useState('');
  const [sheetRows, setSheetRows] = useState<string[][]>([]);
  const [releaseDate, setReleaseDate] = useState(() => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [privacyStatus, setPrivacyStatus] = useState<'private' | 'unlisted'>('private');
  const [loadingMap, setLoadingMap] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const setLoading = (key: string, val: boolean) =>
    setLoadingMap((prev) => ({ ...prev, [key]: val }));

  const loadWorkspaceOverview = async () => {
    if (!accessToken) return;
    setLoading('overview', true);
    try {
      const [files, events, channel] = await Promise.all([
        listDriveFiles(accessToken).catch(() => []),
        listUpcomingCalendarEvents(accessToken).catch(() => []),
        hasYouTubeScope ? fetchMyYouTubeChannel(accessToken).catch(() => null) : Promise.resolve(null),
      ]);
      setDriveFiles(files);
      setCalendarEvents(events);
      setChannelInfo(channel);
    } finally {
      setLoading('overview', false);
    }
  };

  useEffect(() => {
    if (accessToken) {
      loadWorkspaceOverview();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, hasYouTubeScope]);

  if (!user || !accessToken) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        {user && (
          <AccessControlPanel
            user={user}
            accessStatus={accessStatus}
            quotaStatus={quotaStatus}
            loadingQuota={loadingQuota}
            onRefreshAccess={onRefreshAccess}
            onRefreshQuota={onRefreshQuota}
          />
        )}

        <div className="bg-white dark:bg-[#141821] border border-neutral-200 dark:border-white/8 rounded-xl p-8 space-y-5 shadow-xs dark:shadow-none">
          <h2 className="text-xl font-semibold text-neutral-900 dark:text-white">
            {t.integrations.connectTitle}
          </h2>
          <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
            {t.integrations.connectDesc}
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onGoogleSignIn('workspace')}
              className="inline-flex items-center gap-3 px-4 py-2.5 bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-[#1F1F1F] dark:hover:bg-neutral-100 rounded-lg font-medium text-sm transition-colors shadow-sm cursor-pointer"
            >
              <svg className="w-5 h-5" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>{t.integrations.btnWorkspace}</span>
            </button>

            <button
              type="button"
              onClick={() => onGoogleSignIn('all')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#E5A93C] text-[#0B0E14] hover:bg-[#F0B84E] rounded-lg font-semibold text-sm transition-colors cursor-pointer"
            >
              <Youtube className="w-4 h-4" />
              <span>{t.integrations.btnWorkspaceYt}</span>
            </button>
          </div>

          <div className="rounded-lg border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-[#0B0E14] p-4 space-y-2 text-xs text-neutral-700 dark:text-neutral-300">
            <p className="font-semibold text-amber-700 dark:text-[#E5A93C]">
              {t.integrations.oauthHelpTitle}
            </p>
            <ul className="list-disc pl-4 space-y-1 text-neutral-600 dark:text-neutral-400">
              <li>{t.integrations.oauthHelp1}</li>
              <li>{t.integrations.oauthHelp2}</li>
              <li>{t.integrations.oauthHelp3}</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  const handleImportDoc = async (idOrUrl: string) => {
    if (!idOrUrl.trim()) return;
    setLoading('docs', true);
    setFeedback(null);
    try {
      const result = await readGoogleDocText(accessToken, idOrUrl);
      onImportScriptText(result.title, result.text);
      setFeedback({
        type: 'ok',
        text: formatMsg(t.integrations.messages.docImported, { title: result.title }),
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : t.integrations.messages.docErr,
      });
    } finally {
      setLoading('docs', false);
    }
  };

  const handleLoadSheet = async (idOrUrl: string) => {
    if (!idOrUrl.trim()) return;
    setLoading('sheets', true);
    setFeedback(null);
    try {
      const result = await readGoogleSheetTopics(accessToken, idOrUrl);
      setSheetRows(result.rows);
      setFeedback({
        type: 'ok',
        text: formatMsg(t.integrations.messages.sheetLoaded, {
          count: result.rows.length,
          title: result.title,
          sheet: result.sheetName,
        }),
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : t.integrations.messages.sheetErr,
      });
    } finally {
      setLoading('sheets', false);
    }
  };

  const handleSaveBundleToDrive = () => {
    const safeName = project.title.replace(/[^a-zA-Z0-9_-]/g, '_') || 'KisahStudio_Video';
    onRequestConfirm({
      open: true,
      title: t.integrations.dialogs.driveTitle,
      description: t.integrations.dialogs.driveDesc,
      details: [
        `${project.title}`,
        `${project.aspectRatio} (${scenes.length} ${t.canvas.scenesUnit})`,
        `${safeName}.webm, ${safeName}.srt, ${safeName}_thumb.png`,
      ],
      confirmLabel: t.integrations.dialogs.driveConfirm,
      onConfirm: async () => {
        const rendered = await exportStoryVideo({
          scenes,
          aspectRatio: project.aspectRatio,
          watermark,
          musicMood: project.musicMood,
          customMusicDataUrl,
          showSubtitles,
          onProgress: () => {},
        });
        const videoFile = await uploadBlobToDrive(
          accessToken,
          `${safeName}.${rendered.extension}`,
          rendered.blob,
          rendered.mimeType,
        );
        const srtBlob = new Blob([generateSrtSubtitles(scenes)], { type: 'text/plain' });
        await uploadBlobToDrive(accessToken, `${safeName}.srt`, srtBlob, 'text/plain');
        if (scenes[0]) {
          const thumbBlob = await captureThumbnailPng(
            scenes[0],
            watermark,
            project.aspectRatio,
            project.seoTitle || project.title,
          );
          await uploadBlobToDrive(accessToken, `${safeName}_thumb.png`, thumbBlob, 'image/png');
        }
        onUpdateProject({ driveVideoFileId: videoFile.id, status: 'exported' });
        setFeedback({
          type: 'ok',
          text: formatMsg(t.integrations.messages.driveSaved, { name: videoFile.name }),
        });
        await loadWorkspaceOverview();
      },
    });
  };

  const handleUploadToYouTube = () => {
    const fullDesc = `${project.seoDescription}\n\nChapters:\n${generateChaptersText(scenes)}`;
    onRequestConfirm({
      open: true,
      title: t.integrations.dialogs.ytTitle,
      description: t.integrations.dialogs.ytDesc,
      details: [
        `Channel: ${channelInfo?.title || 'YouTube Channel'}`,
        `${(project.seoTitle || project.title).slice(0, 100)}`,
        `${privacyStatus === 'private' ? t.integrations.privacyPrivate : t.integrations.privacyUnlisted}`,
        `${t.monetization.syntheticCheckLabel}: ${
          project.monetizationSyntheticDisclosure
            ? t.integrations.dialogs.activeLabel
            : t.integrations.dialogs.inactiveLabel
        }`,
      ],
      confirmLabel: t.integrations.dialogs.ytConfirm,
      onConfirm: async () => {
        const rendered = await exportStoryVideo({
          scenes,
          aspectRatio: project.aspectRatio,
          watermark,
          musicMood: project.musicMood,
          customMusicDataUrl,
          showSubtitles,
          onProgress: () => {},
        });
        const uploaded = await uploadVideoToYouTube({
          token: accessToken,
          videoBlob: rendered.blob,
          title: project.seoTitle || project.title,
          description: fullDesc,
          tags: project.seoTags,
          privacyStatus,
          containsSyntheticMedia: project.monetizationSyntheticDisclosure,
        });
        onUpdateProject({ youtubeVideoId: uploaded.id, status: 'exported' });
        setFeedback({
          type: 'ok',
          text: formatMsg(t.integrations.messages.ytUploaded, {
            privacy: privacyStatus,
            id: uploaded.id,
          }),
        });
      },
    });
  };

  const handleScheduleCalendar = () => {
    const iso = new Date(releaseDate).toISOString();
    const locale = uiLang === 'en' ? 'en-US' : 'id-ID';
    onRequestConfirm({
      open: true,
      title: t.integrations.dialogs.calTitle,
      description: t.integrations.dialogs.calDesc,
      details: [
        `[YouTube Release] ${project.title}`,
        `${new Date(releaseDate).toLocaleString(locale)}`,
      ],
      confirmLabel: t.integrations.dialogs.calConfirm,
      onConfirm: async () => {
        const evt = await createReleaseCalendarEvent(accessToken, {
          title: project.title,
          description: `YouTube storytelling release (${project.aspectRatio}).\nSEO Title: ${project.seoTitle}`,
          startIso: iso,
        });
        onUpdateProject({ calendarEventId: evt.id });
        setFeedback({
          type: 'ok',
          text: formatMsg(t.integrations.messages.calAdded, { summary: evt.summary }),
        });
        await loadWorkspaceOverview();
      },
    });
  };

  return (
    <div className="space-y-6">
      <AccessControlPanel
        user={user}
        accessStatus={accessStatus}
        quotaStatus={quotaStatus}
        loadingQuota={loadingQuota}
        onRefreshAccess={onRefreshAccess}
        onRefreshQuota={onRefreshQuota}
      />

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-500/30 dark:text-emerald-300'
              : 'bg-red-50 border-red-200 text-red-700 dark:bg-red-950/40 dark:border-red-500/30 dark:text-red-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* YouTube Studio Direct Upload */}
        <section className="bg-white dark:bg-[#141821] border border-neutral-200 dark:border-white/8 rounded-xl p-6 space-y-4 shadow-xs dark:shadow-none">
          <div className="flex items-center justify-between gap-3 border-b border-neutral-200 dark:border-white/8 pb-3">
            <div className="flex items-center gap-2.5">
              <Youtube className="w-5 h-5 text-red-500" />
              <div>
                <h3 className="text-base font-semibold text-neutral-900 dark:text-white">
                  {t.integrations.ytTitle}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {channelInfo
                    ? `${channelInfo.title} ${channelInfo.customUrl ? `· ${channelInfo.customUrl}` : ''}`
                    : t.integrations.ytReadyDesc}
                </p>
              </div>
            </div>
            {project.youtubeVideoId && (
              <a
                href={`https://studio.youtube.com/video/${project.youtubeVideoId}/edit`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 text-xs text-amber-700 dark:text-[#E5A93C] hover:underline"
              >
                <span>{t.integrations.openYtStudio}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                {t.integrations.privacyLabel}
              </label>
              <select
                value={privacyStatus}
                onChange={(e) => setPrivacyStatus(e.target.value as 'private' | 'unlisted')}
                className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white"
              >
                <option value="private">{t.integrations.privacyPrivate}</option>
                <option value="unlisted">{t.integrations.privacyUnlisted}</option>
              </select>
            </div>
            <div className="flex items-end">
              {!hasYouTubeScope ? (
                <button
                  type="button"
                  onClick={() => onGoogleSignIn('youtube')}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold bg-red-50 border border-red-300 text-red-700 hover:bg-red-100 dark:bg-red-600/20 dark:border-red-500/40 dark:text-red-200 dark:hover:bg-red-600/30 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Youtube className="w-3.5 h-3.5 text-red-500 dark:text-red-400" />
                  <span>{t.integrations.grantYtBtn}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleUploadToYouTube}
                  disabled={scenes.length === 0}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] hover:bg-[#F0B84E] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>{t.integrations.uploadYtBtn}</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Google Drive Export & Asset Import */}
        <section className="bg-white dark:bg-[#141821] border border-neutral-200 dark:border-white/8 rounded-xl p-6 space-y-4 shadow-xs dark:shadow-none">
          <div className="flex items-center justify-between gap-3 border-b border-neutral-200 dark:border-white/8 pb-3">
            <div className="flex items-center gap-2.5">
              <FolderOpen className="w-5 h-5 text-amber-600 dark:text-[#E5A93C]" />
              <div>
                <h3 className="text-base font-semibold text-neutral-900 dark:text-white">
                  {t.integrations.driveTitle}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {t.integrations.driveDesc}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadWorkspaceOverview}
              className="p-2 text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white rounded-lg"
              aria-label={t.integrations.refreshDriveAria}
            >
              <RefreshCw className={`w-4 h-4 ${loadingMap.overview ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <button
            type="button"
            onClick={handleSaveBundleToDrive}
            disabled={scenes.length === 0}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-[#0B0E14] dark:hover:bg-neutral-200 disabled:opacity-50 rounded-lg transition-colors"
          >
            <UploadCloud className="w-4 h-4" />
            <span>{t.integrations.saveBundleDriveBtn}</span>
          </button>

          {driveFiles.length > 0 && (
            <div className="max-h-40 overflow-y-auto divide-y divide-neutral-200 dark:divide-white/8 border border-neutral-200 dark:border-white/8 rounded-lg bg-neutral-50 dark:bg-[#0B0E14]">
              {driveFiles.map((f) => {
                const isImage = f.mimeType.startsWith('image/');
                const isDoc = f.mimeType.includes('document');
                const isSheet = f.mimeType.includes('spreadsheet');
                return (
                  <div
                    key={f.id}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="truncate text-neutral-800 dark:text-neutral-200">{f.name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      {isImage && (
                        <button
                          type="button"
                          onClick={async () => {
                            const dataUrl = await fetchDriveImageAsDataUrl(accessToken, f.id);
                            onApplyDriveImageToScene(activeSceneIndex, dataUrl);
                            setFeedback({
                              type: 'ok',
                              text: formatMsg(t.integrations.messages.driveImgApplied, {
                                name: f.name,
                                scene: activeSceneIndex + 1,
                              }),
                            });
                          }}
                          className="text-amber-700 dark:text-[#E5A93C] hover:underline"
                        >
                          {t.integrations.useInScene}
                        </button>
                      )}
                      {isDoc && (
                        <button
                          type="button"
                          onClick={() => handleImportDoc(f.id)}
                          className="text-amber-700 dark:text-[#E5A93C] hover:underline"
                        >
                          {t.integrations.importScript}
                        </button>
                      )}
                      {isSheet && (
                        <button
                          type="button"
                          onClick={() => handleLoadSheet(f.id)}
                          className="text-amber-700 dark:text-[#E5A93C] hover:underline"
                        >
                          {t.integrations.loadTopics}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Google Docs Importer */}
        <section className="bg-white dark:bg-[#141821] border border-neutral-200 dark:border-white/8 rounded-xl p-6 space-y-4 shadow-xs dark:shadow-none">
          <div className="flex items-center gap-2.5 border-b border-neutral-200 dark:border-white/8 pb-3">
            <FileText className="w-5 h-5 text-sky-500 dark:text-sky-400" />
            <div>
              <h3 className="text-base font-semibold text-neutral-900 dark:text-white">
                {t.integrations.docsTitle}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {t.integrations.docsDesc}
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={docInput}
              onChange={(e) => setDocInput(e.target.value)}
              placeholder={t.integrations.docsPlaceholder}
              className="flex-1 px-3 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white focus:outline-none focus:border-[#E5A93C]"
            />
            <button
              type="button"
              onClick={() => handleImportDoc(docInput)}
              disabled={loadingMap.docs || !docInput.trim()}
              className="px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] rounded-lg hover:bg-[#F0B84E] disabled:opacity-50 whitespace-nowrap"
            >
              {loadingMap.docs ? t.common.loading : t.integrations.importDocsBtn}
            </button>
          </div>
        </section>

        {/* Google Sheets Topic Calendar + Google Calendar */}
        <section className="bg-white dark:bg-[#141821] border border-neutral-200 dark:border-white/8 rounded-xl p-6 space-y-5 shadow-xs dark:shadow-none">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 border-b border-neutral-200 dark:border-white/8 pb-3">
              <FileSpreadsheet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <div>
                <h3 className="text-base font-semibold text-neutral-900 dark:text-white">
                  {t.integrations.sheetsCalTitle}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {t.integrations.sheetsCalDesc}
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={sheetInput}
                onChange={(e) => setSheetInput(e.target.value)}
                placeholder={t.integrations.sheetsPlaceholder}
                className="flex-1 px-3 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white focus:outline-none focus:border-[#E5A93C]"
              />
              <button
                type="button"
                onClick={() => handleLoadSheet(sheetInput)}
                disabled={loadingMap.sheets || !sheetInput.trim()}
                className="px-4 py-2 text-xs font-semibold border border-neutral-300 text-neutral-800 hover:bg-neutral-100 dark:border-white/15 dark:text-white rounded-lg dark:hover:bg-white/5 disabled:opacity-50 whitespace-nowrap"
              >
                {loadingMap.sheets ? t.common.loading : t.integrations.readSheetsBtn}
              </button>
            </div>

            {sheetRows.length > 0 && (
              <div className="max-h-36 overflow-y-auto divide-y divide-neutral-200 dark:divide-white/8 border border-neutral-200 dark:border-white/8 rounded-lg bg-neutral-50 dark:bg-[#0B0E14]">
                {sheetRows.slice(1).map((row, idx) => (
                  <div
                    key={idx}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="truncate text-neutral-800 dark:text-neutral-200">
                      {row[0] || t.integrations.untitledTopic} {row[1] ? `· ${row[1]}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => onImportScriptText(row[0] || 'Episode Sheets', row.join(' — '))}
                      className="text-amber-700 dark:text-[#E5A93C] hover:underline shrink-0"
                    >
                      {t.integrations.useTopic}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-neutral-200 dark:border-white/8 space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-neutral-800 dark:text-neutral-200">
              <Calendar className="w-4 h-4 text-amber-600 dark:text-[#E5A93C]" />
              <span>{t.integrations.scheduleTitle}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="datetime-local"
                value={releaseDate}
                onChange={(e) => setReleaseDate(e.target.value)}
                className="flex-1 min-w-[200px] px-3 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white font-mono"
              />
              <button
                type="button"
                onClick={handleScheduleCalendar}
                className="px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] rounded-lg hover:bg-[#F0B84E] whitespace-nowrap"
              >
                {t.integrations.scheduleBtn}
              </button>
            </div>

            {calendarEvents.length > 0 && (
              <div className="text-xs text-neutral-500 dark:text-neutral-400 space-y-1 pt-1">
                {calendarEvents.slice(0, 3).map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between gap-2">
                    <span className="truncate text-neutral-700 dark:text-neutral-300">
                      {ev.summary}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] shrink-0">
                      {(ev.start?.dateTime || ev.start?.date || '').slice(0, 10)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
