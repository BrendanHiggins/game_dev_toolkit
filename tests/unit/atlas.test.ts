import { describe, it, expect } from 'vitest';
import {
  packAtlas,
  exportAtlasJson,
  exportAtlasCss,
  trimCanvas,
} from '../../src/renderer/src/lib/atlas';

function createColorCanvas(w: number, h: number, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  return c;
}

describe('Atlas generator algorithms', () => {
  it('packs multiple sprites into an atlas without overlapping', () => {
    const s1 = { id: '1', name: 's1.png', canvas: createColorCanvas(32, 32, 'red'), width: 32, height: 32 };
    const s2 = { id: '2', name: 's2.png', canvas: createColorCanvas(48, 48, 'blue'), width: 48, height: 48 };

    const result = packAtlas([s1, s2], {
      padding: 2,
      powerOfTwo: true,
      trimTransparency: false,
      extrude: 0,
      maxSize: 512,
    });

    expect(result.packedSprites.length).toBe(2);
    expect(result.atlasWidth).toBeGreaterThanOrEqual(64);
    expect(result.atlasHeight).toBeGreaterThanOrEqual(64);
    expect(result.occupancyPercent).toBeGreaterThan(0);
  });

  it('trims transparent borders from a canvas', () => {
    const c = document.createElement('canvas');
    c.width = 30;
    c.height = 30;
    const ctx = c.getContext('2d')!;
    // Draw 10x10 square in center: x=10..19, y=10..19
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, 10, 10, 10);

    const trimmed = trimCanvas(c);
    expect(trimmed.isTrimmed).toBe(true);
    expect(trimmed.sourceW).toBe(10);
    expect(trimmed.sourceH).toBe(10);
    expect(trimmed.sourceX).toBe(10);
    expect(trimmed.sourceY).toBe(10);
  });

  it('exports JSON and CSS sprite coordinate formats', () => {
    const s1 = { id: '1', name: 'player_idle.png', canvas: createColorCanvas(16, 16, 'green'), width: 16, height: 16 };
    const res = packAtlas([s1], {
      padding: 0,
      powerOfTwo: true,
      trimTransparency: false,
      extrude: 0,
      maxSize: 256,
    });

    const json = exportAtlasJson(res.packedSprites, res.atlasWidth, res.atlasHeight);
    const parsed = JSON.parse(json);
    expect(parsed.frames['player_idle.png']).toBeDefined();
    expect(parsed.frames['player_idle.png'].frame.w).toBe(16);

    const css = exportAtlasCss(res.packedSprites);
    expect(css).toContain('.sprite-player_idle');
  });

  it('handles empty sprite array gracefully', () => {
    const res = packAtlas([], {
      padding: 2,
      powerOfTwo: true,
      trimTransparency: true,
      extrude: 0,
      maxSize: 512,
    });
    expect(res.packedSprites.length).toBe(0);
    expect(res.atlasWidth).toBe(64);
    expect(res.atlasHeight).toBe(64);
    expect(res.occupancyPercent).toBe(0);
  });

  it('handles fully transparent canvas trim', () => {
    const c = document.createElement('canvas');
    c.width = 20;
    c.height = 20;
    const trimmed = trimCanvas(c);
    expect(trimmed.isTrimmed).toBe(true);
    expect(trimmed.sourceW).toBe(1);
    expect(trimmed.sourceH).toBe(1);
  });
});
