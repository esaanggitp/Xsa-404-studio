import React from 'react';
import { CheckCircle2, Copy, Download, FileText, Image as ImageIcon, ShieldCheck } from 'lucide-react';
import { StoryProject, StoryScene, WatermarkPreset } from '../types/studio';
import {
  captureThumbnailPng,
  generateChaptersText,
  generateSrtSubtitles,
} from '../lib/videoRenderer';
import { formatMsg, useAppPreferences } from '../contexts/AppPreferencesContext';

interface MonetizationPanelProps {
  project: StoryProject;
  scenes: StoryScene[];
  watermark: WatermarkPreset;
  onUpdateProject: (patch: Partial<StoryProject>) => void;
}

export const MonetizationPanel: React.FC<MonetizationPanelProps> = ({
  project,
  scenes,
  watermark,
  onUpdateProject,
}) => {
  const { t } = useAppPreferences();
  const [copied, setCopied] = React.useState(false);
  const [thumbBusy, setThumbBusy] = React.useState(false);

  const chaptersText = generateChaptersText(scenes);
  const readyAudioCount = scenes.filter((s) => s.audioStatus === 'ready').length;
  const hasEditedOrCustom = project.monetizationOriginalityChecked;

  const handleDownloadSrt = () => {
    const srt = generateSrtSubtitles(scenes);
    const blob = new Blob([srt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.title.replace(/[^a-zA-Z0-9_-]/g, '_') || 'subtitle'}.srt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadThumbnail = async () => {
    if (scenes.length === 0) return;
    setThumbBusy(true);
    try {
      const blob = await captureThumbnailPng(
        scenes[0],
        watermark,
        project.aspectRatio,
        project.seoTitle || project.title,
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.title.replace(/[^a-zA-Z0-9_-]/g, '_') || 'thumbnail'}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setThumbBusy(false);
    }
  };

  const handleCopyFullDescription = async () => {
    const full = `${project.seoDescription}\n\nChapters:\n${chaptersText}\n\nTags: ${project.seoTags.join(', ')}`;
    await navigator.clipboard.writeText(full);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="bg-white dark:bg-[#141821] border border-neutral-200 dark:border-white/8 rounded-xl p-5 space-y-5 shadow-xs dark:shadow-none">
      <div className="flex items-start justify-between gap-3 border-b border-neutral-200 dark:border-white/8 pb-4">
        <div>
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-[#E5A93C]" />
            <span>{t.monetization.title}</span>
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            {t.monetization.subtitle}
          </p>
        </div>
      </div>

      {/* Monetization Readiness Checklist */}
      <div className="space-y-2.5 text-xs">
        <div className="flex items-start gap-2.5 text-neutral-800 dark:text-neutral-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-500 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">{t.monetization.copyrightTitle}</p>
            <p className="text-neutral-500 dark:text-neutral-400">
              {formatMsg(t.monetization.copyrightDesc, {
                ready: readyAudioCount,
                total: scenes.length,
              })}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 text-neutral-800 dark:text-neutral-200">
          <CheckCircle2
            className={`w-4 h-4 shrink-0 mt-0.5 ${
              watermark.channelText || watermark.imageDataUrl
                ? 'text-emerald-600 dark:text-emerald-500'
                : 'text-amber-500'
            }`}
          />
          <div>
            <p className="font-medium">{t.monetization.watermarkTitle}</p>
            <p className="text-neutral-500 dark:text-neutral-400">
              {watermark.mode === 'image'
                ? t.monetization.watermarkImageActive
                : formatMsg(t.monetization.watermarkTextActive, {
                    text: watermark.channelText,
                    pos: watermark.position,
                  })}
            </p>
          </div>
        </div>

        <label className="flex items-start gap-2.5 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={hasEditedOrCustom}
            onChange={(e) =>
              onUpdateProject({ monetizationOriginalityChecked: e.target.checked })
            }
            className="mt-0.5 accent-[#E5A93C]"
          />
          <span className="text-neutral-700 dark:text-neutral-200 leading-relaxed">
            {t.monetization.originalityCheck}
          </span>
        </label>

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={project.monetizationSyntheticDisclosure}
            onChange={(e) =>
              onUpdateProject({ monetizationSyntheticDisclosure: e.target.checked })
            }
            className="mt-0.5 accent-[#E5A93C]"
          />
          <span className="text-neutral-700 dark:text-neutral-200 leading-relaxed">
            {t.monetization.syntheticCheckPrefix}{' '}
            <span className="text-neutral-950 dark:text-white font-medium">
              {t.monetization.syntheticCheckLabel}
            </span>{' '}
            {t.monetization.syntheticCheckSuffix}
          </span>
        </label>
      </div>

      {/* YouTube Metadata Editor */}
      <div className="space-y-3 pt-2 border-t border-neutral-200 dark:border-white/8">
        <div>
          <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
            {t.monetization.seoTitleLabel}
          </label>
          <input
            type="text"
            value={project.seoTitle}
            maxLength={100}
            onChange={(e) => onUpdateProject({ seoTitle: e.target.value })}
            className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white focus:outline-none focus:border-[#E5A93C]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
            {t.monetization.seoDescLabel}
          </label>
          <textarea
            rows={3}
            value={project.seoDescription}
            maxLength={3000}
            onChange={(e) => onUpdateProject({ seoDescription: e.target.value })}
            className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white focus:outline-none focus:border-[#E5A93C]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
            {t.monetization.chaptersLabel}
          </label>
          <pre className="text-[11px] font-mono tabular-nums text-neutral-700 dark:text-neutral-300 bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-200 dark:border-white/10 rounded-lg p-2.5 whitespace-pre-wrap">
            {chaptersText || t.monetization.chaptersFallback}
          </pre>
        </div>

        <div>
          <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
            {t.monetization.seoTagsLabel}
          </label>
          <input
            type="text"
            value={project.seoTags.join(', ')}
            onChange={(e) =>
              onUpdateProject({
                seoTags: e.target.value
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .slice(0, 15),
              })
            }
            className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white focus:outline-none focus:border-[#E5A93C]"
          />
        </div>
      </div>

      {/* Export Companion Assets */}
      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-200 dark:border-white/8">
        <button
          type="button"
          onClick={handleDownloadSrt}
          disabled={scenes.length === 0}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-neutral-300 text-neutral-700 hover:text-neutral-950 dark:border-white/10 dark:text-neutral-200 dark:hover:text-white rounded-lg transition-colors whitespace-nowrap"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>{t.monetization.downloadSrt}</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadThumbnail}
          disabled={scenes.length === 0 || thumbBusy}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-neutral-300 text-neutral-700 hover:text-neutral-950 dark:border-white/10 dark:text-neutral-200 dark:hover:text-white rounded-lg transition-colors whitespace-nowrap"
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>{thumbBusy ? t.monetization.creatingThumb : t.monetization.downloadThumb}</span>
        </button>

        <button
          type="button"
          onClick={handleCopyFullDescription}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-neutral-300 text-neutral-700 hover:text-neutral-950 dark:border-white/10 dark:text-neutral-200 dark:hover:text-white rounded-lg transition-colors whitespace-nowrap"
        >
          {copied ? (
            <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
          <span>{copied ? t.monetization.copied : t.monetization.copySeo}</span>
        </button>
      </div>
    </div>
  );
};
