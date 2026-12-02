import { describe, it, expect } from 'vitest';
import {
  blendChannel,
  blendRgb,
  compositeCanvases,
  compositeMultiLayer,
  computeMaskWeight,
} from '../../src/renderer/src/lib/imageBlend';

function createCanvas(w: number, h: number, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  return c;
}

describe('Image Blend algorithms', () => {
  it('computes blendChannel for DCC blend modes', () => {
    // Multiply: 128 * 128 / 255 = 64.25
    expect(blendChannel(128, 128, 'multiply')).toBeCloseTo(64.25, 0);

    // Screen: 255 - ((255-128)*(255-128))/255 = 191.75
    expect(blendChannel(128, 128, 'screen')).toBeCloseTo(191.75, 0);

    // Darken & Lighten
    expect(blendChannel(50, 150, 'darken')).toBe(50);
    expect(blendChannel(50, 150, 'lighten')).toBe(150);

    // Add & Subtract
    expect(blendChannel(100, 100, 'add')).toBe(200);
    expect(blendChannel(100, 40, 'subtract')).toBe(60);

    // Difference
    expect(blendChannel(200, 50, 'difference')).toBe(150);
  });

  it('computes blendRgb with opacity interpolation', () => {
    // 50% opacity blend between black and white in normal mode
    const [r, g, b] = blendRgb(0, 0, 0, 255, 255, 255, 'normal', 0.5);
    expect(r).toBeCloseTo(128, -1);
    expect(g).toBeCloseTo(128, -1);
    expect(b).toBeCloseTo(128, -1);
  });

  it('composites two canvases accurately', () => {
    const base = createCanvas(2, 2, '#ffffff'); // White
    const blend = createCanvas(2, 2, '#000000'); // Black

    const res = compositeCanvases(base, blend, 'multiply', 100);
    const ctx = res.getContext('2d')!;
    const p = ctx.getImageData(0, 0, 1, 1).data;

    // White * Black = Black
    expect(p[0]).toBe(0);
    expect(p[1]).toBe(0);
    expect(p[2]).toBe(0);
  });

  it('computes mask weights for luma, luma_inv, alpha, and alpha_inv', () => {
    expect(computeMaskWeight(255, 255, 255, 255, 'luma')).toBeCloseTo(1, 5);
    expect(computeMaskWeight(0, 0, 0, 255, 'luma')).toBeCloseTo(0, 5);
    expect(computeMaskWeight(255, 255, 255, 255, 'luma_inv')).toBeCloseTo(0, 5);
    expect(computeMaskWeight(0, 0, 0, 255, 'luma_inv')).toBeCloseTo(1, 5);
    expect(computeMaskWeight(255, 0, 0, 128, 'alpha')).toBeCloseTo(128 / 255, 3);
    expect(computeMaskWeight(255, 0, 0, 0, 'alpha_inv')).toBeCloseTo(1, 5);
  });

  it('composites solid Layer 0 base with up to 3 independent image layers', () => {
    const l1 = createCanvas(2, 2, '#ff0000'); // Red
    const l2 = createCanvas(2, 2, '#00ff00'); // Green (add)
    const l3 = createCanvas(2, 2, '#0000ff'); // Blue (add at ~50%)

    // Layer 0 black + Layer 1 red (normal 100%) + Layer 2 green (add 100%) + Layer 3 blue (add 50%)
    const res = compositeMultiLayer({
      width: 2,
      height: 2,
      baseColorLayer: { enabled: true, color: '#000000', opacity: 100 },
      layers: [
        { id: 'layer1', canvas: l1, blendMode: 'normal', opacity: 100, enabled: true },
        { id: 'layer2', canvas: l2, blendMode: 'add', opacity: 100, enabled: true },
        { id: 'layer3', canvas: l3, blendMode: 'add', opacity: 50, enabled: true },
      ],
    });
    const p = res.getContext('2d')!.getImageData(0, 0, 1, 1).data;
    expect(p[0]).toBe(255);
    expect(p[1]).toBe(255);
    expect(p[2]).toBeCloseTo(128, 0);
    expect(p[3]).toBe(255);

    // Layer 0 alone without image layers enabled
    const solidOnly = compositeMultiLayer({
      width: 2,
      height: 2,
      baseColorLayer: { enabled: true, color: '#0e70c0', opacity: 100 },
      layers: [
        { id: 'layer1', canvas: l1, blendMode: 'normal', opacity: 100, enabled: false },
      ],
    });
    const sPix = solidOnly.getContext('2d')!.getImageData(0, 0, 1, 1).data;
    expect(Array.from(sPix)).toEqual([14, 112, 192, 255]);
  });

  it('applies mask buffer to top layers and final alpha output', () => {
    const base = createCanvas(2, 1, '#ff0000'); // Red
    const top = createCanvas(2, 1, '#0000ff'); // Blue

    // Left pixel = black (0), Right pixel = white (255)
    const mask = document.createElement('canvas');
    mask.width = 2;
    mask.height = 1;
    const mctx = mask.getContext('2d')!;
    mctx.fillStyle = '#000000';
    mctx.fillRect(0, 0, 1, 1);
    mctx.fillStyle = '#ffffff';
    mctx.fillRect(1, 0, 1, 1);

    const maskedLuma = compositeMultiLayer({
      width: 2,
      height: 1,
      layers: [
        { id: 'layer1', canvas: base, blendMode: 'normal', opacity: 100, enabled: true },
        { id: 'layer2', canvas: top, blendMode: 'normal', opacity: 100, enabled: true },
      ],
      mask: { canvas: mask, logic: 'luma', target: 'top_layers' },
    });
    const mlCtx = maskedLuma.getContext('2d')!;
    // Left (black mask) shows base red; Right (white mask) shows top blue
    expect(Array.from(mlCtx.getImageData(0, 0, 1, 1).data)).toEqual([255, 0, 0, 255]);
    expect(Array.from(mlCtx.getImageData(1, 0, 1, 1).data)).toEqual([0, 0, 255, 255]);

    const maskedInv = compositeMultiLayer({
      width: 2,
      height: 1,
      layers: [
        { id: 'layer1', canvas: base, blendMode: 'normal', opacity: 100, enabled: true },
        { id: 'layer2', canvas: top, blendMode: 'normal', opacity: 100, enabled: true },
      ],
      mask: { canvas: mask, logic: 'luma_inv', target: 'top_layers' },
    });
    const miCtx = maskedInv.getContext('2d')!;
    expect(Array.from(miCtx.getImageData(0, 0, 1, 1).data)).toEqual([0, 0, 255, 255]);
    expect(Array.from(miCtx.getImageData(1, 0, 1, 1).data)).toEqual([255, 0, 0, 255]);

    const finalAlpha = compositeMultiLayer({
      width: 2,
      height: 1,
      layers: [
        { id: 'layer1', canvas: base, blendMode: 'normal', opacity: 100, enabled: true },
      ],
      mask: { canvas: mask, logic: 'luma', target: 'final_alpha' },
    });
    const faCtx = finalAlpha.getContext('2d')!;
    expect(faCtx.getImageData(0, 0, 1, 1).data[3]).toBe(0);
    expect(faCtx.getImageData(1, 0, 1, 1).data[3]).toBe(255);
  });
});
