import { describe, it, expect } from 'vitest';
import {
  packRgbaChannels,
  unpackRgbaChannels,
} from '../../src/renderer/src/lib/channelPacker';

function createSolidCanvas(
  w: number,
  h: number,
  r: number,
  g: number,
  b: number,
  a = 255,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const img = new ImageData(w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    img.data[i] = r;
    img.data[i + 1] = g;
    img.data[i + 2] = b;
    img.data[i + 3] = a;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

describe('Channel Packer algorithms', () => {
  it('packs 4 independent inputs with invert and fallback values into RGBA', () => {
    const rTex = createSolidCanvas(2, 2, 200, 200, 200); // luma 200
    const gTex = createSolidCanvas(2, 2, 50, 50, 50); // luma 50 -> inverted 205
    const bTex = createSolidCanvas(2, 2, 10, 40, 220); // blue channel = 220

    const packed = packRgbaChannels({
      width: 2,
      height: 2,
      r: { canvas: rTex, sourceChannel: 'luma', invert: false, fallback: 0 },
      g: { canvas: gTex, sourceChannel: 'luma', invert: true, fallback: 0 },
      b: { canvas: bTex, sourceChannel: 'b', invert: false, fallback: 0 },
      a: { canvas: null, sourceChannel: 'luma', invert: false, fallback: 180 },
    });

    const p = packed.getContext('2d')!.getImageData(0, 0, 1, 1).data;
    expect(p[0]).toBe(200);
    expect(p[1]).toBe(205);
    expect(p[2]).toBe(220);
    expect(p[3]).toBe(180);
  });

  it('unpacks RGBA into 4 standalone grayscale channel canvases', () => {
    const src = createSolidCanvas(2, 2, 12, 84, 190, 240);
    const unpacked = unpackRgbaChannels(src);

    expect(Array.from(unpacked.r.getContext('2d')!.getImageData(0, 0, 1, 1).data)).toEqual([
      12, 12, 12, 255,
    ]);
    expect(Array.from(unpacked.g.getContext('2d')!.getImageData(0, 0, 1, 1).data)).toEqual([
      84, 84, 84, 255,
    ]);
    expect(Array.from(unpacked.b.getContext('2d')!.getImageData(0, 0, 1, 1).data)).toEqual([
      190, 190, 190, 255,
    ]);
    expect(Array.from(unpacked.a.getContext('2d')!.getImageData(0, 0, 1, 1).data)).toEqual([
      240, 240, 240, 255,
    ]);
  });
});
