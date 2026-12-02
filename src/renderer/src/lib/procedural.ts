/**
 * Procedural math and drawing helpers for Skybox generation.
 */

export function seededRandom(seed: number) {
  let a = Math.floor(seed) | 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createNoise(seed: number): Float32Array {
  const rng = seededRandom(seed);
  const arr = new Float32Array(256 * 256);
  for (let i = 0; i < arr.length; i++) arr[i] = rng();
  return arr;
}

export function getNoise(x: number, y: number, noiseData: Float32Array): number {
  x = ((x % 256) + 256) % 256;
  y = ((y % 256) + 256) % 256;
  const x1 = Math.floor(x);
  const y1 = Math.floor(y);
  const x2 = (x1 + 1) % 256;
  const y2 = (y1 + 1) % 256;
  const fx = x - x1;
  const fy = y - y1;
  const tX = fx * fx * (3 - 2 * fx);
  const tY = fy * fy * (3 - 2 * fy);
  const i1 = noiseData[y1 * 256 + x1] * (1 - tX) + noiseData[y1 * 256 + x2] * tX;
  const i2 = noiseData[y2 * 256 + x1] * (1 - tX) + noiseData[y2 * 256 + x2] * tX;
  return i1 * (1 - tY) + i2 * tY;
}

export function getFBm(
  x: number,
  y: number,
  octaves: number,
  persistence: number,
  noiseData: Float32Array,
): number {
  let value = 0;
  let amplitude = 1.0;
  let frequency = 1.0;
  let max = 0.0;
  for (let i = 0; i < octaves; i++) {
    value += getNoise(x * frequency, y * frequency, noiseData) * amplitude;
    max += amplitude;
    amplitude *= persistence;
    frequency *= 2.0;
  }
  return max > 0 ? value / max : 0;
}

export function generateWorley(width: number, height: number, cellSize: number, seed: number): Float32Array {
  const rng = seededRandom(seed);
  const cols = Math.ceil(width / cellSize);
  const rows = Math.ceil(height / cellSize);
  const points: { x: number; y: number }[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      points.push({ x: ((c + rng()) * cellSize) % width, y: ((r + rng()) * cellSize) % height });
    }
  }
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let minD = Infinity;
      for (let p = 0; p < points.length; p++) {
        let dx = Math.abs(x - points[p].x);
        let dy = Math.abs(y - points[p].y);
        dx = Math.min(dx, width - dx);
        dy = Math.min(dy, height - dy);
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < minD) minD = d;
      }
      out[y * width + x] = minD;
    }
  }
  return out;
}

export function drawLensFlare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  intensity: number,
  color: string,
): void {
  const prevComp = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = intensity;
  const g = ctx.createRadialGradient(x, y, 0, x, y, size * 1.5);
  g.addColorStop(0, color);
  g.addColorStop(1, "transparent");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, size * 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = prevComp;
  ctx.globalAlpha = 1.0;
}

export const srgbToLinear = (c: number): number =>
  (c /= 255) <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

export const linearToSrgb = (l: number): number =>
  Math.max(
    0,
    Math.min(255, Math.round(l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055)),
  );

/**
 * Linear Congruential Generator (LCG) PRNG used for deterministic splatter synthesis.
 */
export function createSplatterRNG(seed: number): () => number {
  let state = seed >>> 0;
  return function () {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
