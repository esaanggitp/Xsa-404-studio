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
import { fetchWithAuth } from '../lib/firebase';
import { fetchMyYouTubeChannel } from '../lib/googleApis';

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

const POSITIONS: { value: WatermarkPosition; label: string }[] = [
  { value: 'top-left', label: 'Kiri Atas' },
  { value: 'top-right', label: 'Kanan Atas' },
  { value: 'bottom-left', label: 'Kiri Bawah' },
  { value: 'bottom-right', label: 'Kanan Bawah' },
  { value: 'center', label: 'Tengah' },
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

    // Resize/compress logo cleanly under 120KB for crisp canvas rendering & Firestore preset storage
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
          setStatusMsg('Logo gambar watermark berhasil dimuat.');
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
        isAuthenticated
          ? 'Preset watermark tersimpan ke akun cloud Anda.'
          : 'Preset watermark diperbarui secara lokal (masuk Google untuk menyimpan ke cloud).',
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal menyimpan preset.');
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
        setStatusMsg('Akun Google ini belum memiliki channel YouTube aktif.');
        return;
      }

      let syncedLogoUrl = activeWatermark.imageDataUrl;
      if (channel.thumbnailUrl) {
        const proxyRes = await fetchWithAuth(
          `/api/youtube/avatar?url=${encodeURIComponent(channel.thumbnailUrl)}`,
        );
        const proxyData = await proxyRes.json();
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
        `Berhasil menyinkronkan logo & nama channel "${channel.title}" (${handleLabel}) dari YouTube.`,
      );
    } catch (err) {
      setStatusMsg(
        err instanceof Error
          ? err.message
          : 'Gagal mengambil logo via OAuth. Gunakan kolom @handle/link YouTube di bawah tanpa perlu izin OAuth.',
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
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Gagal mengambil logo channel YouTube.');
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
        `Logo & nama channel "${data.title}" (${handleLabel}) berhasil diambil langsung dari YouTube.`,
      );
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Gagal mengambil logo channel YouTube.',
      );
    } finally {
      setLookingUpChannel(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Watermark Editor Controls */}
      <div className="lg:col-span-7 bg-[#141821] border border-white/8 rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Kustomisasi Watermark Channel</h2>
            <p className="text-xs text-neutral-400 mt-1">
              Lindungi orisinalitas video YouTube 16:9 & Shorts 9:16 dengan teks channel atau logo gambar Anda.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCreateNewPreset}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-white/10 text-neutral-200 hover:text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Buat Preset Baru</span>
            </button>
          </div>
        </div>

        {/* Always-visible Instant YouTube Channel Logo & Handle Sync (No OAuth required) */}
        <form
          onSubmit={handleLookupPublicYouTube}
          className="bg-[#0B0E14] border border-white/10 rounded-lg p-3.5 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-white">
              <Youtube className="w-4 h-4 text-red-400" />
              <span>Ambil Logo &amp; Handle Channel YouTube (Tanpa OAuth)</span>
            </div>
            <button
              type="button"
              onClick={handleSyncFromYouTube}
              disabled={syncingYoutube}
              className="text-[11px] text-neutral-400 hover:text-white underline transition-colors cursor-pointer"
            >
              {syncingYoutube ? 'Menghubungkan OAuth...' : 'Atau sinkron via OAuth'}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={channelLookupInput}
              onChange={(e) => setChannelLookupInput(e.target.value)}
              placeholder="Masukkan @handle atau tautan channel (misal: @namachannel)"
              className="flex-1 min-w-[220px] px-3 py-2 text-xs bg-[#141821] border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#E5A93C]"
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
              <span>{lookingUpChannel ? 'Mengambil...' : 'Ambil Logo Channel'}</span>
            </button>
          </div>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1.5">
              Nama Preset
            </label>
            <input
              type="text"
              value={activeWatermark.name}
              onChange={(e) =>
                onChangeActiveWatermark({ ...activeWatermark, name: e.target.value })
              }
              maxLength={80}
              className="w-full px-3 py-2 text-sm bg-[#0B0E14] border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#E5A93C]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1.5">
              Jenis Watermark
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#0B0E14] border border-white/10 rounded-lg">
              <button
                type="button"
                onClick={() => onChangeActiveWatermark({ ...activeWatermark, mode: 'text' })}
                className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  activeWatermark.mode === 'text'
                    ? 'bg-[#E5A93C] text-[#0B0E14]'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                <TypeIcon className="w-3.5 h-3.5" />
                <span>Nama Channel</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeActiveWatermark({ ...activeWatermark, mode: 'image' })}
                className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  activeWatermark.mode === 'image'
                    ? 'bg-[#E5A93C] text-[#0B0E14]'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Logo Gambar</span>
              </button>
            </div>
          </div>
        </div>

        {activeWatermark.mode === 'text' ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                Teks Nama / Handle Channel YouTube
              </label>
              <input
                type="text"
                value={activeWatermark.channelText}
                onChange={(e) =>
                  onChangeActiveWatermark({ ...activeWatermark, channelText: e.target.value })
                }
                placeholder="@NamaChannelAnda"
                maxLength={60}
                className="w-full px-3 py-2 text-sm bg-[#0B0E14] border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#E5A93C]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                Gaya Huruf
              </label>
              <select
                value={activeWatermark.fontStyle}
                onChange={(e) =>
                  onChangeActiveWatermark({
                    ...activeWatermark,
                    fontStyle: e.target.value as WatermarkFontStyle,
                  })
                }
                className="w-full px-3 py-2 text-sm bg-[#0B0E14] border border-white/10 rounded-lg text-white focus:outline-none focus:border-[#E5A93C]"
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
          <div className="bg-[#0B0E14] border border-white/10 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {activeWatermark.imageDataUrl ? (
                <img
                  src={activeWatermark.imageDataUrl}
                  alt="Logo watermark channel"
                  className="h-12 w-auto max-w-[120px] object-contain rounded border border-white/10 bg-black/40 p-1"
                />
              ) : (
                <div className="h-12 w-24 rounded border border-dashed border-white/20 flex items-center justify-center text-xs text-neutral-500">
                  Belum ada logo
                </div>
              )}
              <div>
                <p className="text-xs font-medium text-white">Unggah Logo Channel (PNG/SVG/JPG)</p>
                <p className="text-xs text-neutral-400">
                  Disarankan PNG transparan atau ambil langsung lewat @handle YouTube di atas.
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2 px-3 py-2 text-xs font-medium bg-white/10 hover:bg-white/15 text-white rounded-lg cursor-pointer transition-colors whitespace-nowrap shrink-0">
              <Upload className="w-3.5 h-3.5" />
              <span>Pilih Gambar</span>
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
            <label className="block text-xs font-medium text-neutral-300 mb-2">
              Posisi Watermark pada Frame
            </label>
            <div className="flex flex-wrap gap-2">
              {POSITIONS.map((pos) => (
                <button
                  key={pos.value}
                  type="button"
                  onClick={() =>
                    onChangeActiveWatermark({ ...activeWatermark, position: pos.value })
                  }
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    activeWatermark.position === pos.value
                      ? 'border-[#E5A93C] bg-[#E5A93C]/15 text-[#E5A93C]'
                      : 'border-white/10 bg-[#0B0E14] text-neutral-300 hover:text-white'
                  }`}
                >
                  {pos.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <div className="flex justify-between text-xs text-neutral-300 mb-1.5">
                <span>Transparansi</span>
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
              <div className="flex justify-between text-xs text-neutral-300 mb-1.5">
                <span>Skala Ukuran</span>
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
              <label className="block text-xs text-neutral-300 mb-1.5">Aksen Garis</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={activeWatermark.accentColor}
                  onChange={(e) =>
                    onChangeActiveWatermark({ ...activeWatermark, accentColor: e.target.value })
                  }
                  className="w-9 h-8 rounded bg-transparent border border-white/10 cursor-pointer"
                />
                <span className="text-xs font-mono text-neutral-400">
                  {activeWatermark.accentColor}
                </span>
              </div>
            </div>
          </div>
        </div>

        {statusMsg && <p className="text-xs text-[#E5A93C]">{statusMsg}</p>}

        <div className="flex items-center justify-end pt-2 border-t border-white/8">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] rounded-lg hover:bg-[#F0B84E] disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Preset Watermark'}</span>
          </button>
        </div>
      </div>

      {/* Right: Saved Channel Presets List */}
      <div className="lg:col-span-5 bg-[#141821] border border-white/8 rounded-xl p-6 space-y-4">
        <h3 className="text-base font-semibold text-white">Preset Tersimpan</h3>
        {savedPresets.length === 0 ? (
          <p className="text-xs text-neutral-400 leading-relaxed">
            Belum ada preset cloud tersimpan. Atur watermark di sebelah kiri lalu klik Simpan Preset Watermark.
          </p>
        ) : (
          <div className="divide-y divide-white/8">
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
                      {selected && <Check className="w-3.5 h-3.5 text-[#E5A93C] shrink-0" />}
                      <span className="text-sm font-medium text-white truncate">{p.name}</span>
                    </div>
                    <p className="text-xs text-neutral-400 mt-0.5 truncate">
                      {p.mode === 'image' ? 'Logo Gambar' : p.channelText} · {p.position} ·{' '}
                      {Math.round(p.opacity * 100)}%
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeletePreset(p.id)}
                    aria-label={`Hapus preset ${p.name}`}
                    className="p-2 text-neutral-400 hover:text-red-400 rounded-lg transition-colors"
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
