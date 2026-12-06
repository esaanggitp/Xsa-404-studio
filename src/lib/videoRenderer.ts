import { PRESET_MAP } from '../constants/presets';
import { AspectRatio, MusicMood, StoryScene, WatermarkPreset } from '../types/studio';
import { startAmbientDrone } from './ambientAudio';

export function getCanvasDimensions(aspectRatio: AspectRatio): { width: number; height: number } {
  return aspectRatio === '9:16'
    ? { width: 1080, height: 1920 }
    : { width: 1920, height: 1080 };
}

export function getSceneThumbnailSrc(scene: StoryScene): string {
  if ((scene.visualSourceType === 'upload' || scene.visualSourceType === 'drive') && scene.localImageDataUrl) {
    return scene.localImageDataUrl;
  }
  if (scene.visualSourceType === 'svg' && scene.svgMarkup && scene.svgMarkup.includes('<svg')) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(scene.svgMarkup)}`;
  }
  return PRESET_MAP[scene.presetAssetKey] || PRESET_MAP.nusantara;
}

export async function loadSceneVisualImage(scene: StoryScene): Promise<HTMLImageElement | null> {
  if ((scene.visualSourceType === 'upload' || scene.visualSourceType === 'drive') && scene.localImageDataUrl) {
    return loadImageElement(scene.localImageDataUrl);
  }
  if (scene.visualSourceType === 'svg' && scene.svgMarkup && scene.svgMarkup.includes('<svg')) {
    const blob = new Blob([scene.svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    try {
      const img = await loadImageElement(url);
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const presetUrl = PRESET_MAP[scene.presetAssetKey] || PRESET_MAP.nusantara;
  return loadImageElement(presetUrl);
}

export function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth) {
      currentLine = testLine;
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

export interface FrameRenderOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  aspectRatio: AspectRatio;
  scene: StoryScene;
  image: HTMLImageElement | null;
  prevScene?: StoryScene | null;
  prevImage?: HTMLImageElement | null;
  progress: number; // 0..1 within scene
  watermark: WatermarkPreset;
  watermarkImage: HTMLImageElement | null;
  showSubtitles: boolean;
  showSafeZoneGuide: boolean;
}

function drawTransformedSceneImage(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: StoryScene,
  image: HTMLImageElement | null,
  progress: number,
): void {
  if (image && image.naturalWidth > 0 && image.naturalHeight > 0) {
    const imgRatio = image.naturalWidth / image.naturalHeight;
    const canvasRatio = width / height;

    let baseDrawW: number;
    let baseDrawH: number;
    if (imgRatio > canvasRatio) {
      baseDrawH = height;
      baseDrawW = height * imgRatio;
    } else {
      baseDrawW = width;
      baseDrawH = width / imgRatio;
    }

    let scale = 1.06;
    let offsetX = 0;
    let offsetY = 0;
    const p = Math.min(Math.max(progress, 0), 1);

    switch (scene.cameraMotion) {
      case 'zoom-in':
        scale = 1.02 + p * 0.14;
        break;
      case 'zoom-out':
        scale = 1.16 - p * 0.13;
        break;
      case 'pan-left':
        scale = 1.14;
        offsetX = (0.5 - p) * (width * 0.09);
        break;
      case 'pan-right':
        scale = 1.14;
        offsetX = (p - 0.5) * (width * 0.09);
        break;
      case 'drift-diagonal':
        scale = 1.1 + p * 0.06;
        offsetX = (p - 0.5) * (width * 0.06);
        offsetY = (0.5 - p) * (height * 0.05);
        break;
      case 'tilt-up':
        scale = 1.14;
        offsetY = (0.5 - p) * (height * 0.08);
        break;
      case 'pulse-beat':
        scale = 1.06 + Math.sin(p * Math.PI * 2) * 0.045;
        offsetX = Math.sin(p * Math.PI * 2) * (width * 0.012);
        break;
      default:
        scale = 1.03;
        break;
    }

    const drawW = baseDrawW * scale;
    const drawH = baseDrawH * scale;
    const drawX = (width - drawW) / 2 + offsetX;
    const drawY = (height - drawH) / 2 + offsetY;

    ctx.drawImage(image, drawX, drawY, drawW, drawH);
  } else {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#121824');
    grad.addColorStop(1, '#080B10');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }
}

export function renderSceneFrame({
  ctx,
  width,
  height,
  aspectRatio,
  scene,
  image,
  prevScene,
  prevImage,
  progress,
  watermark,
  watermarkImage,
  showSubtitles,
  showSafeZoneGuide,
}: FrameRenderOptions): void {
  ctx.save();
  ctx.fillStyle = '#07090E';
  ctx.fillRect(0, 0, width, height);

  const transitionWindow = 0.14;
  const isCrossfading = Boolean(prevScene && prevImage && progress < transitionWindow);

  // 1. Draw Background Visual with Smooth Scene Crossfade & Ken Burns Motion
  if (isCrossfading && prevScene) {
    drawTransformedSceneImage(ctx, width, height, prevScene, prevImage ?? null, 1);
    ctx.save();
    ctx.globalAlpha = Math.min(Math.max(progress / transitionWindow, 0), 1);
    drawTransformedSceneImage(ctx, width, height, scene, image, progress);
    ctx.restore();
  } else {
    drawTransformedSceneImage(ctx, width, height, scene, image, progress);
  }

  // 1b. Procedural Atmospheric Animation Layer matched to scene mood
  drawAtmosphereOverlay(ctx, width, height, scene, progress);

  // 1c. Smooth cinema fade-in at scene 0 start only (subsequent scenes crossfade smoothly)
  if (!isCrossfading && progress < 0.08) {
    const fadeAlpha = 1 - progress / 0.08;
    ctx.fillStyle = `rgba(7, 9, 14, ${Math.min(Math.max(fadeAlpha * 0.65, 0), 0.65)})`;
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Cinema Vignette & Bottom Contrast Scrim
  const scrimGrad = ctx.createLinearGradient(0, height * 0.48, 0, height);
  scrimGrad.addColorStop(0, 'rgba(7, 9, 14, 0)');
  scrimGrad.addColorStop(0.55, 'rgba(7, 9, 14, 0.52)');
  scrimGrad.addColorStop(1, 'rgba(7, 9, 14, 0.88)');
  ctx.fillStyle = scrimGrad;
  ctx.fillRect(0, height * 0.48, width, height * 0.52);

  // Subtle top vignette for watermark legibility
  const topGrad = ctx.createLinearGradient(0, 0, 0, height * 0.18);
  topGrad.addColorStop(0, 'rgba(7, 9, 14, 0.55)');
  topGrad.addColorStop(1, 'rgba(7, 9, 14, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, width, height * 0.18);

  // 3. Burned-in Synced Subtitles (Chunked into readable 2-line captions across scene progress)
  if (showSubtitles && scene.narrationText.trim()) {
    const sentences = scene.narrationText
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const chunks = sentences.length > 0 ? sentences : [scene.narrationText.trim()];
    const chunkIdx = Math.min(Math.floor(progress * chunks.length), chunks.length - 1);
    const activeCaption = chunks[chunkIdx];

    const isShorts = aspectRatio === '9:16';
    const fontSize = isShorts ? 44 : 40;
    ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const maxTextWidth = isShorts ? width * 0.8 : width * 0.72;
    const lines = wrapTextLines(ctx, activeCaption, maxTextWidth).slice(0, 3);
    const lineHeight = fontSize * 1.35;
    const bottomSafeMargin = isShorts ? 380 : 110;
    const blockStartY = height - bottomSafeMargin - (lines.length - 1) * lineHeight;

    lines.forEach((line, idx) => {
      const y = blockStartY + idx * lineHeight;
      const metrics = ctx.measureText(line);
      const padX = 22;
      const padY = 10;
      const boxW = metrics.width + padX * 2;
      const boxH = fontSize + padY * 1.4;

      ctx.fillStyle = 'rgba(11, 14, 20, 0.72)';
      ctx.beginPath();
      ctx.roundRect(width / 2 - boxW / 2, y - boxH / 2, boxW, boxH, 8);
      ctx.fill();

      ctx.fillStyle = '#F9FAFB';
      ctx.fillText(line, width / 2, y);
    });
  }

  // 3b. Animated Editorial Chapter Badge during scene intro
  drawChapterTitleCard(ctx, width, height, aspectRatio, scene, progress, watermark);

  // 4. Custom Channel Watermark (Text or Uploaded Logo Image)
  drawWatermark(ctx, width, height, aspectRatio, watermark, watermarkImage);

  // 5. Optional Shorts / YouTube Safe-Zone Overlay (Preview only)
  if (showSafeZoneGuide) {
    ctx.save();
    ctx.strokeStyle = 'rgba(229, 169, 60, 0.6)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 10]);
    if (aspectRatio === '9:16') {
      ctx.strokeRect(54, 160, width - 190, height - 520);
      ctx.fillStyle = 'rgba(229, 169, 60, 0.14)';
      ctx.fillRect(width - 130, height - 740, 110, 420);
    } else {
      ctx.strokeRect(80, 56, width - 160, height - 130);
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawChapterTitleCard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  aspectRatio: AspectRatio,
  scene: StoryScene,
  progress: number,
  watermark: WatermarkPreset,
): void {
  const title = scene.chapterTitle?.trim();
  if (!title || progress < 0.05 || progress > 0.42) return;

  let alpha = 1;
  let slideX = 0;
  if (progress < 0.12) {
    const t = (progress - 0.05) / 0.07;
    alpha = t;
    slideX = (1 - t) * -28;
  } else if (progress > 0.34) {
    const t = (0.42 - progress) / 0.08;
    alpha = t;
  }

  const isShorts = aspectRatio === '9:16';
  const fontSize = isShorts ? 26 : 24;
  const label = `${String(scene.orderIndex + 1).padStart(2, '0')} · ${title}`;
  ctx.save();
  ctx.globalAlpha = Math.min(Math.max(alpha, 0), 1);
  ctx.font = `600 ${fontSize}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  const textWidth = ctx.measureText(label).width;
  const maxCardW = isShorts ? width * 0.78 : width * 0.55;
  const cardW = Math.min(textWidth + 40, maxCardW);
  const cardH = fontSize + 24;
  const marginX = (isShorts ? 48 : 56) + slideX;
  const baseY = watermark.position === 'top-left' ? (isShorts ? 255 : 138) : isShorts ? 148 : 52;

  ctx.fillStyle = 'rgba(11, 14, 20, 0.68)';
  ctx.beginPath();
  ctx.roundRect(marginX, baseY, cardW, cardH, 8);
  ctx.fill();

  ctx.fillStyle = '#E5A93C';
  ctx.fillRect(marginX, baseY + 6, 4, cardH - 12);

  ctx.fillStyle = '#F9FAFB';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, marginX + 18, baseY + cardH / 2, cardW - 28);
  ctx.restore();
}

