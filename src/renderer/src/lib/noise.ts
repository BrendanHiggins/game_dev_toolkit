// Lightweight noise utilities
export interface Layer {
  id: number;
  name: string;
  type: string;
  blend: string;
  scale: number;
  thresh: number;
  detail: number;
  color: string;
  alpha: number;
  active: boolean;
  collapsed?: boolean;
  colorOpen?: boolean;
}

// Minimal seeded pseudo-noise fallback (deterministic and lightweight)
export function seededNoise2D(x: number, y: number, seed = 0): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + seed * 12.9898) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

export function getNoiseValue(
  x: number,
  y: number,
  layer: Layer,
  w: number,
  h: number,
  seed = 0,
  simplex: any = null,
): number {
  const freq = layer.scale / 200;
  const nx = x * freq;
  const ny = y * freq;

  if (layer.type === "static") return Math.random() * 2 - 1;
  if (layer.type === "simplex") {
    if (simplex && typeof simplex.noise2D === "function") return simplex.noise2D(nx, ny);
    return seededNoise2D(nx, ny, seed);
  }

  if (layer.type === "musgrave") {
    let total = 0;
    let amplitude = 1;
    let maxAmp = 0;
    let frequency = 1;
    for (let i = 0; i < layer.detail; i++) {
      const v =
        simplex && simplex.noise2D
          ? simplex.noise2D(nx * frequency, ny * frequency)
          : seededNoise2D(nx * frequency, ny * frequency, seed);
      total += v * amplitude;
      maxAmp += amplitude;
      amplitude *= 0.5;
      frequency *= 2;
    }
    return maxAmp > 0 ? total / maxAmp : 0;
  }

  if (layer.type === "cellular" || layer.type === "voronoi") {
    const cellSize = Math.max(1, (w / Math.max(1, layer.scale)) * 4);
    const px = x / cellSize;
    const py = y / cellSize;
    const ix = Math.floor(px);
    const iy = Math.floor(py);
    let minDist = Infinity;
    let cellIdVal = 0;
    for (let yoff = -1; yoff <= 1; yoff++) {
      for (let xoff = -1; xoff <= 1; xoff++) {
        const cellX = ix + xoff;
        const cellY = iy + yoff;
        const hashX =
          simplex && simplex.noise2D
            ? simplex.noise2D(cellX * 12.3, cellY * 4.5)
            : seededNoise2D(cellX * 12.3, cellY * 4.5, seed);
        const hashY =
          simplex && simplex.noise2D
            ? simplex.noise2D(cellX * 91.1, cellY * 66.6)
            : seededNoise2D(cellX * 91.1, cellY * 66.6, seed);
        const pX = 0.5 + 0.5 * hashX;
        const pY = 0.5 + 0.5 * hashY;
        const vecX = xoff + pX - (px - ix);
        const vecY = yoff + pY - (py - iy);
        const d = Math.sqrt(vecX * vecX + vecY * vecY);
        if (d < minDist) {
          minDist = d;
          cellIdVal = Math.abs(Math.floor(hashX * 10));
        }
      }
    }
    if (layer.type === "cellular") return (1.0 - Math.min(1, minDist)) * 2 - 1;
    return cellIdVal;
  }

  return 0;
}

export function generateLayerTexture(
  layer: Layer,
  w: number,
  h: number,
  seed = 0,
  simplex: any = null,
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const cctx = c.getContext("2d");
  if (!cctx) return c;
  const imgData = cctx.createImageData(w, h);
  const data = imgData.data;

  if (layer.type === "flat") {
    const hex = layer.color || "#000000";
    const r = parseInt(hex.slice(1, 3), 16) || 0;
    const g = parseInt(hex.slice(3, 5), 16) || 0;
    const b = parseInt(hex.slice(5, 7), 16) || 0;
    for (let i = 0; i < data.length; i += 4) {
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  } else {
    const hex = layer.color || "#FFFFFF";
    const r = parseInt(hex.slice(1, 3), 16) || 255;
    const g = parseInt(hex.slice(3, 5), 16) || 255;
    const b = parseInt(hex.slice(5, 7), 16) || 255;
    const contrast = 1 + layer.thresh / 100;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const val = getNoiseValue(x, y, layer, w, h, seed, simplex);
        let nVal = (val + 1) / 2;
        nVal = (nVal - 0.5) * contrast + 0.5;
        nVal = Math.max(0, Math.min(1, nVal));
        const idx = (y * w + x) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = Math.floor(nVal * 255);
      }
    }
  }

  cctx.putImageData(imgData, 0, 0);
  return c;
}

export function renderComposition(
  layers: Layer[],
  size = 512,
  seed = 0,
  simplex: any = null,
): HTMLCanvasElement {
  const w = size;
  const h = size;
  const renderCanvas = document.createElement("canvas");
  renderCanvas.width = w;
  renderCanvas.height = h;
  const rctx = renderCanvas.getContext("2d");
  if (!rctx) return renderCanvas;
  rctx.clearRect(0, 0, w, h);

  layers.forEach((layer) => {
    if (!layer.active || layer.alpha === 0) return;
    const layerTex = generateLayerTexture(layer, w, h, seed, simplex);
    rctx.globalCompositeOperation = layer.blend as GlobalCompositeOperation;
    rctx.globalAlpha = layer.alpha / 100;
    rctx.drawImage(layerTex, 0, 0);
  });

  rctx.globalCompositeOperation = "source-over";
  rctx.globalAlpha = 1.0;
  return renderCanvas;
}
