import { describe, it, expect } from 'vitest';
import {
  generateNormalMap,
  generateAmbientOcclusionMap,
  generateCurvatureMap,
} from '../../src/renderer/src/lib/normalMap';

function createCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

describe('normalMap generator', () => {
  it('computes flat surface normal (128, 128, 255) for uniform heightmap', () => {
    const canvas = createCanvas(4, 4);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 4, 4);

    const normal = generateNormalMap(canvas, {
      strength: 2.0,
      invertR: false,
      invertG: false,
      heightSource: 'luminance',
    });

    expect(normal.width).toBe(4);
    expect(normal.height).toBe(4);

    const nctx = normal.getContext('2d')!;
    const data = nctx.getImageData(2, 2, 1, 1).data;

    // Normal pointing straight up (+Z): R=128 (X=0), G=128 (Y=0), B=255 (Z=1), A=255
    expect(data[0]).toBeCloseTo(128, -1);
    expect(data[1]).toBeCloseTo(128, -1);
    expect(data[2]).toBe(255);
    expect(data[3]).toBe(255);
  });

  it('generates companion Ambient Occlusion and Curvature maps', () => {
    // 5x5 bright plateau with a dark pit in the center (2,2)
    const canvas = createCanvas(5, 5);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 5, 5);
    ctx.fillStyle = '#000000';
    ctx.fillRect(2, 2, 1, 1);

    const ao = generateAmbientOcclusionMap(canvas, {
      strength: 3.0,
      radius: 2,
      heightSource: 'luminance',
    });
    const aoCtx = ao.getContext('2d')!;
    // Corner stays unoccluded (bright), center pit is heavily occluded (dark)
    expect(aoCtx.getImageData(0, 0, 1, 1).data[0]).toBe(255);
    expect(aoCtx.getImageData(2, 2, 1, 1).data[0]).toBeLessThan(150);

    const curv = generateCurvatureMap(canvas, {
      strength: 2.0,
      heightSource: 'luminance',
    });
    const cCtx = curv.getContext('2d')!;
    // Flat corner stays neutral ~128, concave pit is darker (< 128)
    expect(cCtx.getImageData(0, 0, 1, 1).data[0]).toBe(128);
    expect(cCtx.getImageData(2, 2, 1, 1).data[0]).toBeLessThan(100);
  });
});
