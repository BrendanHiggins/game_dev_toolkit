/**
 * 3D LUT & HALD color grading algorithms for LUT Ripper & LUT Studio.
 */

export interface ColorGradeSettings {
  exposure: number; // -2.0 to +2.0 EV
  brightness: number; // -100 to +100
  contrast: number; // 0 to 200 (%)
  saturation: number; // 0 to 200 (%)
  gamma: number; // 0.2 to 2.5
  hue: number; // -180 to +180 deg
  shadowsTint: { r: number; g: number; b: number }; // -100 to 100
  midtonesTint: { r: number; g: number; b: number }; // -100 to 100
  highlightsTint: { r: number; g: number; b: number }; // -100 to 100
  colorBalance: { cyanRed: number; magentaGreen: number; yellowBlue: number }; // -100 to 100
}

export const DEFAULT_GRADE_SETTINGS: ColorGradeSettings = {
  exposure: 0,
  brightness: 0,
  contrast: 100,
  saturation: 100,
  gamma: 1.0,
  hue: 0,
  shadowsTint: { r: 0, g: 0, b: 0 },
  midtonesTint: { r: 0, g: 0, b: 0 },
  highlightsTint: { r: 0, g: 0, b: 0 },
  colorBalance: { cyanRed: 0, magentaGreen: 0, yellowBlue: 0 },
};

export interface Lut3D {
  size: number;
  // data layout: data[r + g * size + b * size * size] = [outR, outG, outB] in 0..1
  data: Float32Array; // length: size * size * size * 3
}

/**
 * Creates an identity 3D LUT of dimension size x size x size.
 */
export function createIdentityLut3D(size = 33): Lut3D {
  const s = Math.max(1, size);
  const count = s * s * s;
  const data = new Float32Array(count * 3);
  const maxIdx = Math.max(1, s - 1);
  let idx = 0;
  for (let b = 0; b < s; b++) {
    const bv = b / maxIdx;
    for (let g = 0; g < s; g++) {
      const gv = g / maxIdx;
      for (let r = 0; r < s; r++) {
        const rv = r / maxIdx;
        data[idx++] = rv;
        data[idx++] = gv;
        data[idx++] = bv;
      }
    }
  }
  return { size: s, data };
}

/**
 * Evaluates a single RGB color through the color grade parameters.
 * Inputs: r, g, b in [0, 255]
 * Returns [r, g, b] in [0, 255]
 */
