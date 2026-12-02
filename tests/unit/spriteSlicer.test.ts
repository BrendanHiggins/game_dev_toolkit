import { describe, it, expect } from 'vitest';
import {
  computeFrameRects,
  extractFrameCanvas,
  repackHorizontalStrip,
} from '../../src/renderer/src/lib/spriteSlicer';

describe('Sprite Slicer algorithms', () => {
  it('computes frame grid rects with margin, padding, and frameCount limit', () => {
    // 100x50 sheet, margin 2, padding 4, 2x2 -> usableW = 100 - 4 - 4 = 92 -> cellW = 46
    const rects = computeFrameRects(100, 50, {
      cols: 2,
      rows: 2,
      margin: 2,
      padding: 4,
      frameCount: 3,
    });

    expect(rects.length).toBe(3);
    expect(rects[0]).toEqual({ index: 0, x: 2, y: 2, w: 46, h: 21 });
    expect(rects[1]).toEqual({ index: 1, x: 52, y: 2, w: 46, h: 21 });
    expect(rects[2]).toEqual({ index: 2, x: 2, y: 27, w: 46, h: 21 });
  });

  it('extracts individual frames and repacks into a horizontal strip', () => {
    const sheet = document.createElement('canvas');
    sheet.width = 4;
    sheet.height = 4;
    const ctx = sheet.getContext('2d')!;
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(0, 0, 2, 2);
    ctx.fillStyle = '#00ff00';
    ctx.fillRect(2, 0, 2, 2);
    ctx.fillStyle = '#0000ff';
    ctx.fillRect(0, 2, 2, 2);

    const frame1 = extractFrameCanvas(sheet, { x: 2, y: 0, w: 2, h: 2 });
    expect(Array.from(frame1.getContext('2d')!.getImageData(0, 0, 1, 1).data)).toEqual([
      0, 255, 0, 255,
    ]);

    const strip = repackHorizontalStrip(sheet, {
      cols: 2,
      rows: 2,
      margin: 0,
      padding: 0,
      frameCount: 3,
    });
    expect(strip.width).toBe(6);
    expect(strip.height).toBe(2);
    const sCtx = strip.getContext('2d')!;
    expect(Array.from(sCtx.getImageData(0, 0, 1, 1).data)).toEqual([255, 0, 0, 255]);
    expect(Array.from(sCtx.getImageData(2, 0, 1, 1).data)).toEqual([0, 255, 0, 255]);
    expect(Array.from(sCtx.getImageData(4, 0, 1, 1).data)).toEqual([0, 0, 255, 255]);
  });
});
