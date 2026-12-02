import type { ColorMetric, HSV, RGBA } from './types'

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}

export function hexToRgba(hex: string, alpha = 255): RGBA {
  const clean = hex.replace('#', '').trim()
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16)
    const g = parseInt(clean[1] + clean[1], 16)
    const b = parseInt(clean[2] + clean[2], 16)
    return { r: isNaN(r) ? 0 : r, g: isNaN(g) ? 0 : g, b: isNaN(b) ? 0 : b, a: alpha }
  }
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return {
    r: isNaN(r) ? 0 : r,
    g: isNaN(g) ? 0 : g,
    b: isNaN(b) ? 0 : b,
    a: alpha
  }
}

export function rgbaToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

export function rgbToHsv(r: number, g: number, b: number): HSV {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const d = max - min

  let h = 0
  if (d !== 0) {
    if (max === rn) {
      h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60
    } else if (max === gn) {
      h = ((bn - rn) / d + 2) * 60
    } else {
      h = ((rn - gn) / d + 4) * 60
    }
  }
  const s = max === 0 ? 0 : (d / max) * 100
  const v = max * 100
  return { h, s, v }
}

export function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const hn = ((h % 360) + 360) % 360
  const sn = clamp(s, 0, 100) / 100
  const vn = clamp(v, 0, 100) / 100

  const c = vn * sn
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1))
  const m = vn - c

  let r = 0
  let g = 0
  let b = 0
  if (hn < 60) {
    r = c
    g = x
  } else if (hn < 120) {
    r = x
    g = c
  } else if (hn < 180) {
    g = c
    b = x
  } else if (hn < 240) {
    g = x
    b = c
  } else if (hn < 300) {
    r = x
    b = c
  } else {
    r = c
    b = x
  }

  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255)
  }
}

/** Convert sRGB (0..255) to CIE Lab (D65) */
export function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  let rn = r / 255
  let gn = g / 255
  let bn = b / 255

  rn = rn > 0.04045 ? Math.pow((rn + 0.055) / 1.055, 2.4) : rn / 12.92
  gn = gn > 0.04045 ? Math.pow((gn + 0.055) / 1.055, 2.4) : gn / 12.92
  bn = bn > 0.04045 ? Math.pow((bn + 0.055) / 1.055, 2.4) : bn / 12.92

  // D65 reference white
  const x = (rn * 0.4124564 + gn * 0.3575761 + bn * 0.1804375) / 0.95047
  const y = (rn * 0.2126729 + gn * 0.7151522 + bn * 0.072175) / 1.0
  const z = (rn * 0.0193339 + gn * 0.119192 + bn * 0.9503041) / 1.08883

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const fx = f(x)
  const fy = f(y)
  const fz = f(z)

  const L = 116 * fy - 16
  const a = 500 * (fx - fy)
  const bLab = 200 * (fy - fz)
  return [L, a, bLab]
}

const MAX_RGB_DIST = Math.sqrt(3 * 255 * 255) // ~441.67
const MAX_REDMEAN_DIST = Math.sqrt(3 * 255 * 255 + 4 * 255 * 255 + 2 * 255 * 255) // 765

/**
 * Computes perceptual or mathematical color distance normalized to [0..100]%.
 * 0% means an exact match.
 */
export function colorDistancePercent(
  r1: number,
  g1: number,
  b1: number,
  a1: number,
  r2: number,
  g2: number,
  b2: number,
  a2: number,
  metric: ColorMetric,
  targetLab?: [number, number, number]
): number {
  // Handle transparency cleanly:
  // If target pixel is transparent (a1 === 0), distance is based solely on alpha.
  if (a1 === 0) {
    return (a2 / 255) * 100
  }
  // If candidate pixel is completely transparent while target is opaque, treat as max distance
  if (a2 === 0) {
    return 100
  }

  // Exact match fast path
  if (r1 === r2 && g1 === g2 && b1 === b2 && a1 === a2) {
    return 0
  }

  let colorPct = 0
  if (metric === 'rgb') {
    const dr = r1 - r2
    const dg = g1 - g2
    const db = b1 - b2
    colorPct = (Math.sqrt(dr * dr + dg * dg + db * db) / MAX_RGB_DIST) * 100
  } else if (metric === 'redmean') {
    const rMean = (r1 + r2) * 0.5
    const dr = r1 - r2
    const dg = g1 - g2
    const db = b1 - b2
    const wR = 2 + rMean / 256
    const wG = 4
    const wB = 2 + (255 - rMean) / 256
    colorPct = (Math.sqrt(wR * dr * dr + wG * dg * dg + wB * db * db) / MAX_REDMEAN_DIST) * 100
  } else if (metric === 'hsv') {
    const hsv1 = rgbToHsv(r1, g1, b1)
    const hsv2 = rgbToHsv(r2, g2, b2)
    // Cylindrical hue difference weighted by saturation
    let dh = Math.abs(hsv1.h - hsv2.h)
    if (dh > 180) dh = 360 - dh
    const avgSat = ((hsv1.s + hsv2.s) * 0.5) / 100
    const dhNorm = (dh / 180) * avgSat
    const dsNorm = Math.abs(hsv1.s - hsv2.s) / 100
    const dvNorm = Math.abs(hsv1.v - hsv2.v) / 100
    colorPct = (Math.sqrt(dhNorm * dhNorm + dsNorm * dsNorm + dvNorm * dvNorm) / Math.sqrt(3)) * 100
  } else {
    // CIE76 Delta-E (Lab)
    const [L1, A1, B1] = targetLab ?? rgbToLab(r1, g1, b1)
    const [L2, A2, B2] = rgbToLab(r2, g2, b2)
    const dL = L1 - L2
    const dA = A1 - A2
    const dB = B1 - B2
    const deltaE = Math.sqrt(dL * dL + dA * dA + dB * dB)
    // ΔE of 100 corresponds to full black-to-white lightness span; clamp to 100%
    colorPct = Math.min(100, deltaE)
  }

  // Factor in alpha difference so semi-transparent pixels respect tolerance
  const alphaPct = (Math.abs(a1 - a2) / 255) * 100
  return Math.min(100, Math.max(colorPct, alphaPct))
}
