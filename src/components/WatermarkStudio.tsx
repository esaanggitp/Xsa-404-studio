import React, { useState } from 'react';
import {
  Check,
  Image as ImageIcon,
  Loader2,
  Plus,
  Save,
  Trash2,
  Type as TypeIcon,
  Upload,
  Youtube,
} from 'lucide-react';
import { WatermarkFontStyle, WatermarkPosition, WatermarkPreset } from '../types/studio';
import { fetchWithAuth, parseApiJsonResponse } from '../lib/firebase';
import { fetchMyYouTubeChannel } from '../lib/googleApis';
import { formatMsg, useAppPreferences } from '../contexts/AppPreferencesContext';

interface WatermarkStudioProps {
  activeWatermark: WatermarkPreset;
  savedPresets: WatermarkPreset[];
  isAuthenticated: boolean;
  accessToken: string | null;
  hasYouTubeScope: boolean;
  onConnectYouTube: () => Promise<string | null>;
  onChangeActiveWatermark: (preset: WatermarkPreset) => void;
  onSavePreset: (preset: WatermarkPreset) => Promise<void>;
  onDeletePreset: (presetId: string) => Promise<void>;
}

const POSITION_KEYS: WatermarkPosition[] = [
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
  'center',
];

const FONT_STYLES: { value: WatermarkFontStyle; label: string }[] = [
  { value: 'cinema', label: 'Cinema Display' },
  { value: 'editorial', label: 'Editorial Sans' },
  { value: 'mono', label: 'Timecode Mono' },
];

