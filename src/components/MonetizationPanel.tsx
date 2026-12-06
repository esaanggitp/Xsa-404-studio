import React from 'react';
import { CheckCircle2, Copy, Download, FileText, Image as ImageIcon, ShieldCheck } from 'lucide-react';
import { StoryProject, StoryScene, WatermarkPreset } from '../types/studio';
import {
  captureThumbnailPng,
  generateChaptersText,
  generateSrtSubtitles,
} from '../lib/videoRenderer';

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
    <div className="bg-[#141821] border border-white/8 rounded-xl p-5 space-y-5">
      <div className="flex items-start justify-between gap-3 border-b border-white/8 pb-4">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#E5A93C]" />
            <span>Kesiapan Monetisasi YouTube & SEO</span>
          </h3>
          <p className="text-xs text-neutral-400 mt-1">
            Pastikan konten storytelling memenuhi kebijakan orisinalitas dan transparansi YouTube Partner Program.
          </p>
        </div>
      </div>

      {/* Monetization Readiness Checklist */}
      <div className="space-y-2.5 text-xs">
        <div className="flex items-start gap-2.5 text-neutral-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Visual & Audio Bebas Klaim Hak Cipta</p>
            <p className="text-neutral-400">
              Visual unik per adegan, musik latar sintesis orisinal, dan sulih suara Gemini ({readyAudioCount}/{scenes.length} adegan siap).
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 text-neutral-200">
          <CheckCircle2
            className={`w-4 h-4 shrink-0 mt-0.5 ${
              watermark.channelText || watermark.imageDataUrl
                ? 'text-emerald-500'
                : 'text-amber-500'
            }`}
          />
          <div>
            <p className="font-medium">Identitas Watermark Channel Aktif</p>
            <p className="text-neutral-400">
              {watermark.mode === 'image'
                ? 'Logo gambar channel terpasang pada seluruh frame.'
                : `Watermark teks "${watermark.channelText}" aktif (${watermark.position}).`}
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
          <span className="text-neutral-200 leading-relaxed">
            Saya telah meninjau/menyunting naskah agar memiliki nilai edukasi dan komentar naratif orisinal (menghindari konten repetitif).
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
          <span className="text-neutral-200 leading-relaxed">
            Tandai label <span className="text-white font-medium">Altered or synthetic content</span> saat publikasi di YouTube Studio jika visual/suara menampilkan rekonstruksi AI realistis.
          </span>
        </label>
      </div>

      {/* YouTube Metadata Editor */}
      <div className="space-y-3 pt-2 border-t border-white/8">
        <div>
          <label className="block text-xs font-medium text-neutral-300 mb-1">
            Judul SEO YouTube
          </label>
          <input
            type="text"
            value={project.seoTitle}
            maxLength={100}
            onChange={(e) => onUpdateProject({ seoTitle: e.target.value })}
            className="w-full px-3 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#E5A93C]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-neutral-300 mb-1">
            Deskripsi & Babak Video (Chapters Otomatis)
          </label>
          <textarea
            rows={3}
            value={project.seoDescription}
            maxLength={3000}
            onChange={(e) => onUpdateProject({ seoDescription: e.target.value })}
            className="w-full px-3 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#E5A93C]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-neutral-300 mb-1">
            Chapters Timestamp
          </label>
          <pre className="text-[11px] font-mono tabular-nums text-neutral-300 bg-[#0B0E14] border border-white/10 rounded-lg p-2.5 whitespace-pre-wrap">
            {chaptersText || '00:00 Pembuka'}
          </pre>
        </div>

        <div>
          <label className="block text-xs font-medium text-neutral-300 mb-1">
            Tag SEO (pisahkan dengan koma)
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
            className="w-full px-3 py-2 text-xs bg-[#0B0E14] border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#E5A93C]"
          />
        </div>
      </div>

      {/* Export Companion Assets */}
      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/8">
        <button
          type="button"
          onClick={handleDownloadSrt}
          disabled={scenes.length === 0}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-white/10 text-neutral-200 hover:text-white rounded-lg transition-colors whitespace-nowrap"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Unduh Subtitle .SRT</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadThumbnail}
          disabled={scenes.length === 0 || thumbBusy}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-white/10 text-neutral-200 hover:text-white rounded-lg transition-colors whitespace-nowrap"
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>{thumbBusy ? 'Membuat...' : 'Unduh Thumbnail .PNG'}</span>
        </button>

        <button
          type="button"
          onClick={handleCopyFullDescription}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-white/10 text-neutral-200 hover:text-white rounded-lg transition-colors whitespace-nowrap"
        >
          {copied ? <Download className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Disalin' : 'Salin Paket SEO'}</span>
        </button>
      </div>
    </div>
  );
};
