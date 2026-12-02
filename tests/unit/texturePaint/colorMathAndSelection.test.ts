import { describe, expect, it } from 'vitest'
import {
  colorDistancePercent,
  hexToRgba,
  hsvToRgb,
  rgbToHsv,
  rgbToLab,
  rgbaToHex
} from '../../../src/renderer/src/texturePaint/lib/colorMath'
import {
  createEmptySelection,
  invertSelection,
  magicWandSelect,
  rectMarqueeSelect,
  selectByColor
} from '../../../src/renderer/src/texturePaint/lib/selectionEngine'

function makeImageData(width: number, height: number, pixels: Array<[number, number, number, number]>): ImageData {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < pixels.length; i++) {
    const [r, g, b, a] = pixels[i]
    data[i * 4] = r
    data[i * 4 + 1] = g
    data[i * 4 + 2] = b
    data[i * 4 + 3] = a
  }
  return { width, height, data, colorSpace: 'srgb' } as ImageData
}

describe('colorMath', () => {
  it('converts hex <-> rgba and rgb <-> hsv accurately', () => {
    expect(hexToRgba('#0e70c0')).toEqual({ r: 14, g: 112, b: 192, a: 255 })
    expect(rgbaToHex(14, 112, 192)).toBe('#0e70c0')

    const hsv = rgbToHsv(255, 128, 0)
    const back = hsvToRgb(hsv.h, hsv.s, hsv.v)
    expect(Math.abs(back.r - 255)).toBeLessThanOrEqual(1)
    expect(Math.abs(back.g - 128)).toBeLessThanOrEqual(1)
    expect(Math.abs(back.b - 0)).toBeLessThanOrEqual(1)
  })

  it('computes 0% distance for exact matches and perceptual CIE Lab Delta-E', () => {
    for (const metric of ['deltaE', 'redmean', 'rgb', 'hsv'] as const) {
      expect(colorDistancePercent(100, 150, 200, 255, 100, 150, 200, 255, metric)).toBe(0)
    }

    const near = colorDistancePercent(200, 40, 40, 255, 210, 45, 45, 255, 'deltaE')
    const far = colorDistancePercent(200, 40, 40, 255, 40, 200, 200, 255, 'deltaE')
    expect(near).toBeGreaterThan(0)
    expect(near).toBeLessThan(10)
    expect(far).toBeGreaterThan(50)

    const [L] = rgbToLab(255, 255, 255)
    expect(L).toBeCloseTo(100, 0)
  })
})

describe('selectionEngine', () => {
  it('selects contiguous regions with magicWandSelect', () => {
    // 3x2 grid:
    // R R B
    // R B R  <- bottom-right R is disconnected from top-left R cluster!
    const R: [number, number, number, number] = [255, 0, 0, 255]
    const B: [number, number, number, number] = [0, 0, 255, 255]
    const img = makeImageData(3, 2, [R, R, B, R, B, R])

    const sel = magicWandSelect(
      img,
      0,
      0,
      { tolerance: 0, metric: 'rgb', op: 'replace', sampleAllLayers: false, antiAlias: false },
      createEmptySelection(3, 2)
    )
    expect(sel.selectedCount).toBe(3)
    expect(sel.mask![0]).toBe(255)
    expect(sel.mask![1]).toBe(255)
    expect(sel.mask![3]).toBe(255)
    expect(sel.mask![5]).toBe(0) // disconnected red pixel NOT selected
  })

  it('selects exact vs ranged colors globally with selectByColor', () => {
    const R1: [number, number, number, number] = [220, 30, 30, 255]
    const R2: [number, number, number, number] = [230, 38, 35, 255] // close red
    const B: [number, number, number, number] = [20, 40, 220, 255]
    const img = makeImageData(3, 1, [R1, R2, B])

    // Exact 0%: only R1
    const exact = selectByColor(
      img,
      { r: 220, g: 30, b: 30, a: 255 },
      { tolerance: 0, metric: 'deltaE', op: 'replace', sampleAllLayers: false, antiAlias: false },
      createEmptySelection(3, 1)
    )
    expect(exact.selectedCount).toBe(1)

    // Ranged 12%: both R1 and R2, not B
    const ranged = selectByColor(
      img,
      { r: 220, g: 30, b: 30, a: 255 },
      { tolerance: 12, metric: 'deltaE', op: 'replace', sampleAllLayers: false, antiAlias: false },
      createEmptySelection(3, 1)
    )
    expect(ranged.selectedCount).toBe(2)
    expect(ranged.mask![0]).toBe(255)
    expect(ranged.mask![1]).toBe(255)
    expect(ranged.mask![2]).toBe(0)
  })

  it('supports marquee selection and inversion', () => {
    const sel = rectMarqueeSelect(4, 4, 1, 1, 2, 2, 'replace', createEmptySelection(4, 4))
    expect(sel.selectedCount).toBe(4)
    const inv = invertSelection(sel)
    expect(inv.selectedCount).toBe(12)
  })
})
