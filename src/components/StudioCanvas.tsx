import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Subtitles,
} from 'lucide-react';
import { AspectRatio, MusicMood, StoryScene, WatermarkPreset } from '../types/studio';
import {
  getCanvasDimensions,
  loadImageElement,
  loadSceneVisualImage,
  renderSceneFrame,
} from '../lib/videoRenderer';
import { startAmbientDrone } from '../lib/ambientAudio';
import { useAppPreferences } from '../contexts/AppPreferencesContext';

interface StudioCanvasProps {
  scenes: StoryScene[];
  activeSceneIndex: number;
  onSelectScene: (index: number) => void;
  aspectRatio: AspectRatio;
  onChangeAspectRatio: (ratio: AspectRatio) => void;
  watermark: WatermarkPreset;
  musicMood: MusicMood;
  customMusicDataUrl: string | null;
  showSubtitles: boolean;
  onToggleSubtitles: () => void;
  onExportVideo: () => void;
  exportProgress: { active: boolean; percent: number; label: string };
}

function formatTimecode(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const StudioCanvas: React.FC<StudioCanvasProps> = ({
  scenes,
  activeSceneIndex,
  onSelectScene,
  aspectRatio,
  onChangeAspectRatio,
  watermark,
  musicMood,
  customMusicDataUrl,
  showSubtitles,
  onToggleSubtitles,
  onExportVideo,
  exportProgress,
}) => {
  const { t } = useAppPreferences();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [sceneProgress, setSceneProgress] = useState(0.2);

  const loadedSceneImgsRef = useRef<Map<string, HTMLImageElement | null>>(new Map());
  const watermarkImgRef = useRef<HTMLImageElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeVoiceSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const ambientRef = useRef<{ stop: () => void } | null>(null);
  const rafRef = useRef<number | null>(null);

  const currentScene = scenes[activeSceneIndex] || scenes[0];
  const dims = getCanvasDimensions(aspectRatio);

  // Preload active scene image & watermark image
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (watermark.mode === 'image' && watermark.imageDataUrl) {
        watermarkImgRef.current = await loadImageElement(watermark.imageDataUrl);
      } else {
        watermarkImgRef.current = null;
      }

      if (currentScene) {
        const img = await loadSceneVisualImage(currentScene);
        if (!cancelled) {
          loadedSceneImgsRef.current.set(
            `${currentScene.id}_${currentScene.visualSourceType}_${currentScene.presetAssetKey}_${currentScene.svgMarkup.length}_${currentScene.localImageDataUrl?.length || 0}`,
            img,
          );
          drawSingleFrame(sceneProgress, img);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    currentScene?.id,
    currentScene?.visualSourceType,
    currentScene?.presetAssetKey,
    currentScene?.svgMarkup,
    currentScene?.localImageDataUrl,
    currentScene?.narrationText,
    currentScene?.cameraMotion,
    currentScene?.atmosphereEffect,
    aspectRatio,
    watermark,
    showSubtitles,
    showSafeZone,
  ]);

  const drawSingleFrame = (progress: number, explicitImg?: HTMLImageElement | null) => {
    const canvas = canvasRef.current;
    if (!canvas || !currentScene) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cacheKey = `${currentScene.id}_${currentScene.visualSourceType}_${currentScene.presetAssetKey}_${currentScene.svgMarkup.length}_${currentScene.localImageDataUrl?.length || 0}`;
    const img = explicitImg !== undefined ? explicitImg : loadedSceneImgsRef.current.get(cacheKey) || null;

    renderSceneFrame({
      ctx,
      width: dims.width,
      height: dims.height,
      aspectRatio,
      scene: currentScene,
      image: img,
      progress,
      watermark,
      watermarkImage: watermarkImgRef.current,
      showSubtitles,
      showSafeZoneGuide: showSafeZone,
    });
  };

  useEffect(() => {
    if (!isPlaying) {
      drawSingleFrame(sceneProgress);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneProgress, aspectRatio, showSubtitles, showSafeZone, watermark]);

  const stopPlayback = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    try {
      activeVoiceSourceRef.current?.stop();
    } catch {
      // ignore
    }
    activeVoiceSourceRef.current = null;
    ambientRef.current?.stop();
    ambientRef.current = null;
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
    }
    audioCtxRef.current = null;
    setIsPlaying(false);
  };

  useEffect(() => {
    return () => stopPlayback();
  }, []);

  const handleTogglePlay = async () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }
    if (scenes.length === 0) return;

    setIsPlaying(true);
    const ctx = new AudioContext();
    await ctx.resume();
    audioCtxRef.current = ctx;

    // Start ambient score
    if (customMusicDataUrl) {
      try {
        const res = await fetch(customMusicDataUrl);
        const buf = await ctx.decodeAudioData(await res.arrayBuffer());
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const g = ctx.createGain();
        g.gain.value = 0.14;
        src.connect(g);
        g.connect(ctx.destination);
        src.start();
        ambientRef.current = {
          stop: () => {
            try {
              src.stop();
            } catch {
              // ignore
            }
          },
        };
      } catch {
        ambientRef.current = startAmbientDrone(ctx, ctx.destination, musicMood, 0.12);
      }
    } else {
      ambientRef.current = startAmbientDrone(ctx, ctx.destination, musicMood, 0.12);
    }

    let idx = activeSceneIndex;
    const playSceneAt = async (sceneIdx: number) => {
      if (sceneIdx >= scenes.length) {
        stopPlayback();
        onSelectScene(0);
        setSceneProgress(0);
        return;
      }

      onSelectScene(sceneIdx);
      const scene = scenes[sceneIdx];
      const prevScene = sceneIdx > 0 ? scenes[sceneIdx - 1] : null;
      const [img, prevImg] = await Promise.all([
        loadSceneVisualImage(scene),
        prevScene ? loadSceneVisualImage(prevScene) : Promise.resolve(null),
      ]);
      let duration = Math.max(scene.durationSec || 6, 2);

      if (scene.localAudioDataUrl && ctx.state !== 'closed') {
        try {
          const res = await fetch(scene.localAudioDataUrl);
          const buf = await ctx.decodeAudioData(await res.arrayBuffer());
          duration = Math.max(buf.duration + 0.3, 2);
          const voiceSrc = ctx.createBufferSource();
          voiceSrc.buffer = buf;
          voiceSrc.connect(ctx.destination);
          voiceSrc.start();
          activeVoiceSourceRef.current = voiceSrc;
        } catch {
          // fallback to estimated duration
        }
      }

      const startMs = performance.now();
      const step = () => {
        if (!audioCtxRef.current) return;
        const elapsed = (performance.now() - startMs) / 1000;
        const p = Math.min(elapsed / duration, 1);
        setSceneProgress(p);

        const canvas = canvasRef.current;
        const c2d = canvas?.getContext('2d');
        if (c2d) {
          renderSceneFrame({
            ctx: c2d,
            width: dims.width,
            height: dims.height,
            aspectRatio,
            scene,
            image: img,
            prevScene,
            prevImage: prevImg,
            progress: p,
            watermark,
            watermarkImage: watermarkImgRef.current,
            showSubtitles,
            showSafeZoneGuide: showSafeZone,
          });
        }

        if (p < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          idx += 1;
          playSceneAt(idx);
        }
      };

      rafRef.current = requestAnimationFrame(step);
    };

    playSceneAt(idx);
  };

  const totalDuration = scenes.reduce((sum, s) => sum + (s.durationSec || 6), 0);

  return (
    <section className="flex flex-col bg-white dark:bg-[#141821] border border-neutral-200 dark:border-white/8 rounded-xl overflow-hidden shadow-xs dark:shadow-none">
      {/* Studio Monitor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-neutral-200 dark:border-white/8">
        <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 font-mono tabular-nums">
          <span>{aspectRatio === '9:16' ? '1080×1920' : '1920×1080'}</span>
          <span aria-hidden="true">·</span>
          <span>
            {scenes.length} {t.canvas.scenesUnit}
          </span>
          <span aria-hidden="true">·</span>
          <span>{formatTimecode(totalDuration)}</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Aspect Ratio Segmented Control */}
          <div className="flex items-center p-0.5 bg-neutral-100 dark:bg-[#0B0E14] border border-neutral-200 dark:border-white/8 rounded-lg">
            <button
              type="button"
              onClick={() => {
                if (isPlaying) stopPlayback();
                onChangeAspectRatio('16:9');
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                aspectRatio === '16:9'
                  ? 'bg-[#E5A93C] text-[#0B0E14]'
                  : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white'
              }`}
            >
              {t.canvas.landscape}
            </button>
            <button
              type="button"
              onClick={() => {
                if (isPlaying) stopPlayback();
                onChangeAspectRatio('9:16');
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                aspectRatio === '9:16'
                  ? 'bg-[#E5A93C] text-[#0B0E14]'
                  : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white'
              }`}
            >
              {t.canvas.portrait}
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleSubtitles}
            title={t.canvas.subtitleTitle}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              showSubtitles
                ? 'border-amber-500/60 text-amber-700 bg-amber-50 dark:border-[#E5A93C]/50 dark:text-[#E5A93C] dark:bg-[#E5A93C]/10'
                : 'border-neutral-300 text-neutral-600 hover:text-neutral-900 dark:border-white/10 dark:text-neutral-400 dark:hover:text-white'
            }`}
          >
            <Subtitles className="w-3.5 h-3.5" />
            <span>{t.canvas.subtitle}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSafeZone((v) => !v)}
            title={t.canvas.safeZoneTitle}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              showSafeZone
                ? 'border-amber-500/60 text-amber-700 bg-amber-50 dark:border-[#E5A93C]/50 dark:text-[#E5A93C] dark:bg-[#E5A93C]/10'
                : 'border-neutral-300 text-neutral-600 hover:text-neutral-900 dark:border-white/10 dark:text-neutral-400 dark:hover:text-white'
            }`}
          >
            {showSafeZone ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{t.canvas.safeZone}</span>
          </button>
        </div>
      </div>

      {/* Live Canvas Stage */}
      <div className="relative flex items-center justify-center bg-[#E7E5DE] dark:bg-[#07090E] p-4 min-h-[340px] lg:min-h-[430px]">
        <canvas
          ref={canvasRef}
          width={dims.width}
          height={dims.height}
          className={`rounded-lg border border-neutral-300 dark:border-white/10 shadow-xl dark:shadow-2xl object-contain ${
            aspectRatio === '9:16' ? 'h-[400px] w-auto' : 'w-full max-w-[740px] aspect-video'
          }`}
        />

        {exportProgress.active && (
          <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center p-6 gap-3">
            <p className="text-sm font-medium text-white">{exportProgress.label}</p>
            <div className="w-64 h-2 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#E5A93C] transition-all duration-150"
                style={{ width: `${exportProgress.percent}%` }}
              />
            </div>
            <p className="text-xs font-mono tabular-nums text-neutral-300">
              {exportProgress.percent}%
            </p>
          </div>
        )}
      </div>

      {/* Transport & Timeline Controls */}
      <div className="px-4 py-3 border-t border-neutral-200 dark:border-white/8 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              disabled={scenes.length === 0 || exportProgress.active}
              className="flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#E5A93C] text-[#0B0E14] rounded-lg hover:bg-[#F0B84E] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? t.canvas.pausePreview : t.canvas.playVideo}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                stopPlayback();
                onSelectScene(0);
                setSceneProgress(0);
              }}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-700 hover:text-neutral-950 border-neutral-300 dark:text-neutral-300 dark:hover:text-white border dark:border-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.canvas.startOver}</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
              <Shield className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-500" />
              <span>{t.canvas.monetizationReady}</span>
            </div>

            <button
              type="button"
              onClick={onExportVideo}
              disabled={scenes.length === 0 || exportProgress.active}
              className="flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-[#0B0E14] dark:hover:bg-neutral-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.canvas.exportVideo}</span>
            </button>
          </div>
        </div>

        {/* Interactive Scene Scrubber Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {scenes.map((scene, idx) => {
            const active = idx === activeSceneIndex;
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => {
                  if (isPlaying) stopPlayback();
                  onSelectScene(idx);
                  setSceneProgress(0.25);
                }}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-left transition-colors shrink-0 ${
                  active
                    ? 'border-[#E5A93C] bg-[#E5A93C]/12 text-neutral-950 dark:bg-[#E5A93C]/10 dark:text-white'
                    : 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:text-neutral-950 dark:border-white/8 dark:bg-[#0B0E14] dark:text-neutral-400 dark:hover:text-neutral-200'
                }`}
              >
                <span className="text-[11px] font-mono tabular-nums text-amber-700 dark:text-[#E5A93C]">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="text-xs font-medium max-w-[140px] truncate">
                  {scene.chapterTitle}
                </span>
                <span className="text-[11px] font-mono tabular-nums text-neutral-500">
                  {Math.round(scene.durationSec)}s
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