export const WatermarkStudio: React.FC<WatermarkStudioProps> = ({
  activeWatermark,
  savedPresets,
  isAuthenticated,
  accessToken,
  hasYouTubeScope,
  onConnectYouTube,
  onChangeActiveWatermark,
  onSavePreset,
  onDeletePreset,
}) => {
  const { t } = useAppPreferences();
  const [saving, setSaving] = useState(false);
  const [syncingYoutube, setSyncingYoutube] = useState(false);
  const [lookingUpChannel, setLookingUpChannel] = useState(false);
  const [channelLookupInput, setChannelLookupInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const cropAvatarToCircleDataUrl = (rawDataUrl: string): Promise<string> =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const size = 240;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.beginPath();
          ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
          ctx.closePath();
          ctx.clip();
          ctx.drawImage(img, 0, 0, size, size);
          resolve(c.toDataURL('image/png'));
        } else {
          resolve(rawDataUrl);
        }
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    });

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 320;
        const ratio = Math.min(maxDim / img.width, maxDim / img.height, 1);
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = c.toDataURL('image/png');
          onChangeActiveWatermark({
            ...activeWatermark,
            mode: 'image',
            imageDataUrl: dataUrl,
          });
          setStatusMsg(t.watermark.messages.imageLoaded);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      await onSavePreset(activeWatermark);
      setStatusMsg(
        isAuthenticated ? t.watermark.messages.savedCloud : t.watermark.messages.savedLocal,
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : t.watermark.messages.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateNewPreset = () => {
    const newId = `wm_${Date.now()}`;
    onChangeActiveWatermark({
      ...activeWatermark,
      id: newId,
      name: `Preset Channel ${savedPresets.length + 1}`,
    });
  };

  const handleSyncFromYouTube = async () => {
    setStatusMsg(null);
    setSyncingYoutube(true);
    try {
      let tokenToUse = hasYouTubeScope ? accessToken : null;
      if (!tokenToUse) {
        tokenToUse = await onConnectYouTube();
      }
      if (!tokenToUse) {
        setSyncingYoutube(false);
        return;
      }

      let channel = null;
      try {
        channel = await fetchMyYouTubeChannel(tokenToUse);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.toLowerCase().includes('insufficient authentication scopes')) {
          const freshToken = await onConnectYouTube();
          if (!freshToken) return;
          channel = await fetchMyYouTubeChannel(freshToken);
        } else {
          throw err;
        }
      }

      if (!channel) {
        setStatusMsg(t.watermark.messages.noYtChannel);
        return;
      }

      let syncedLogoUrl = activeWatermark.imageDataUrl;
      if (channel.thumbnailUrl) {
        const proxyRes = await fetchWithAuth(
          `/api/youtube/avatar?url=${encodeURIComponent(channel.thumbnailUrl)}`,
        );
        const proxyData = await parseApiJsonResponse(
          proxyRes,
          t.watermark.messages.syncFallbackErr,
        );
        if (proxyRes.ok && proxyData?.dataUrl) {
          syncedLogoUrl = await cropAvatarToCircleDataUrl(proxyData.dataUrl);
        }
      }

      const handleLabel = channel.customUrl || channel.title;
      onChangeActiveWatermark({
        ...activeWatermark,
        mode: syncedLogoUrl ? 'image' : 'text',
        channelText: handleLabel.slice(0, 60),
        imageDataUrl: syncedLogoUrl,
        name: `Logo ${channel.title}`.slice(0, 80),
      });
      setStatusMsg(
        formatMsg(t.watermark.messages.syncSuccess, {
          title: channel.title,
          handle: handleLabel,
        }),
      );
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : t.watermark.messages.syncFallbackErr,
      );
    } finally {
      setSyncingYoutube(false);
    }
  };

  const handleLookupPublicYouTube = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!channelLookupInput.trim()) return;
    setStatusMsg(null);
    setLookingUpChannel(true);
    try {
      const res = await fetchWithAuth('/api/youtube/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelInput: channelLookupInput.trim() }),
      });
      const data = await parseApiJsonResponse(res, t.watermark.messages.lookupFailed);
      if (!res.ok) {
        throw new Error(data?.error || t.watermark.messages.lookupFailed);
      }
      const circularLogo = await cropAvatarToCircleDataUrl(data.dataUrl);
      const handleLabel = data.handle || data.title;
      onChangeActiveWatermark({
        ...activeWatermark,
        mode: 'image',
        channelText: String(handleLabel).slice(0, 60),
        imageDataUrl: circularLogo,
        name: `Logo ${data.title}`.slice(0, 80),
      });
      setStatusMsg(
        formatMsg(t.watermark.messages.lookupSuccess, {
          title: data.title,
          handle: handleLabel,
        }),
      );
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : t.watermark.messages.lookupFailed,
      );
    } finally {
      setLookingUpChannel(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Watermark Editor Controls */}
      <div className="lg:col-span-7 bg-white dark:bg-[#141821] border border-neutral-200 dark:border-white/8 rounded-xl p-6 space-y-6 shadow-xs dark:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 dark:border-white/8 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">
              {t.watermark.title}
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              {t.watermark.subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCreateNewPreset}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-neutral-300 text-neutral-700 hover:text-neutral-950 dark:border-white/10 dark:text-neutral-200 dark:hover:text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.watermark.newPreset}</span>
            </button>
          </div>
        </div>

        {/* Always-visible Instant YouTube Channel Logo & Handle Sync (No OAuth required) */}
        <form
          onSubmit={handleLookupPublicYouTube}
          className="bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-200 dark:border-white/10 rounded-lg p-3.5 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-neutral-900 dark:text-white">
              <Youtube className="w-4 h-4 text-red-500 dark:text-red-400" />
              <span>{t.watermark.lookupTitle}</span>
            </div>
            <button
              type="button"
              onClick={handleSyncFromYouTube}
              disabled={syncingYoutube}
              className="text-[11px] text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white underline transition-colors cursor-pointer"
            >
              {syncingYoutube ? t.watermark.lookupOauthConnecting : t.watermark.lookupOauthFallback}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={channelLookupInput}
              onChange={(e) => setChannelLookupInput(e.target.value)}
              placeholder={t.watermark.lookupPlaceholder}
              className="flex-1 min-w-[220px] px-3 py-2 text-xs bg-white dark:bg-[#141821] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white focus:outline-none focus:border-[#E5A93C]"
            />
            <button
              type="submit"
              disabled={lookingUpChannel || !channelLookupInput.trim()}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] hover:bg-[#F0B84E] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lookingUpChannel ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Youtube className="w-3.5 h-3.5" />
              )}
              <span>{lookingUpChannel ? t.watermark.lookupFetching : t.watermark.lookupButton}</span>
            </button>
          </div>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
              {t.watermark.presetNameLabel}
            </label>
            <input
              type="text"
              value={activeWatermark.name}
              onChange={(e) =>
                onChangeActiveWatermark({ ...activeWatermark, name: e.target.value })
              }
              maxLength={80}
              className="w-full px-3 py-2 text-sm bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white focus:outline-none focus:border-[#E5A93C]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
              {t.watermark.watermarkTypeLabel}
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-100 dark:bg-[#0B0E14] border border-neutral-200 dark:border-white/10 rounded-lg">
              <button
                type="button"
                onClick={() => onChangeActiveWatermark({ ...activeWatermark, mode: 'text' })}
                className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  activeWatermark.mode === 'text'
                    ? 'bg-[#E5A93C] text-[#0B0E14]'
                    : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white'
                }`}
              >
                <TypeIcon className="w-3.5 h-3.5" />
                <span>{t.watermark.modeText}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeActiveWatermark({ ...activeWatermark, mode: 'image' })}
                className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  activeWatermark.mode === 'image'
                    ? 'bg-[#E5A93C] text-[#0B0E14]'
                    : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>{t.watermark.modeImage}</span>
              </button>
            </div>
          </div>
        </div>

        {activeWatermark.mode === 'text' ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                {t.watermark.channelTextLabel}
              </label>
              <input
                type="text"
                value={activeWatermark.channelText}
                onChange={(e) =>
                  onChangeActiveWatermark({ ...activeWatermark, channelText: e.target.value })
                }
                placeholder={t.watermark.channelTextPlaceholder}
                maxLength={60}
                className="w-full px-3 py-2 text-sm bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white focus:outline-none focus:border-[#E5A93C]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                {t.watermark.fontStyleLabel}
              </label>
              <select
                value={activeWatermark.fontStyle}
                onChange={(e) =>
                  onChangeActiveWatermark({
                    ...activeWatermark,
                    fontStyle: e.target.value as WatermarkFontStyle,
                  })
                }
                className="w-full px-3 py-2 text-sm bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-300 dark:border-white/10 rounded-lg text-neutral-900 dark:text-white focus:outline-none focus:border-[#E5A93C]"
              >
                {FONT_STYLES.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : (
          <div className="bg-neutral-50 dark:bg-[#0B0E14] border border-neutral-200 dark:border-white/10 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {activeWatermark.imageDataUrl ? (
                <img
                  src={activeWatermark.imageDataUrl}
                  alt="Logo watermark channel"
                  className="h-12 w-auto max-w-[120px] object-contain rounded border border-neutral-300 dark:border-white/10 bg-neutral-900/10 dark:bg-black/40 p-1"
                />
              ) : (
                <div className="h-12 w-24 rounded border border-dashed border-neutral-300 dark:border-white/20 flex items-center justify-center text-xs text-neutral-500">
                  {t.watermark.noLogoYet}
                </div>
              )}
              <div>
                <p className="text-xs font-medium text-neutral-900 dark:text-white">
                  {t.watermark.uploadLogoTitle}
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {t.watermark.uploadLogoHint}
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2 px-3 py-2 text-xs font-medium bg-neutral-200 hover:bg-neutral-300 text-neutral-900 dark:bg-white/10 dark:hover:bg-white/15 dark:text-white rounded-lg cursor-pointer transition-colors whitespace-nowrap shrink-0">
              <Upload className="w-3.5 h-3.5" />
              <span>{t.watermark.chooseImage}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/svg+xml,image/webp"
                onChange={handleImageUpload}
                className="hidden"
              />
            </label>
          </div>
        )}

        {/* Position, Opacity, Scale, Accent */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-2">
              {t.watermark.positionLabel}
            </label>
            <div className="flex flex-wrap gap-2">
              {POSITION_KEYS.map((posKey) => (
                <button
                  key={posKey}
                  type="button"
                  onClick={() =>
                    onChangeActiveWatermark({ ...activeWatermark, position: posKey })
                  }
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    activeWatermark.position === posKey
                      ? 'border-amber-600 bg-amber-50 text-amber-800 dark:border-[#E5A93C] dark:bg-[#E5A93C]/15 dark:text-[#E5A93C]'
                      : 'border-neutral-300 bg-neutral-50 text-neutral-700 hover:text-neutral-950 dark:border-white/10 dark:bg-[#0B0E14] dark:text-neutral-300 dark:hover:text-white'
                  }`}
                >
                  {t.watermark.positions[posKey]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <div className="flex justify-between text-xs text-neutral-700 dark:text-neutral-300 mb-1.5">
                <span>{t.watermark.opacityLabel}</span>
                <span className="font-mono tabular-nums">
                  {Math.round(activeWatermark.opacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.15}
                max={1}
                step={0.05}
                value={activeWatermark.opacity}
                onChange={(e) =>
                  onChangeActiveWatermark({
                    ...activeWatermark,
                    opacity: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-[#E5A93C]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-neutral-700 dark:text-neutral-300 mb-1.5">
                <span>{t.watermark.scaleLabel}</span>
                <span className="font-mono tabular-nums">{activeWatermark.scale.toFixed(1)}×</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.8}
                step={0.1}
                value={activeWatermark.scale}
                onChange={(e) =>
                  onChangeActiveWatermark({
                    ...activeWatermark,
                    scale: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-[#E5A93C]"
              />
            </div>

            <div>
              <label className="block text-xs text-neutral-700 dark:text-neutral-300 mb-1.5">
                {t.watermark.accentColorLabel}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={activeWatermark.accentColor}
                  onChange={(e) =>
                    onChangeActiveWatermark({ ...activeWatermark, accentColor: e.target.value })
                  }
                  className="w-9 h-8 rounded bg-transparent border border-neutral-300 dark:border-white/10 cursor-pointer"
                />
                <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
                  {activeWatermark.accentColor}
                </span>
              </div>
            </div>
          </div>
        </div>

        {statusMsg && (
          <p className="text-xs text-amber-700 dark:text-[#E5A93C]">{statusMsg}</p>
        )}

        <div className="flex items-center justify-end pt-2 border-t border-neutral-200 dark:border-white/8">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] rounded-lg hover:bg-[#F0B84E] disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? t.common.saving : t.watermark.savePreset}</span>
          </button>
        </div>
      </div>

      {/* Right: Saved Channel Presets List */}
      <div className="lg:col-span-5 bg-white dark:bg-[#141821] border border-neutral-200 dark:border-white/8 rounded-xl p-6 space-y-4 shadow-xs dark:shadow-none">
        <h3 className="text-base font-semibold text-neutral-900 dark:text-white">
          {t.watermark.savedPresetsTitle}
        </h3>
        {savedPresets.length === 0 ? (
          <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
            {t.watermark.savedPresetsEmpty}
          </p>
        ) : (
          <div className="divide-y divide-neutral-200 dark:divide-white/8">
            {savedPresets.map((p) => {
              const selected = p.id === activeWatermark.id;
              return (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onChangeActiveWatermark(p)}
                    className="flex-1 text-left min-w-0"
                  >
                    <div className="flex items-center gap-2">
                      {selected && (
                        <Check className="w-3.5 h-3.5 text-amber-600 dark:text-[#E5A93C] shrink-0" />
                      )}
                      <span className="text-sm font-medium text-neutral-900 dark:text-white truncate">
                        {p.name}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
                      {p.mode === 'image' ? t.watermark.imageLogoLabel : p.channelText} ·{' '}
                      {t.watermark.positions[p.position] || p.position} ·{' '}
                      {Math.round(p.opacity * 100)}%
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeletePreset(p.id)}
                    aria-label={`${t.watermark.deletePresetAria} ${p.name}`}
                    className="p-2 text-neutral-500 hover:text-red-600 dark:text-neutral-400 dark:hover:text-red-400 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