export function gradePixel(
  r: number,
  g: number,
  b: number,
  settings: ColorGradeSettings,
): [number, number, number] {
  // Normalize to 0..1
  let rn = r / 255;
  let gn = g / 255;
  let bn = b / 255;

  // 1. Exposure (EV scale = 2^EV)
  if (settings.exposure !== 0) {
    const evMul = Math.pow(2, settings.exposure);
    rn *= evMul;
    gn *= evMul;
    bn *= evMul;
  }

  // 2. Brightness offset
  if (settings.brightness !== 0) {
    const bOffset = settings.brightness / 100;
    rn += bOffset;
    gn += bOffset;
    bn += bOffset;
  }

  // 3. Contrast around pivot 0.5
  if (settings.contrast !== 100) {
    const cScale = settings.contrast / 100;
    rn = (rn - 0.5) * cScale + 0.5;
    gn = (gn - 0.5) * cScale + 0.5;
    bn = (bn - 0.5) * cScale + 0.5;
  }

  // 4. Gamma correction
  if (settings.gamma !== 1.0 && settings.gamma > 0.01) {
    const invGamma = 1 / settings.gamma;
    rn = rn > 0 ? Math.pow(Math.max(0, rn), invGamma) : 0;
    gn = gn > 0 ? Math.pow(Math.max(0, gn), invGamma) : 0;
    bn = bn > 0 ? Math.pow(Math.max(0, bn), invGamma) : 0;
  }

  // Clamp intermediate
  rn = Math.max(0, Math.min(1, rn));
  gn = Math.max(0, Math.min(1, gn));
  bn = Math.max(0, Math.min(1, bn));

  // 5. Saturation & Hue Rotation via Luminance
  const luma = 0.2126 * rn + 0.7152 * gn + 0.0722 * bn;

  if (settings.saturation !== 100) {
    const sScale = settings.saturation / 100;
    rn = luma + (rn - luma) * sScale;
    gn = luma + (gn - luma) * sScale;
    bn = luma + (bn - luma) * sScale;
  }

  // Hue rotation if non-zero
  if (settings.hue !== 0) {
    const rad = (settings.hue * Math.PI) / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);

    // Standard RGB hue rotation matrix
    const rOut =
      rn * (0.213 + cosA * 0.787 - sinA * 0.213) +
      gn * (0.715 - cosA * 0.715 - sinA * 0.715) +
      bn * (0.072 - cosA * 0.072 + sinA * 0.928);
    const gOut =
      rn * (0.213 - cosA * 0.213 + sinA * 0.143) +
      gn * (0.715 + cosA * 0.285 + sinA * 0.14) +
      bn * (0.072 - cosA * 0.072 - sinA * 0.283);
    const bOut =
      rn * (0.213 - cosA * 0.213 - sinA * 0.787) +
      gn * (0.715 - cosA * 0.715 + sinA * 0.715) +
      bn * (0.072 + cosA * 0.928 + sinA * 0.072);

    rn = rOut;
    gn = gOut;
    bn = bOut;
  }

  // 6. Split Toning: Shadows, Midtones, Highlights
  // Weights based on luminance
  const shadowWeight = Math.max(0, 1 - luma * 2);
  const highlightWeight = Math.max(0, (luma - 0.5) * 2);
  const midtoneWeight = Math.max(0, 1 - Math.abs(luma - 0.5) * 2);

  rn +=
    (settings.shadowsTint.r / 255) * shadowWeight * 0.5 +
    (settings.midtonesTint.r / 255) * midtoneWeight * 0.5 +
    (settings.highlightsTint.r / 255) * highlightWeight * 0.5;
  gn +=
    (settings.shadowsTint.g / 255) * shadowWeight * 0.5 +
    (settings.midtonesTint.g / 255) * midtoneWeight * 0.5 +
    (settings.highlightsTint.g / 255) * highlightWeight * 0.5;
  bn +=
    (settings.shadowsTint.b / 255) * shadowWeight * 0.5 +
    (settings.midtonesTint.b / 255) * midtoneWeight * 0.5 +
    (settings.highlightsTint.b / 255) * highlightWeight * 0.5;

  // 7. Color balance (Cyan-Red, Magenta-Green, Yellow-Blue)
  rn += (settings.colorBalance.cyanRed / 200) * 0.5;
  gn += (settings.colorBalance.magentaGreen / 200) * 0.5;
  bn += (settings.colorBalance.yellowBlue / 200) * 0.5;

  return [
    Math.max(0, Math.min(255, Math.round(rn * 255))),
    Math.max(0, Math.min(255, Math.round(gn * 255))),
    Math.max(0, Math.min(255, Math.round(bn * 255))),
  ];
}

/**
 * Builds a 3D LUT from ColorGradeSettings.
 */
export function buildLutFromSettings(settings: ColorGradeSettings, size = 33): Lut3D {
  const s = Math.max(1, size);
  const count = s * s * s;
  const data = new Float32Array(count * 3);
  const maxIdx = Math.max(1, s - 1);
  let idx = 0;

  for (let b = 0; b < s; b++) {
    const b255 = (b / maxIdx) * 255;
    for (let g = 0; g < s; g++) {
      const g255 = (g / maxIdx) * 255;
      for (let r = 0; r < s; r++) {
        const r255 = (r / maxIdx) * 255;
        const [gr, gg, gb] = gradePixel(r255, g255, b255, settings);
        data[idx++] = gr / 255;
        data[idx++] = gg / 255;
        data[idx++] = gb / 255;
      }
    }
  }

  return { size: s, data };
}

/**
 * Exports 3D LUT to standard Adobe / DaVinci Resolve .cube format text.
 */
