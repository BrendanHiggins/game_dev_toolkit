import { describe, it, expect } from 'vitest';
import {
  runImageProcessorPipeline,
  applyConvolution,
  transformImageData,
  rotateSettingsCW90,
  rotateSettingsCCW90,
  DEFAULT_PIPELINE_SETTINGS,
} from '../../src/renderer/src/lib/imageProcessor';

function createCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function setPixel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  a = 255,
) {
  const img = new ImageData(new Uint8ClampedArray([r, g, b, a]), 1, 1);
  ctx.putImageData(img, x, y);
}

describe('Image Processor pipeline algorithms', () => {
  it('applies grayscale and invert operations', () => {
    const c = createCanvas(2, 2);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(0, 0, 2, 2);

    const out = runImageProcessorPipeline(c, {
      ...DEFAULT_PIPELINE_SETTINGS,
      grayscale: true,
      invert: true,
    });

    const oCtx = out.getContext('2d')!;
    const p = oCtx.getImageData(0, 0, 1, 1).data;

    // Red luma = ~76. Invert = 255 - 76 = ~179
    expect(p[0]).toBeCloseTo(179, -1);
    expect(p[1]).toBeCloseTo(179, -1);
    expect(p[2]).toBeCloseTo(179, -1);
  });

  it('binarizes image according to threshold', () => {
    const c = createCanvas(2, 1);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#303030'; // Dark (below 128)
    ctx.fillRect(0, 0, 1, 1);
    ctx.fillStyle = '#e0e0e0'; // Bright (above 128)
    ctx.fillRect(1, 0, 1, 1);

    const out = runImageProcessorPipeline(c, {
      ...DEFAULT_PIPELINE_SETTINGS,
      thresholdEnabled: true,
      thresholdValue: 128,
    });

    const oCtx = out.getContext('2d')!;
    const p0 = oCtx.getImageData(0, 0, 1, 1).data;
    const p1 = oCtx.getImageData(1, 0, 1, 1).data;

    expect(p0[0]).toBe(0);
    expect(p1[0]).toBe(255);
  });

  it('runs 3x3 convolution filter', () => {
    const data = new ImageData(3, 3);
    for (let i = 0; i < 36; i += 4) {
      data.data[i] = 100;
      data.data[i + 1] = 100;
      data.data[i + 2] = 100;
      data.data[i + 3] = 255;
    }

    const kernel = [
      0, 0, 0,
      0, 1, 0,
      0, 0, 0,
    ];
    const filtered = applyConvolution(data, kernel, 1);
    expect(filtered.data[0]).toBe(100);
  });

  it('flips horizontally and vertically on exact pixel coordinates', () => {
    const c = createCanvas(2, 2);
    const ctx = c.getContext('2d')!;
    setPixel(ctx, 0, 0, 255, 0, 0); // top-left = red
    setPixel(ctx, 1, 0, 0, 255, 0); // top-right = green
    setPixel(ctx, 0, 1, 0, 0, 255); // bottom-left = blue
    setPixel(ctx, 1, 1, 255, 255, 0); // bottom-right = yellow

    const flippedH = runImageProcessorPipeline(c, {
      ...DEFAULT_PIPELINE_SETTINGS,
      flipH: true,
    });
    const fhCtx = flippedH.getContext('2d')!;
    expect(Array.from(fhCtx.getImageData(0, 0, 1, 1).data)).toEqual([0, 255, 0, 255]);
    expect(Array.from(fhCtx.getImageData(1, 0, 1, 1).data)).toEqual([255, 0, 0, 255]);

    const flippedV = runImageProcessorPipeline(c, {
      ...DEFAULT_PIPELINE_SETTINGS,
      flipV: true,
    });
    const fvCtx = flippedV.getContext('2d')!;
    expect(Array.from(fvCtx.getImageData(0, 0, 1, 1).data)).toEqual([0, 0, 255, 255]);
    expect(Array.from(fvCtx.getImageData(1, 1, 1, 1).data)).toEqual([0, 255, 0, 255]);
  });

  it('rotates 90 CW and 270 CW on non-square 3x2 canvases and swaps flips cleanly', () => {
    const c = createCanvas(3, 2);
    const ctx = c.getContext('2d')!;
    setPixel(ctx, 0, 0, 10, 20, 30); // top-left
    setPixel(ctx, 2, 0, 40, 50, 60); // top-right
    setPixel(ctx, 0, 1, 70, 80, 90); // bottom-left

    const rot90 = runImageProcessorPipeline(c, {
      ...DEFAULT_PIPELINE_SETTINGS,
      rotation: 90,
    });
    expect(rot90.width).toBe(2);
    expect(rot90.height).toBe(3);
    const r90Ctx = rot90.getContext('2d')!;
    // top-left (0,0) -> top-right (1,0); bottom-left (0,1) -> top-left (0,0)
    expect(Array.from(r90Ctx.getImageData(1, 0, 1, 1).data)).toEqual([10, 20, 30, 255]);
    expect(Array.from(r90Ctx.getImageData(0, 0, 1, 1).data)).toEqual([70, 80, 90, 255]);
    expect(Array.from(r90Ctx.getImageData(1, 2, 1, 1).data)).toEqual([40, 50, 60, 255]);

    const rot270 = runImageProcessorPipeline(c, {
      ...DEFAULT_PIPELINE_SETTINGS,
      rotation: 270,
    });
    expect(rot270.width).toBe(2);
    expect(rot270.height).toBe(3);
    const r270Ctx = rot270.getContext('2d')!;
    // top-right (2,0) -> top-left (0,0); top-left (0,0) -> bottom-left (0,2)
    expect(Array.from(r270Ctx.getImageData(0, 0, 1, 1).data)).toEqual([40, 50, 60, 255]);
    expect(Array.from(r270Ctx.getImageData(0, 2, 1, 1).data)).toEqual([10, 20, 30, 255]);

    // FlipH followed by Rotate CW 90 should match applying transform sequentially
    const afterFlipThenRot = rotateSettingsCW90({
      ...DEFAULT_PIPELINE_SETTINGS,
      flipH: true,
    });
    const directRot = transformImageData(
      transformImageData(ctx.getImageData(0, 0, 3, 2), true, false, 0),
      false,
      false,
      90,
    );
    const combined = transformImageData(
      ctx.getImageData(0, 0, 3, 2),
      afterFlipThenRot.flipH,
      afterFlipThenRot.flipV,
      afterFlipThenRot.rotation,
    );
    expect(combined.width).toBe(directRot.width);
    expect(combined.height).toBe(directRot.height);
    expect(Array.from(combined.data)).toEqual(Array.from(directRot.data));

    const ccwBack = rotateSettingsCCW90(afterFlipThenRot);
    expect(ccwBack.rotation).toBe(0);
    expect(ccwBack.flipH).toBe(true);
    expect(ccwBack.flipV).toBe(false);
  });

  it('modulates saturation and multiply tint overlay correctly', () => {
    const c = createCanvas(1, 1);
    const ctx = c.getContext('2d')!;
    setPixel(ctx, 0, 0, 200, 100, 50);

    // 0% saturation -> luminance grayscale (~124)
    const desat = runImageProcessorPipeline(c, {
      ...DEFAULT_PIPELINE_SETTINGS,
      saturation: 0,
    });
    const dPix = desat.getContext('2d')!.getImageData(0, 0, 1, 1).data;
    expect(dPix[0]).toBe(dPix[1]);
    expect(dPix[1]).toBe(dPix[2]);
    expect(dPix[0]).toBeCloseTo(124, 0);

    // Multiply tint with pure red (#ff0000) at 100% and 50% opacity on white pixel
    const white = createCanvas(1, 1);
    setPixel(white.getContext('2d')!, 0, 0, 255, 255, 255);

    const tinted100 = runImageProcessorPipeline(white, {
      ...DEFAULT_PIPELINE_SETTINGS,
      tintEnabled: true,
      tintColor: '#ff0000',
      tintOpacity: 100,
    });
    expect(Array.from(tinted100.getContext('2d')!.getImageData(0, 0, 1, 1).data)).toEqual([
      255, 0, 0, 255,
    ]);

    const tinted50 = runImageProcessorPipeline(white, {
      ...DEFAULT_PIPELINE_SETTINGS,
      tintEnabled: true,
      tintColor: '#ff0000',
      tintOpacity: 50,
    });
    const t50 = tinted50.getContext('2d')!.getImageData(0, 0, 1, 1).data;
    expect(t50[0]).toBe(255);
    expect(t50[1]).toBeCloseTo(128, 0);
    expect(t50[2]).toBeCloseTo(128, 0);
  });

  it('handles contain, cover, and stretch crop modes during POT scaling', () => {
    // 4x2 solid white source -> 8x8 target
    const c = createCanvas(4, 2);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 4, 2);

    const containOut = runImageProcessorPipeline(c, {
      ...DEFAULT_PIPELINE_SETTINGS,
      resizeMode: 'pot',
      potDimension: 8,
      cropMode: 'contain',
    });
    expect(containOut.width).toBe(8);
    expect(containOut.height).toBe(8);
    const cCtx = containOut.getContext('2d')!;
    // Contain keeps 2:1 aspect ratio -> centered 8x4 band (rows 2..5 filled, row 0 transparent)
    expect(cCtx.getImageData(4, 0, 1, 1).data[3]).toBe(0);
    expect(cCtx.getImageData(4, 4, 1, 1).data[3]).toBe(255);

    const stretchOut = runImageProcessorPipeline(c, {
      ...DEFAULT_PIPELINE_SETTINGS,
      resizeMode: 'pot',
      potDimension: 8,
      cropMode: 'stretch',
    });
    expect(stretchOut.getContext('2d')!.getImageData(4, 0, 1, 1).data[3]).toBe(255);

    const coverOut = runImageProcessorPipeline(c, {
      ...DEFAULT_PIPELINE_SETTINGS,
      resizeMode: 'pot',
      potDimension: 8,
      cropMode: 'cover',
    });
    expect(coverOut.getContext('2d')!.getImageData(0, 0, 1, 1).data[3]).toBe(255);
    expect(coverOut.getContext('2d')!.getImageData(7, 7, 1, 1).data[3]).toBe(255);
  });

  it('auto-trims transparent borders, adds uniform padding, and supports custom WxH scaling', () => {
    // 6x6 canvas with only center 2x2 opaque
    const c = createCanvas(6, 6);
    const ctx = c.getContext('2d')!;
    setPixel(ctx, 2, 2, 255, 0, 0, 255);
    setPixel(ctx, 3, 3, 255, 0, 0, 255);

    const trimmed = runImageProcessorPipeline(c, {
      ...DEFAULT_PIPELINE_SETTINGS,
      autoTrimAlpha: true,
      paddingPx: 0,
    });
    expect(trimmed.width).toBe(2);
    expect(trimmed.height).toBe(2);

    const padded = runImageProcessorPipeline(c, {
      ...DEFAULT_PIPELINE_SETTINGS,
      autoTrimAlpha: true,
      paddingPx: 3,
    });
    expect(padded.width).toBe(8);
    expect(padded.height).toBe(8);
    expect(padded.getContext('2d')!.getImageData(0, 0, 1, 1).data[3]).toBe(0);
    expect(padded.getContext('2d')!.getImageData(3, 3, 1, 1).data[3]).toBe(255);

    const custom = runImageProcessorPipeline(c, {
      ...DEFAULT_PIPELINE_SETTINGS,
      resizeMode: 'custom',
      targetWidth: 16,
      targetHeight: 8,
      cropMode: 'stretch',
    });
    expect(custom.width).toBe(16);
    expect(custom.height).toBe(8);
  });
});
