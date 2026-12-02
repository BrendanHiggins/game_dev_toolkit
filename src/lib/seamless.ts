// Helper for tiletexture tool: makes a canvas image seamless by blending
// opposite edges.  The algorithm is intentionally simple and efficient so it
// can run in the browser without jank.

export interface SeamlessSettings {
  overlap: number; // 0..50 (percent of dimension)
  mirror: boolean; // apply XY mirror symmetry after seamless pass
}

// perform in-place alteration of the provided canvas
export function makeSeamless(canvas: HTMLCanvasElement, settings: SeamlessSettings): void {
  const { overlap = 0, mirror = false } = settings;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  if (w <= 1 || h <= 1) {
    // nothing to do for trivial sizes
    return;
  }

  // number of pixels over which we blend from center outwards
  const bX = (overlap / 100) * w;
  const bY = (overlap / 100) * h;

  const img = ctx.getImageData(0, 0, w, h);
  const src = img.data;
  const out = new Uint8ClampedArray(src); // copy

  const halfW = w / 2;
  const halfH = h / 2;

  const smooth = (t: number) => t * t * (3 - 2 * t);

  const getPixel = (x: number, y: number) => {
    // wrap coordinates in [0,w) / [0,h)
    let xi = ((x % w) + w) % w;
    let yi = ((y % h) + h) % h;
    const idx = (yi * w + xi) * 4;
    return [src[idx], src[idx + 1], src[idx + 2], src[idx + 3]] as const;
  };

  const setPixel = (x: number, y: number, rgba: readonly number[]) => {
    const idx = (y * w + x) * 4;
    out[idx] = rgba[0];
    out[idx + 1] = rgba[1];
    out[idx + 2] = rgba[2];
    out[idx + 3] = rgba[3];
  };

  for (let y = 0; y < h; y++) {
    const dy = Math.abs(y - halfH);
    let vy = 1;
    if (bY > 0) {
      const t = Math.min(dy / bY, 1);
      vy = 1 - smooth(t);
    }

    for (let x = 0; x < w; x++) {
      const dx = Math.abs(x - halfW);
      let hx = 1;
      if (bX > 0) {
        const t = Math.min(dx / bX, 1);
        hx = 1 - smooth(t);
      }

      const [r0, g0, b0, a0] = getPixel(x, y);
      const [rH, gH, bH, aH] = getPixel(x + halfW, y);
      const [rV, gV, bV, aV] = getPixel(x, y + halfH);
      const [rHV, gHV, bHV, aHV] = getPixel(x + halfW, y + halfH);

      const w00 = hx * vy;
      const w10 = (1 - hx) * vy;
      const w01 = hx * (1 - vy);
      const w11 = (1 - hx) * (1 - vy);

      const r = r0 * w00 + rH * w10 + rV * w01 + rHV * w11;
      const g = g0 * w00 + gH * w10 + gV * w01 + gHV * w11;
      const bcol = b0 * w00 + bH * w10 + bV * w01 + bHV * w11;
      const acol = a0 * w00 + aH * w10 + aV * w01 + aHV * w11;
      setPixel(x, y, [r, g, bcol, acol]);
    }
  }

  // write modified pixels back
  ctx.putImageData(new ImageData(out, w, h), 0, 0);

  if (mirror) {
    // replicate original mirror behaviour: tile with alternating flips
    ctx.save();
    // draw horizontal flip to the right half
    ctx.scale(-1, 1);
    ctx.drawImage(canvas, -w, 0, w, h);
    // draw vertical flip to bottom half
    ctx.scale(1, -1);
    ctx.drawImage(canvas, 0, -h, w, h);
    ctx.restore();
  }
}
