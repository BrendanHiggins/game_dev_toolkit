export interface SliceGridConfig {
  cols: number;
  rows: number;
  margin: number;
  padding: number;
  frameCount: number;
}

export interface FrameRect {
  x: number;
  y: number;
  w: number;
  h: number;
  index: number;
}

export function computeFrameRects(
  sheetW: number,
  sheetH: number,
  config: SliceGridConfig,
): FrameRect[] {
  const cols = Math.max(1, Math.round(config.cols));
  const rows = Math.max(1, Math.round(config.rows));
  const margin = Math.max(0, Math.round(config.margin));
  const padding = Math.max(0, Math.round(config.padding));
  const maxFrames = cols * rows;
  const count = Math.max(
    1,
    Math.min(maxFrames, config.frameCount > 0 ? Math.round(config.frameCount) : maxFrames),
  );

  const usableW = Math.max(1, sheetW - margin * 2 - padding * Math.max(0, cols - 1));
  const usableH = Math.max(1, sheetH - margin * 2 - padding * Math.max(0, rows - 1));
  const cellW = Math.max(1, Math.floor(usableW / cols));
  const cellH = Math.max(1, Math.floor(usableH / rows));

  const rects: FrameRect[] = [];
  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    rects.push({
      index: i,
      x: margin + col * (cellW + padding),
      y: margin + row * (cellH + padding),
      w: cellW,
      h: cellH,
    });
  }
  return rects;
}

export function extractFrameCanvas(
  sheetCanvas: HTMLCanvasElement,
  rect: { x: number; y: number; w: number; h: number },
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = Math.max(1, rect.w);
  out.height = Math.max(1, rect.h);
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sheetCanvas, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
  return out;
}

export function repackHorizontalStrip(
  sheetCanvas: HTMLCanvasElement,
  config: SliceGridConfig,
): HTMLCanvasElement {
  const rects = computeFrameRects(sheetCanvas.width, sheetCanvas.height, config);
  const cellW = rects[0]?.w ?? sheetCanvas.width;
  const cellH = rects[0]?.h ?? sheetCanvas.height;

  const strip = document.createElement('canvas');
  strip.width = Math.max(1, cellW * rects.length);
  strip.height = Math.max(1, cellH);
  const ctx = strip.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    ctx.drawImage(sheetCanvas, r.x, r.y, r.w, r.h, i * cellW, 0, cellW, cellH);
  }
  return strip;
}

/**
 * Generates an 8-frame 4x2 animated pixel orb sample sheet (256x128) for instant preview.
 */
export function createSampleSpriteSheet(): HTMLCanvasElement {
  const cell = 64;
  const cols = 4;
  const rows = 2;
  const c = document.createElement('canvas');
  c.width = cell * cols;
  c.height = cell * rows;
  const ctx = c.getContext('2d')!;

  for (let i = 0; i < 8; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const ox = col * cell;
    const oy = row * cell;
    const phase = (i / 8) * Math.PI * 2;
    const bounceY = oy + 34 - Math.round(Math.abs(Math.sin(phase)) * 18);
    const radius = 14 + Math.round(Math.cos(phase) * 2);

    ctx.fillStyle = '#0e70c0';
    ctx.beginPath();
    ctx.arc(ox + 32, bounceY, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#60a5fa';
    ctx.beginPath();
    ctx.arc(ox + 28, bounceY - 4, Math.max(4, radius * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}