function seededValue(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function drawAtmosphereOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: StoryScene,
  progress: number,
): void {
  const effect = scene.atmosphereEffect || 'sunbeams';
  if (effect === 'none') return;

  const p = Math.min(Math.max(progress, 0), 1);
  const seedBase = (scene.orderIndex + 1) * 37;
  ctx.save();

  if (effect === 'sunbeams') {
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 4; i++) {
      const originX = width * (0.15 + i * 0.22) + Math.sin(p * Math.PI * 2 + i) * (width * 0.03);
      const beamW = width * (0.12 + seededValue(seedBase + i) * 0.08);
      const grad = ctx.createLinearGradient(originX, 0, originX + width * 0.18, height * 0.85);
      grad.addColorStop(0, 'rgba(245, 200, 110, 0.14)');
      grad.addColorStop(0.55, 'rgba(229, 169, 60, 0.06)');
      grad.addColorStop(1, 'rgba(229, 169, 60, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(originX - beamW * 0.35, 0);
      ctx.lineTo(originX + beamW * 0.35, 0);
      ctx.lineTo(originX + width * 0.22 + beamW, height * 0.9);
      ctx.lineTo(originX + width * 0.22 - beamW * 0.4, height * 0.9);
      ctx.closePath();
      ctx.fill();
    }

    for (let i = 0; i < 24; i++) {
      const rx = seededValue(seedBase + i * 3 + 1);
      const ry = seededValue(seedBase + i * 3 + 2);
      const rSize = 2 + seededValue(seedBase + i * 3 + 3) * 4;
      const x = ((rx + p * 0.08 * (i % 2 === 0 ? 1 : -1)) % 1) * width;
      const y = ((ry - p * 0.12 + 1) % 1) * height;
      const alpha = 0.18 + 0.24 * Math.sin(p * Math.PI * 2 + i);
      ctx.fillStyle = `rgba(255, 224, 150, ${Math.max(0.05, alpha)})`;
      ctx.beginPath();
      ctx.arc(x < 0 ? x + width : x, y, rSize, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (effect === 'embers') {
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 32; i++) {
      const rx = seededValue(seedBase + i * 5 + 1);
      const ry = seededValue(seedBase + i * 5 + 2);
      const speed = 0.35 + seededValue(seedBase + i * 5 + 3) * 0.45;
      const sway = Math.sin(p * Math.PI * 4 + i * 1.3) * (width * 0.025);
      const x = rx * width + sway;
      const y = ((ry - p * speed + 2) % 1) * height;
      const radius = 2.5 + seededValue(seedBase + i * 5 + 4) * 5;
      const emberAlpha = 0.35 + 0.45 * Math.abs(Math.sin(p * Math.PI * 3 + i));
      const grad = ctx.createRadialGradient(x, y, 0, x, y, radius * 2.2);
      grad.addColorStop(0, `rgba(255, 215, 130, ${emberAlpha})`);
      grad.addColorStop(0.5, `rgba(249, 115, 22, ${emberAlpha * 0.7})`);
      grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (effect === 'mist') {
    for (let i = 0; i < 5; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const baseX = seededValue(seedBase + i * 7 + 1) * width;
      const cx = baseX + dir * (p - 0.5) * width * 0.25;
      const cy = height * (0.48 + i * 0.11);
      const rx = width * (0.45 + seededValue(seedBase + i * 7 + 2) * 0.25);
      const ry = height * (0.14 + seededValue(seedBase + i * 7 + 3) * 0.08);
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
      grad.addColorStop(0, 'rgba(203, 213, 225, 0.16)');
      grad.addColorStop(0.6, 'rgba(148, 163, 184, 0.07)');
      grad.addColorStop(1, 'rgba(148, 163, 184, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (effect === 'stars') {
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 42; i++) {
      const x = seededValue(seedBase + i * 4 + 1) * width;
      const y = seededValue(seedBase + i * 4 + 2) * height * 0.68;
      const size = 1.5 + seededValue(seedBase + i * 4 + 3) * 3;
      const twinkle = 0.2 + 0.7 * Math.abs(Math.sin(p * Math.PI * 4 + i * 0.9));
      ctx.fillStyle = `rgba(226, 232, 240, ${twinkle})`;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();

      if (i % 6 === 0) {
        ctx.strokeStyle = `rgba(255, 240, 200, ${twinkle * 0.65})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x - size * 3, y);
        ctx.lineTo(x + size * 3, y);
        ctx.moveTo(x, y - size * 3);
        ctx.lineTo(x, y + size * 3);
        ctx.stroke();
      }
    }
  } else if (effect === 'rain') {
    ctx.globalCompositeOperation = 'screen';
    ctx.lineWidth = 2;
    for (let i = 0; i < 60; i++) {
      const rx = seededValue(seedBase + i * 3 + 1);
      const ry = seededValue(seedBase + i * 3 + 2);
      const speed = 1.4 + seededValue(seedBase + i * 3 + 3) * 0.8;
      const x = ((rx - p * 0.25 + 2) % 1) * width;
      const y = ((ry + p * speed) % 1) * height;
      const len = 34 + seededValue(seedBase + i * 3 + 4) * 32;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.24)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * 0.22, y + len);
      ctx.stroke();
    }
    if (p > 0.42 && p < 0.47) {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.16)';
      ctx.fillRect(0, 0, width, height);
    }
  } else if (effect === 'snow') {
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 38; i++) {
      const rx = seededValue(seedBase + i * 4 + 1);
      const ry = seededValue(seedBase + i * 4 + 2);
      const speed = 0.28 + seededValue(seedBase + i * 4 + 3) * 0.35;
      const sway = Math.sin(p * Math.PI * 3 + i) * (width * 0.03);
      const x = ((rx * width + sway + width) % width);
      const y = ((ry + p * speed) % 1) * height;
      const r = 2.5 + seededValue(seedBase + i * 4 + 4) * 4;
      ctx.fillStyle = 'rgba(241, 245, 249, 0.42)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (effect === 'light-leak') {
    ctx.globalCompositeOperation = 'screen';
    const flareX = width * (0.2 + p * 0.65);
    const flareY = height * 0.18;
    const grad = ctx.createRadialGradient(flareX, flareY, 0, flareX, flareY, width * 0.42);
    grad.addColorStop(0, 'rgba(251, 146, 60, 0.22)');
    grad.addColorStop(0.45, 'rgba(245, 158, 11, 0.1)');
    grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
}

function drawWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  aspectRatio: AspectRatio,
  watermark: WatermarkPreset,
  watermarkImage: HTMLImageElement | null,
): void {
  const isShorts = aspectRatio === '9:16';
  const marginX = isShorts ? 48 : 56;
  const marginY = isShorts ? 140 : 48;
  const bottomSafeY = isShorts ? 320 : 52;

  ctx.save();
  ctx.globalAlpha = Math.min(Math.max(watermark.opacity, 0.05), 1);

  if (watermark.mode === 'image' && watermarkImage && watermarkImage.naturalWidth > 0) {
    const baseHeight = (isShorts ? 78 : 68) * watermark.scale;
    const ratio = watermarkImage.naturalWidth / watermarkImage.naturalHeight;
    const drawH = baseHeight;
    const drawW = baseHeight * ratio;

    let x = marginX;
    let y = marginY;

    if (watermark.position === 'top-right') {
      x = width - marginX - drawW;
      y = marginY;
    } else if (watermark.position === 'bottom-left') {
      x = marginX;
      y = height - bottomSafeY - drawH;
    } else if (watermark.position === 'bottom-right') {
      x = width - marginX - drawW;
      y = height - bottomSafeY - drawH;
    } else if (watermark.position === 'center') {
      x = (width - drawW) / 2;
      y = (height - drawH) / 2;
    }

    ctx.drawImage(watermarkImage, x, y, drawW, drawH);
    ctx.restore();
    return;
  }

  const label = watermark.channelText.trim() || '@KisahStudio';
  const fontSize = Math.round((isShorts ? 28 : 26) * watermark.scale);
  const fontFamily =
    watermark.fontStyle === 'mono'
      ? '"JetBrains Mono", monospace'
      : watermark.fontStyle === 'cinema'
        ? '"Outfit", sans-serif'
        : '"Plus Jakarta Sans", sans-serif';

  ctx.font = `600 ${fontSize}px ${fontFamily}`;
  const textWidth = ctx.measureText(label).width;
  const padX = 18;
  const padY = 10;
  const boxW = textWidth + padX * 2 + 12;
  const boxH = fontSize + padY * 2;

  let x = marginX;
  let y = marginY;

  if (watermark.position === 'top-right') {
    x = width - marginX - boxW;
    y = marginY;
  } else if (watermark.position === 'bottom-left') {
    x = marginX;
    y = height - bottomSafeY - boxH;
  } else if (watermark.position === 'bottom-right') {
    x = width - marginX - boxW;
    y = height - bottomSafeY - boxH;
  } else if (watermark.position === 'center') {
    x = (width - boxW) / 2;
    y = (height - boxH) / 2;
  }

  ctx.fillStyle = 'rgba(11, 14, 20, 0.56)';
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, boxH, 8);
  ctx.fill();

  ctx.fillStyle = watermark.accentColor || '#E5A93C';
  ctx.fillRect(x, y + 6, 4, boxH - 12);

  ctx.fillStyle = '#F9FAFB';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + padX + 6, y + boxH / 2);

  ctx.restore();
}

export async function exportStoryVideo(params: {
  scenes: StoryScene[];
  aspectRatio: AspectRatio;
  watermark: WatermarkPreset;
  musicMood: MusicMood;
  customMusicDataUrl?: string | null;
  showSubtitles: boolean;
  onProgress: (percent: number, label: string) => void;
}): Promise<{ blob: Blob; mimeType: string; extension: string; durationSec: number }> {
  const {
    scenes,
    aspectRatio,
    watermark,
    musicMood,
    customMusicDataUrl,
    showSubtitles,
    onProgress,
  } = params;

  const { width, height } = getCanvasDimensions(aspectRatio);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context tidak tersedia di browser.');

  onProgress(5, 'Memuat aset visual & audio...');
  const watermarkImage =
    watermark.mode === 'image' && watermark.imageDataUrl
      ? await loadImageElement(watermark.imageDataUrl)
      : null;

  const loadedImages = await Promise.all(scenes.map((s) => loadSceneVisualImage(s)));

  const audioCtx = new AudioContext();
  await audioCtx.resume();
  const audioDestination = audioCtx.createMediaStreamDestination();

  // Decode scene narration WAVs to get exact audio durations
  const decodedBuffers: (AudioBuffer | null)[] = [];
  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    if (s.localAudioDataUrl) {
      try {
        const res = await fetch(s.localAudioDataUrl);
        const arr = await res.arrayBuffer();
        const buf = await audioCtx.decodeAudioData(arr);
        decodedBuffers.push(buf);
      } catch {
        decodedBuffers.push(null);
      }
    } else {
      decodedBuffers.push(null);
    }
  }

  const sceneDurations = scenes.map((s, i) => {
    const buf = decodedBuffers[i];
    return buf ? Math.max(buf.duration + 0.45, 2.5) : Math.max(s.durationSec || 6, 2.5);
  });
  const totalDuration = sceneDurations.reduce((a, b) => a + b, 0);

  // Schedule scene narration audio on timeline
  const startTime = audioCtx.currentTime + 0.15;
  let offset = 0;
  decodedBuffers.forEach((buf, idx) => {
    if (buf) {
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.96, startTime + offset);
      src.connect(gain);
      gain.connect(audioDestination);
      src.start(startTime + offset);
    }
    offset += sceneDurations[idx];
  });

  // Start background music (either custom uploaded track or procedural royalty-free ambient)
  let customMusicSource: AudioBufferSourceNode | null = null;
  let ambientHandle = { stop: () => {} };

  if (customMusicDataUrl) {
    try {
      const res = await fetch(customMusicDataUrl);
      const buf = await audioCtx.decodeAudioData(await res.arrayBuffer());
      customMusicSource = audioCtx.createBufferSource();
      customMusicSource.buffer = buf;
      customMusicSource.loop = true;
      const musicGain = audioCtx.createGain();
      musicGain.gain.setValueAtTime(0.14, startTime);
      customMusicSource.connect(musicGain);
      musicGain.connect(audioDestination);
      customMusicSource.start(startTime);
    } catch {
      ambientHandle = startAmbientDrone(audioCtx, audioDestination, musicMood, 0.12);
    }
  } else {
    ambientHandle = startAmbientDrone(audioCtx, audioDestination, musicMood, 0.12);
  }

  // Combine video & audio streams
  const videoStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...audioDestination.stream.getAudioTracks(),
  ]);

  const preferredMimes = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  const selectedMime = preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) || '';
  const recorder = selectedMime
    ? new MediaRecorder(combinedStream, { mimeType: selectedMime, videoBitsPerSecond: 6_000_000 })
    : new MediaRecorder(combinedStream);

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const recordingFinished = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      const mime = recorder.mimeType || selectedMime || 'video/webm';
      resolve(new Blob(chunks, { type: mime }));
    };
    recorder.onerror = () => reject(new Error('Gagal merekam stream video.'));
  });

  recorder.start(250);
  onProgress(10, 'Merender frame video & sinkronisasi audio...');

  const renderStartMs = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsedSec = (performance.now() - renderStartMs) / 1000;
      if (elapsedSec >= totalDuration) {
        onProgress(98, 'Menyelesaikan encoding file video...');
        resolve();
        return;
      }

      // Find active scene
      let accum = 0;
      let activeIdx = 0;
      for (let i = 0; i < sceneDurations.length; i++) {
        if (elapsedSec <= accum + sceneDurations[i] || i === sceneDurations.length - 1) {
          activeIdx = i;
          break;
        }
        accum += sceneDurations[i];
      }

      const sceneProgress = Math.min(
        Math.max((elapsedSec - accum) / sceneDurations[activeIdx], 0),
        1,
      );

      renderSceneFrame({
        ctx,
        width,
        height,
        aspectRatio,
        scene: scenes[activeIdx],
        image: loadedImages[activeIdx],
        prevScene: activeIdx > 0 ? scenes[activeIdx - 1] : null,
        prevImage: activeIdx > 0 ? loadedImages[activeIdx - 1] : null,
        progress: sceneProgress,
        watermark,
        watermarkImage,
        showSubtitles,
        showSafeZoneGuide: false,
      });

      const pct = Math.min(10 + Math.round((elapsedSec / totalDuration) * 86), 96);
      onProgress(pct, `Merender adegan ${activeIdx + 1}/${scenes.length}...`);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  recorder.stop();
  ambientHandle.stop();
  if (customMusicSource) {
    try {
      customMusicSource.stop();
    } catch {
      // ignore
    }
  }
  const blob = await recordingFinished;
  await audioCtx.close();

  const finalMime = blob.type || 'video/webm';
  const extension = finalMime.includes('mp4') ? 'mp4' : 'webm';
  onProgress(100, 'Video siap diunduh dan diunggah.');

  return { blob, mimeType: finalMime, extension, durationSec: totalDuration };
}

function formatSrtTime(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);
  const ms = Math.round((totalSeconds - Math.floor(totalSeconds)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function generateSrtSubtitles(scenes: StoryScene[]): string {
  let cursor = 0;
  return scenes
    .map((s, idx) => {
      const start = formatSrtTime(cursor);
      cursor += Math.max(s.durationSec || 6, 2);
      const end = formatSrtTime(cursor);
      return `${idx + 1}\n${start} --> ${end}\n${s.narrationText.trim()}\n`;
    })
    .join('\n');
}

export function generateChaptersText(scenes: StoryScene[]): string {
  let cursor = 0;
  return scenes
    .map((s) => {
      const mins = Math.floor(cursor / 60);
      const secs = Math.floor(cursor % 60);
      const stamp = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      cursor += Math.max(s.durationSec || 6, 2);
      return `${stamp} ${s.chapterTitle}`;
    })
    .join('\n');
}

export async function captureThumbnailPng(
  scene: StoryScene,
  watermark: WatermarkPreset,
  aspectRatio: AspectRatio,
  episodeTitle: string,
): Promise<Blob> {
  const { width, height } = getCanvasDimensions(aspectRatio);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia.');

  const image = await loadSceneVisualImage(scene);
  const watermarkImage =
    watermark.mode === 'image' && watermark.imageDataUrl
      ? await loadImageElement(watermark.imageDataUrl)
      : null;

  renderSceneFrame({
    ctx,
    width,
    height,
    aspectRatio,
    scene,
    image,
    progress: 0.35,
    watermark,
    watermarkImage,
    showSubtitles: false,
    showSafeZoneGuide: false,
  });

  // Editorial thumbnail headline overlay
  const fontSize = aspectRatio === '9:16' ? 76 : 82;
  ctx.font = `700 ${fontSize}px "Outfit", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  const lines = wrapTextLines(ctx, episodeTitle, width * 0.78).slice(0, 3);
  const lineH = fontSize * 1.12;
  const baseY = height - (aspectRatio === '9:16' ? 280 : 120) - (lines.length - 1) * lineH;

  ctx.fillStyle = '#E5A93C';
  ctx.fillRect(aspectRatio === '9:16' ? 68 : 84, baseY - fontSize - 24, 96, 6);

  lines.forEach((line, idx) => {
    const y = baseY + idx * lineH;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillText(line, (aspectRatio === '9:16' ? 68 : 84) + 3, y + 3);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(line, aspectRatio === '9:16' ? 68 : 84, y);
  });

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Gagal membuat gambar thumbnail.'));
    }, 'image/png');
  });
}