export function exportToCube(lut: Lut3D, title = 'ColorGrade_LUT'): string {
  const lines: string[] = [];
  lines.push(`# Created with Game Dev Grab Bag Tools LUT Studio`);
  lines.push(`TITLE "${title}"`);
  lines.push(`LUT_3D_SIZE ${lut.size}`);
  lines.push(`DOMAIN_MIN 0.0 0.0 0.0`);
  lines.push(`DOMAIN_MAX 1.0 1.0 1.0`);
  lines.push('');

  const len = lut.size * lut.size * lut.size * 3;
  for (let i = 0; i < len; i += 3) {
    const r = lut.data[i].toFixed(6);
    const g = lut.data[i + 1].toFixed(6);
    const b = lut.data[i + 2].toFixed(6);
    lines.push(`${r} ${g} ${b}`);
  }

  return lines.join('\n');
}

/**
 * Renders a standard HALD image onto a canvas.
 * HALD 8 = 512x512 pixels (64x64x64 color cube, 8x8 tiles of 64x64 pixels)
 * HALD 4 = 64x64 pixels (16x16x16 color cube, 4x4 tiles of 16x16 pixels)
 */
export function drawHaldCanvas(
  canvas: HTMLCanvasElement,
  level = 8,
  gradeFn?: (r: number, g: number, b: number) => [number, number, number],
): void {
  const tileSize = level * level; // 64 for level 8, 16 for level 4
  const imageDim = tileSize * level; // 512 for level 8, 64 for level 4
  canvas.width = imageDim;
  canvas.height = imageDim;

  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(imageDim, imageDim);
  const data = imgData.data;

  const cubeSize = tileSize; // colors per channel
  const maxVal = cubeSize - 1;

  for (let ty = 0; ty < level; ty++) {
    for (let tx = 0; tx < level; tx++) {
      const bIndex = ty * level + tx;
      const bVal = (bIndex / maxVal) * 255;

      for (let py = 0; py < tileSize; py++) {
        const gVal = (py / maxVal) * 255;
        const yCoord = ty * tileSize + py;

        for (let px = 0; px < tileSize; px++) {
          const rVal = (px / maxVal) * 255;
          const xCoord = tx * tileSize + px;

          let outR = rVal;
          let outG = gVal;
          let outB = bVal;

          if (gradeFn) {
            [outR, outG, outB] = gradeFn(rVal, gVal, bVal);
          }

          const pIdx = (yCoord * imageDim + xCoord) * 4;
          data[pIdx] = Math.round(outR);
          data[pIdx + 1] = Math.round(outG);
          data[pIdx + 2] = Math.round(outB);
          data[pIdx + 3] = 255;
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Extracts a 3D LUT from a graded HALD image.
 */
export function extractLutFromHald(
  haldCanvas: HTMLCanvasElement,
  level = 8,
  targetLutSize = 33,
): Lut3D {
  const tileSize = level * level;
  const imageDim = tileSize * level;
  const ctx = haldCanvas.getContext('2d')!;
  const imgData = ctx.getImageData(0, 0, imageDim, imageDim).data;

  // We can sample the hald image to fill targetLutSize
  const count = targetLutSize * targetLutSize * targetLutSize;
  const data = new Float32Array(count * 3);
  let idx = 0;

  const maxVal = tileSize - 1;

  for (let b = 0; b < targetLutSize; b++) {
    const bNorm = b / (targetLutSize - 1);
    const bIndex = Math.min(maxVal, Math.round(bNorm * maxVal));
    const tx = bIndex % level;
    const ty = Math.floor(bIndex / level);

    for (let g = 0; g < targetLutSize; g++) {
      const gNorm = g / (targetLutSize - 1);
      const py = Math.min(maxVal, Math.round(gNorm * maxVal));
      const yCoord = ty * tileSize + py;

      for (let r = 0; r < targetLutSize; r++) {
        const rNorm = r / (targetLutSize - 1);
        const px = Math.min(maxVal, Math.round(rNorm * maxVal));
        const xCoord = tx * tileSize + px;

        const pIdx = (yCoord * imageDim + xCoord) * 4;
        data[idx++] = imgData[pIdx] / 255;
        data[idx++] = imgData[pIdx + 1] / 255;
        data[idx++] = imgData[pIdx + 2] / 255;
      }
    }
  }

  return { size: targetLutSize, data };
}

/**
 * Extracts a 3D LUT from Before and After image pairs (LUT Ripper).
 * Pairs must have matching dimensions.
 */
export function extractLutFromImagePair(
  beforeData: ImageData,
  afterData: ImageData,
  lutSize = 17,
): Lut3D {
  const w = beforeData.width;
  const h = beforeData.height;
  const totalPixels = w * h;

  // Collect sampled color points from image pair
  // Downsample if huge to stay performant
  const step = Math.max(1, Math.floor(totalPixels / 20000));
  const samples: { inR: number; inG: number; inB: number; outR: number; outG: number; outB: number }[] = [];

  for (let i = 0; i < totalPixels; i += step) {
    const idx = i * 4;
    // Skip fully transparent pixels
    if (beforeData.data[idx + 3] < 128 || afterData.data[idx + 3] < 128) continue;

    samples.push({
      inR: beforeData.data[idx] / 255,
      inG: beforeData.data[idx + 1] / 255,
      inB: beforeData.data[idx + 2] / 255,
      outR: afterData.data[idx] / 255,
      outG: afterData.data[idx + 1] / 255,
      outB: afterData.data[idx + 2] / 255,
    });
  }

  const s = Math.max(1, lutSize);
  const count = s * s * s;
  const data = new Float32Array(count * 3);
  const maxIdx = Math.max(1, s - 1);
  let outIdx = 0;

  // For each lattice vertex in the 3D LUT, find nearest neighbors with inverse distance weighting
  for (let b = 0; b < s; b++) {
    const targetB = b / maxIdx;
    for (let g = 0; g < s; g++) {
      const targetG = g / maxIdx;
      for (let r = 0; r < s; r++) {
        const targetR = r / maxIdx;

        if (samples.length === 0) {
          data[outIdx++] = targetR;
          data[outIdx++] = targetG;
          data[outIdx++] = targetB;
          continue;
        }

        // Find k nearest neighbors
        let bestDist = Infinity;
        let bestSample = samples[0];

        // Inverse distance weighting on top 4 neighbors
        let sumW = 0;
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;

        for (let s = 0; s < samples.length; s++) {
          const smp = samples[s];
          const dr = smp.inR - targetR;
          const dg = smp.inG - targetG;
          const db = smp.inB - targetB;
          const distSq = dr * dr + dg * dg + db * db;

          if (distSq < bestDist) {
            bestDist = distSq;
            bestSample = smp;
          }

          if (distSq < 0.04) { // within radius
            const w = 1 / (distSq + 0.0001);
            sumW += w;
            sumR += smp.outR * w;
            sumG += smp.outG * w;
            sumB += smp.outB * w;
          }
        }

        if (sumW > 0) {
          data[outIdx++] = Math.max(0, Math.min(1, sumR / sumW));
          data[outIdx++] = Math.max(0, Math.min(1, sumG / sumW));
          data[outIdx++] = Math.max(0, Math.min(1, sumB / sumW));
        } else {
          // If no close samples, blend best sample's delta with target
          const deltaR = bestSample.outR - bestSample.inR;
          const deltaG = bestSample.outG - bestSample.inG;
          const deltaB = bestSample.outB - bestSample.inB;
          const falloff = Math.exp(-Math.sqrt(bestDist) * 3);

          data[outIdx++] = Math.max(0, Math.min(1, targetR + deltaR * falloff));
          data[outIdx++] = Math.max(0, Math.min(1, targetG + deltaG * falloff));
          data[outIdx++] = Math.max(0, Math.min(1, targetB + deltaB * falloff));
        }
      }
    }
  }

  return { size: s, data };
}

/**
 * Trilinear lookup in 3D LUT.
 */
export function sampleLut3D(lut: Lut3D, r: number, g: number, b: number): [number, number, number] {
  const s = Math.max(1, lut.size);
  const maxIdx = Math.max(1, s - 1);

  const rf = Math.max(0, Math.min(1, r / 255)) * maxIdx;
  const gf = Math.max(0, Math.min(1, g / 255)) * maxIdx;
  const bf = Math.max(0, Math.min(1, b / 255)) * maxIdx;

  const r0 = Math.floor(rf);
  const r1 = Math.min(maxIdx, r0 + 1);
  const g0 = Math.floor(gf);
  const g1 = Math.min(maxIdx, g0 + 1);
  const b0 = Math.floor(bf);
  const b1 = Math.min(maxIdx, b0 + 1);

  const fr = rf - r0;
  const fg = gf - g0;
  const fb = bf - b0;

  const getEntry = (ri: number, gi: number, bi: number) => {
    const idx = (bi * s * s + gi * s + ri) * 3;
    return [lut.data[idx], lut.data[idx + 1], lut.data[idx + 2]];
  };

  const c000 = getEntry(r0, g0, b0);
  const c100 = getEntry(r1, g0, b0);
  const c010 = getEntry(r0, g1, b0);
  const c110 = getEntry(r1, g1, b0);
  const c001 = getEntry(r0, g0, b1);
  const c101 = getEntry(r1, g0, b1);
  const c011 = getEntry(r0, g1, b1);
  const c111 = getEntry(r1, g1, b1);

  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

  const c00 = [lerp(c000[0], c100[0], fr), lerp(c000[1], c100[1], fr), lerp(c000[2], c100[2], fr)];
  const c10 = [lerp(c010[0], c110[0], fr), lerp(c010[1], c110[1], fr), lerp(c010[2], c110[2], fr)];
  const c01 = [lerp(c001[0], c101[0], fr), lerp(c001[1], c101[1], fr), lerp(c001[2], c101[2], fr)];
  const c11 = [lerp(c011[0], c111[0], fr), lerp(c011[1], c111[1], fr), lerp(c011[2], c111[2], fr)];

  const c0 = [lerp(c00[0], c10[0], fg), lerp(c00[1], c10[1], fg), lerp(c00[2], c10[2], fg)];
  const c1 = [lerp(c01[0], c11[0], fg), lerp(c01[1], c11[1], fg), lerp(c01[2], c11[2], fg)];

  return [
    Math.round(lerp(c0[0], c1[0], fb) * 255),
    Math.round(lerp(c0[1], c1[1], fb) * 255),
    Math.round(lerp(c0[2], c1[2], fb) * 255),
  ];
}

/**
 * Parses an Adobe .cube 3D LUT file string into a Lut3D object.
 */
export function parseCubeLut(cubeText: string): Lut3D {
  const lines = cubeText.split(/\r?\n/);
  let size = 0;
  const values: number[] = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw || raw.startsWith('#')) continue;
    const upper = raw.toUpperCase();
    if (
      upper.startsWith('TITLE') ||
      upper.startsWith('DOMAIN_MIN') ||
      upper.startsWith('DOMAIN_MAX')
    ) {
      continue;
    }
    if (upper.startsWith('LUT_3D_SIZE')) {
      const parts = raw.split(/\s+/);
      size = parseInt(parts[1] ?? '', 10) || 0;
      continue;
    }
    if (upper.startsWith('LUT_1D_SIZE')) {
      throw new Error('Only 3D .cube LUTs (LUT_3D_SIZE) are supported.');
    }

    const parts = raw.split(/\s+/);
    if (parts.length >= 3) {
      const r = parseFloat(parts[0]);
      const g = parseFloat(parts[1]);
      const b = parseFloat(parts[2]);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        values.push(
          Math.max(0, Math.min(1, r)),
          Math.max(0, Math.min(1, g)),
          Math.max(0, Math.min(1, b)),
        );
      }
    }
  }

  if (size <= 0) {
    throw new Error('Missing LUT_3D_SIZE header in .cube file.');
  }
  const expected = size * size * size * 3;
  if (values.length !== expected) {
    throw new Error(
      `Invalid .cube LUT data length: expected ${expected} floats for size ${size}, got ${values.length}.`,
    );
  }

  return { size, data: new Float32Array(values) };
}
