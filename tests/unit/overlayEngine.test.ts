import { describe, it, expect } from 'vitest';
import {
  compositeOverlayEngine,
  computeOverlayMaskWeight,
  createDefaultOverlayLayers,
  generateOverlayNoiseCanvas,
} from '../../src/renderer/src/lib/overlayEngine';

function createSolidCanvas(w: number, h: number, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  return c;
}

describe('Overlay Engine pipeline', () => {
  it('passes through Base Layer A untouched when overlay layers are hidden or empty', () => {
    const base = createSolidCanvas(4, 4, '#336699');
    const layers = createDefaultOverlayLayers();
    layers[0].visible = false;
    layers[0].sourceCanvas = createSolidCanvas(4, 4, '#ff0000');

    const out = compositeOverlayEngine(base, layers);
    expect(out.width).toBe(4);
    expect(out.height).toBe(4);
    const p = out.getContext('2d')!.getImageData(0, 0, 1, 1).data;
    expect(Array.from(p)).toEqual([0x33, 0x66, 0x99, 255]);
  });

  it('generates deterministic non-uniform grayscale noise from seed', () => {
    const n1 = generateOverlayNoiseCanvas(16, 16, 42);
    const n2 = generateOverlayNoiseCanvas(16, 16, 42);
    const n3 = generateOverlayNoiseCanvas(16, 16, 999);

    const d1 = n1.getContext('2d')!.getImageData(0, 0, 16, 16).data;
    const d2 = n2.getContext('2d')!.getImageData(0, 0, 16, 16).data;
    const d3 = n3.getContext('2d')!.getImageData(0, 0, 16, 16).data;

    expect(Array.from(d1)).toEqual(Array.from(d2));
    expect(Array.from(d1)).not.toEqual(Array.from(d3));

    let min = 255;
    let max = 0;
    for (let i = 0; i < d1.length; i += 4) {
      expect(d1[i]).toBe(d1[i + 1]);
      expect(d1[i + 1]).toBe(d1[i + 2]);
      expect(d1[i + 3]).toBe(255);
      if (d1[i] < min) min = d1[i];
      if (d1[i] > max) max = d1[i];
    }
    expect(max).toBeGreaterThan(min);
  });

  it('computes luma_hide_white, luma_hide_black, and none mask weights', () => {
    expect(computeOverlayMaskWeight(255, 255, 255, 'none')).toBe(1);
    expect(computeOverlayMaskWeight(255, 255, 255, 'luma_hide_white')).toBeCloseTo(0, 5);
    expect(computeOverlayMaskWeight(0, 0, 0, 'luma_hide_white')).toBeCloseTo(1, 5);
    expect(computeOverlayMaskWeight(255, 255, 255, 'luma_hide_black')).toBeCloseTo(1, 5);
    expect(computeOverlayMaskWeight(0, 0, 0, 'luma_hide_black')).toBeCloseTo(0, 5);
  });

  it('applies tint color override while honoring luma_hide_white masking', () => {
    const base = createSolidCanvas(2, 1, '#ffffff');
    // Mask canvas: left pixel = black (visible under hide_white), right = white (hidden)
    const overlaySrc = document.createElement('canvas');
    overlaySrc.width = 2;
    overlaySrc.height = 1;
    const octx = overlaySrc.getContext('2d')!;
    octx.fillStyle = '#000000';
    octx.fillRect(0, 0, 1, 1);
    octx.fillStyle = '#ffffff';
    octx.fillRect(1, 0, 1, 1);

    const layers = createDefaultOverlayLayers();
    layers[0] = {
      ...layers[0],
      visible: true,
      sourceCanvas: overlaySrc,
      maskLogic: 'luma_hide_white',
      tintEnabled: true,
      tintColor: '#00ff00',
      blendMode: 'normal',
      opacity: 100,
    };

    const out = compositeOverlayEngine(base, layers);
    const ctx = out.getContext('2d')!;
    // Left pixel (0,0) gets solid green tint; Right pixel stays base white
    expect(Array.from(ctx.getImageData(0, 0, 1, 1).data)).toEqual([0, 255, 0, 255]);
    expect(Array.from(ctx.getImageData(1, 0, 1, 1).data)).toEqual([255, 255, 255, 255]);
  });

  it('wraps rotated and scaled overlay layers seamlessly without corner dropouts', () => {
    const base = createSolidCanvas(8, 8, '#000000');
    const overlaySrc = createSolidCanvas(4, 4, '#804020');

    const layers = createDefaultOverlayLayers();
    layers[0] = {
      ...layers[0],
      visible: true,
      sourceCanvas: overlaySrc,
      maskLogic: 'none',
      tintEnabled: false,
      blendMode: 'normal',
      opacity: 100,
      rotation: 90,
      scale: 0.5,
      offsetX: 25,
      offsetY: -25,
    };

    const out = compositeOverlayEngine(base, layers);
    const data = out.getContext('2d')!.getImageData(0, 0, 8, 8).data;
    // Every pixel (including corners) should be filled with the wrapped overlay color
    for (let i = 0; i < data.length; i += 4) {
      expect(data[i]).toBeCloseTo(0x80, 0);
      expect(data[i + 1]).toBeCloseTo(0x40, 0);
      expect(data[i + 2]).toBeCloseTo(0x20, 0);
      expect(data[i + 3]).toBe(255);
    }
  });

  it('composites multiple visible layers (B-E) in order and skips hidden layers', () => {
    const base = createSolidCanvas(2, 2, '#000000');
    const layers = createDefaultOverlayLayers();

    layers[0] = {
      ...layers[0],
      visible: true,
      sourceCanvas: createSolidCanvas(2, 2, '#ff0000'),
      maskLogic: 'none',
      blendMode: 'add',
      opacity: 100,
    };
    layers[1] = {
      ...layers[1],
      visible: true,
      sourceCanvas: createSolidCanvas(2, 2, '#00ff00'),
      maskLogic: 'none',
      blendMode: 'add',
      opacity: 100,
    };
    layers[2] = {
      ...layers[2],
      visible: false, // should be skipped
      sourceCanvas: createSolidCanvas(2, 2, '#ffffff'),
      maskLogic: 'none',
      blendMode: 'normal',
      opacity: 100,
    };
    layers[3] = {
      ...layers[3],
      visible: true,
      sourceCanvas: createSolidCanvas(2, 2, '#0000ff'),
      maskLogic: 'none',
      blendMode: 'add',
      opacity: 50,
    };

    const out = compositeOverlayEngine(base, layers);
    const p = out.getContext('2d')!.getImageData(0, 0, 1, 1).data;
    expect(p[0]).toBe(255);
    expect(p[1]).toBe(255);
    expect(p[2]).toBeCloseTo(128, 0);
    expect(p[3]).toBe(255);
  });
});
