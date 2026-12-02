/**
 * Shared loader for the bundled CC0 texture pack in `textures/`.
 * Fetches random textures over Electron IPC and falls back cleanly when running outside Electron.
 */

export interface LoadedBundledTexture {
  name: string;
  category: string;
  relativePath: string;
  dataUrl: string;
  image: HTMLImageElement;
}

const MAX_RECENT_PATHS = 24;
const recentPaths: string[] = [];

export function resetRecentTextureHistory(): void {
  recentPaths.length = 0;
}

function recordRecentPaths(paths: string[]): void {
  for (const p of paths) {
    if (!p) continue;
    const existingIdx = recentPaths.indexOf(p);
    if (existingIdx !== -1) {
      recentPaths.splice(existingIdx, 1);
    }
    recentPaths.push(p);
  }
  while (recentPaths.length > MAX_RECENT_PATHS) {
    recentPaths.shift();
  }
}

export function loadImageFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = dataUrl;
  });
}

async function createFallbackTexture(index: number): Promise<LoadedBundledTexture> {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const palettes = [
    ['#475569', '#334155', '#64748b'],
    ['#78350f', '#92400e', '#b45309'],
    ['#14532d', '#166534', '#15803d'],
    ['#1e3a8a', '#1d4ed8', '#3b82f6'],
  ];
  const pal = palettes[index % palettes.length];

  if (ctx) {
    ctx.fillStyle = pal[0];
    ctx.fillRect(0, 0, size, size);
    const tile = 32;
    for (let y = 0; y < size; y += tile) {
      for (let x = 0; x < size; x += tile) {
        const isAlt = ((x / tile + y / tile) & 1) === 0;
        ctx.fillStyle = isAlt ? pal[1] : pal[2];
        ctx.fillRect(x, y, tile, tile);
      }
    }
  }

  const dataUrl = canvas.toDataURL('image/png');
  const image = await loadImageFromDataUrl(dataUrl);
  return {
    name: `fallback_tile_${index + 1}.png`,
    category: 'Fallback',
    relativePath: `__fallback__/${index}`,
    dataUrl,
    image,
  };
}

export async function loadRandomTextures(
  count = 1,
  extraExclude: string[] = [],
): Promise<LoadedBundledTexture[]> {
  const targetCount = Math.max(1, count);
  const exclude = Array.from(new Set([...recentPaths, ...extraExclude]));

  try {
    const getter = typeof window !== 'undefined' ? window.api?.getRandomTextures : undefined;
    if (getter) {
      const items = await getter(targetCount, exclude);
      if (Array.isArray(items) && items.length > 0) {
        const loaded = await Promise.all(
          items.map(async (item) => ({
            ...item,
            image: await loadImageFromDataUrl(item.dataUrl),
          })),
        );
        recordRecentPaths(loaded.map((t) => t.relativePath));
        return loaded;
      }
    }
  } catch (err) {
    console.warn('Failed to load bundled textures via IPC, using fallback:', err);
  }

  const fallbacks: LoadedBundledTexture[] = [];
  for (let i = 0; i < targetCount; i++) {
    fallbacks.push(await createFallbackTexture(i));
  }
  return fallbacks;
}

export async function loadRandomTexture(
  extraExclude: string[] = [],
): Promise<LoadedBundledTexture> {
  const results = await loadRandomTextures(1, extraExclude);
  return results[0];
}

export function imageToCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = img.width || 128;
  canvas.height = img.height || 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.drawImage(img, 0, 0);
  }
  return canvas;
}
