import { describe, it, expect } from 'vitest';
import { makeSeamless } from '../../src/renderer/src/lib/seamless';

function createCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

describe('makeSeamless', () => {
  it('does nothing on 1x1 canvas without crashing', () => {
    const canvas = createCanvas(1, 1);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(0, 0, 1, 1);
    makeSeamless(canvas, { overlap: 25, mirror: false });
    const data = ctx.getImageData(0, 0, 1, 1).data;
    expect(data[0]).toBe(255);
    expect(data[1]).toBe(0);
    expect(data[2]).toBe(0);
  });

  it('produces blended matching edges with nonzero overlap', () => {
    const canvas = createCanvas(4, 4);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'green';
    ctx.fillRect(0, 0, 4, 4);
    ctx.fillStyle = 'red';
    ctx.fillRect(0, 0, 1, 4);
    ctx.fillStyle = 'blue';
    ctx.fillRect(3, 0, 1, 4);

    makeSeamless(canvas, { overlap: 50, mirror: false });

    const d0 = ctx.getImageData(0, 1, 1, 1).data;
    const d1 = ctx.getImageData(3, 1, 1, 1).data;

    expect(d0[0]).toBeCloseTo(d1[0], 0);
    expect(d0[1]).toBeCloseTo(d1[1], 0);
    expect(d0[2]).toBeCloseTo(d1[2], 0);
  });
});
