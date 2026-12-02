import { describe, it, expect } from 'vitest';
import {
  GradientStop,
  renderGradientToCanvas,
  createStopId,
} from '../../src/renderer/src/lib/gradient';

function createSolidTextureMock(w: number, h: number, color: string): HTMLImageElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  // In JSDOM our MockCanvasRenderingContext2D.drawImage reads pixels from HTMLCanvasElement or img.__canvas,
  // or we can test with canvas-like Image or mock getImageData via a real canvas backed mock.
  return c as unknown as HTMLImageElement;
}

describe('gradient rendering engine', () => {
  it('renders solid color linear gradient across 8x8 and 64x64 resolutions', () => {
    const stops: GradientStop[] = [
      { id: createStopId(), mode: 'color', color: '#ff0000', alpha: 100, pos: 0 },
      { id: createStopId(), mode: 'color', color: '#0000ff', alpha: 100, pos: 100 },
    ];
    const cache = new Map<string, HTMLImageElement>();

    const c8 = document.createElement('canvas');
    renderGradientToCanvas(c8, 8, 'linear', 'e', stops, cache);
    expect(c8.width).toBe(8);
    expect(c8.height).toBe(8);

    const c64 = document.createElement('canvas');
    renderGradientToCanvas(c64, 64, 'radial', 's', stops, cache);
    expect(c64.width).toBe(64);
    expect(c64.height).toBe(64);
  });

  it('renders texture-to-color linear gradient with smooth transition', () => {
    const texKey = 'data:image/png;base64,redtex';
    const redTex = createSolidTextureMock(4, 4, '#ff0000');
    const cache = new Map<string, HTMLImageElement>([[texKey, redTex]]);

    const stops: GradientStop[] = [
      {
        id: 's1',
        mode: 'texture',
        color: '#000000',
        alpha: 100,
        pos: 0,
        textureDataUrl: texKey,
        textureFit: 'tile',
      },
      {
        id: 's2',
        mode: 'color',
        color: '#0000ff',
        alpha: 100,
        pos: 100,
      },
    ];

    const out = document.createElement('canvas');
    renderGradientToCanvas(out, 16, 'linear', 'e', stops, cache);
    const ctx = out.getContext('2d')!;

    const leftPixel = ctx.getImageData(0, 8, 1, 1).data;
    const midPixel = ctx.getImageData(8, 8, 1, 1).data;
    const rightPixel = ctx.getImageData(15, 8, 1, 1).data;

    expect(leftPixel[0]).toBeGreaterThan(220);
    expect(leftPixel[2]).toBeLessThan(35);

    expect(midPixel[0]).toBeGreaterThan(100);
    expect(midPixel[2]).toBeGreaterThan(100);

    expect(rightPixel[0]).toBeLessThan(35);
    expect(rightPixel[2]).toBeGreaterThan(220);
  });

  it('renders texture-to-texture linear and radial gradients and handles unsorted stops + alpha', () => {
    const texAKey = 'data:image/png;base64,greentex';
    const texBKey = 'data:image/png;base64,bluetex';
    const greenTex = createSolidTextureMock(8, 8, '#00ff00');
    const blueTex = createSolidTextureMock(8, 8, '#0000ff');
    const cache = new Map<string, HTMLImageElement>([
      [texAKey, greenTex],
      [texBKey, blueTex],
    ]);

    // Intentionally unsorted stops with 50% alpha on second stop
    const stops: GradientStop[] = [
      {
        id: 'b',
        mode: 'texture',
        color: '#000000',
        alpha: 50,
        pos: 100,
        textureDataUrl: texBKey,
        textureFit: 'stretch',
      },
      {
        id: 'a',
        mode: 'texture',
        color: '#000000',
        alpha: 100,
        pos: 0,
        textureDataUrl: texAKey,
        textureFit: 'tile',
      },
    ];

    const linearOut = document.createElement('canvas');
    renderGradientToCanvas(linearOut, 16, 'linear', 's', stops, cache);
    const lctx = linearOut.getContext('2d')!;
    const topPx = lctx.getImageData(8, 0, 1, 1).data;
    const botPx = lctx.getImageData(8, 15, 1, 1).data;

    expect(topPx[1]).toBeGreaterThan(220);
    expect(topPx[3]).toBeGreaterThan(230);
    expect(botPx[2]).toBeGreaterThan(220);
    expect(botPx[3]).toBeGreaterThan(110);
    expect(botPx[3]).toBeLessThan(150);

    const radialOut = document.createElement('canvas');
    renderGradientToCanvas(radialOut, 16, 'radial', 's', stops, cache);
    const rctx = radialOut.getContext('2d')!;
    const centerPx = rctx.getImageData(8, 8, 1, 1).data;
    const cornerPx = rctx.getImageData(0, 0, 1, 1).data;

    expect(centerPx[1]).toBeGreaterThan(200);
    expect(cornerPx[2]).toBeGreaterThan(200);
  });
});
