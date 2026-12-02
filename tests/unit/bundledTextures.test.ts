import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  loadRandomTextures,
  loadRandomTexture,
  resetRecentTextureHistory,
  imageToCanvas,
} from '../../src/renderer/src/lib/bundledTextures';

class MockImage {
  width = 128;
  height = 128;
  onload: (() => void) | null = null;
  onerror: ((err: unknown) => void) | null = null;
  private _src = '';

  get src() {
    return this._src;
  }

  set src(val: string) {
    this._src = val;
    queueMicrotask(() => {
      if (this.onload) this.onload();
    });
  }
}

describe('bundledTextures loader', () => {
  const originalImage = globalThis.Image;
  const originalApi = (window as any).api;

  beforeEach(() => {
    resetRecentTextureHistory();
    (globalThis as any).Image = MockImage;
  });

  afterEach(() => {
    (globalThis as any).Image = originalImage;
    (window as any).api = originalApi;
    vi.restoreAllMocks();
  });

  it('invokes window.api.getRandomTextures and loads HTMLImageElements with metadata', async () => {
    const getRandomTextures = vi.fn().mockResolvedValue([
      {
        name: 'Bricks_01-128x128.png',
        category: 'Bricks',
        relativePath: 'SBS - Tiny Texture Pack - 128x128/128x128/Bricks/Bricks_01-128x128.png',
        dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      },
      {
        name: 'Grass_04-128x128.png',
        category: 'Grass',
        relativePath: 'SBS - Tiny Texture Pack - 128x128/128x128/Grass/Grass_04-128x128.png',
        dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      },
    ]);
    (window as any).api = { getRandomTextures };

    const loaded = await loadRandomTextures(2);
    expect(getRandomTextures).toHaveBeenCalledTimes(1);
    expect(getRandomTextures).toHaveBeenCalledWith(2, []);
    expect(loaded).toHaveLength(2);
    expect(loaded[0].name).toBe('Bricks_01-128x128.png');
    expect(loaded[0].category).toBe('Bricks');
    expect(loaded[0].image.width).toBe(128);
    expect(loaded[1].name).toBe('Grass_04-128x128.png');
  });

  it('tracks recently loaded paths and excludes them on subsequent calls', async () => {
    const firstPath = 'pack1/Bricks_01.png';
    const secondPath = 'pack1/Metal_02.png';
    const getRandomTextures = vi
      .fn()
      .mockResolvedValueOnce([
        {
          name: 'Bricks_01.png',
          category: 'Bricks',
          relativePath: firstPath,
          dataUrl: 'data:image/png;base64,AAA=',
        },
      ])
      .mockResolvedValueOnce([
        {
          name: 'Metal_02.png',
          category: 'Metal',
          relativePath: secondPath,
          dataUrl: 'data:image/png;base64,BBB=',
        },
      ]);
    (window as any).api = { getRandomTextures };

    const first = await loadRandomTexture();
    expect(first.relativePath).toBe(firstPath);

    const second = await loadRandomTexture();
    expect(second.relativePath).toBe(secondPath);
    expect(getRandomTextures).toHaveBeenNthCalledWith(2, 1, [firstPath]);
  });

  it('falls back cleanly when window.api is absent or returns empty', async () => {
    (window as any).api = undefined;
    const fallbackNoApi = await loadRandomTextures(3);
    expect(fallbackNoApi).toHaveLength(3);
    expect(fallbackNoApi[0].category).toBe('Fallback');
    expect(fallbackNoApi[0].image.width).toBe(128);

    (window as any).api = {
      getRandomTextures: vi.fn().mockResolvedValue([]),
    };
    const fallbackEmpty = await loadRandomTexture();
    expect(fallbackEmpty.category).toBe('Fallback');
    expect(fallbackEmpty.image.height).toBe(128);
  });

  it('converts an HTMLImageElement into an HTMLCanvasElement via imageToCanvas', async () => {
    const img = new MockImage() as unknown as HTMLImageElement;
    img.width = 128;
    img.height = 128;
    const canvas = imageToCanvas(img);
    expect(canvas.width).toBe(128);
    expect(canvas.height).toBe(128);
  });
});
