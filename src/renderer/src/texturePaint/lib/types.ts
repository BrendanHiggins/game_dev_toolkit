export type ToolId =
  | 'brush'
  | 'eraser'
  | 'fill'
  | 'eyedropper'
  | 'magicWand'
  | 'colorSelect'
  | 'marquee'
  | 'pan'

export type BlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion'
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity'

export const BLEND_MODES: Array<{ value: BlendMode; label: string }> = [
  { value: 'source-over', label: 'Normal' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'darken', label: 'Darken' },
  { value: 'lighten', label: 'Lighten' },
  { value: 'color-dodge', label: 'Color Dodge' },
  { value: 'color-burn', label: 'Color Burn' },
  { value: 'hard-light', label: 'Hard Light' },
  { value: 'soft-light', label: 'Soft Light' },
  { value: 'difference', label: 'Difference' },
  { value: 'exclusion', label: 'Exclusion' },
  { value: 'hue', label: 'Hue' },
  { value: 'saturation', label: 'Saturation' },
  { value: 'color', label: 'Color' },
  { value: 'luminosity', label: 'Luminosity' }
]

export type ColorMetric = 'deltaE' | 'redmean' | 'rgb' | 'hsv'

export const COLOR_METRICS: Array<{ value: ColorMetric; label: string; desc: string }> = [
  { value: 'deltaE', label: 'CIE Lab (ΔE)', desc: 'Perceptual human-vision color distance' },
  { value: 'redmean', label: 'Redmean RGB', desc: 'Weighted perceptual RGB distance' },
  { value: 'rgb', label: 'Euclidean RGB', desc: 'Exact 3D RGB cube distance' },
  { value: 'hsv', label: 'HSV Cylindrical', desc: 'Hue, saturation & value distance' }
]

export type SelectionOp = 'replace' | 'add' | 'subtract' | 'intersect'

export type PaintSource = 'color' | 'texture'

export type FillScope = 'contiguous' | 'layer'

export interface RGBA {
  r: number
  g: number
  b: number
  a: number
}

export interface HSV {
  h: number // 0..360
  s: number // 0..100
  v: number // 0..100
}

export interface BrushTip {
  id: string
  name: string
  packName: string
  source: 'builtin' | 'abr'
  kind: 'procedural' | 'sampled'
  proceduralShape?: 'soft-round' | 'hard-round' | 'pixel' | 'square' | 'chalk' | 'splatter' | 'calligraphy'
  width: number
  height: number
  /** Single-channel alpha mask (0..255) for sampled ABR brushes */
  alphaMask?: Uint8ClampedArray
  /** Cached preview data URL for the Brush Library UI */
  thumbnailUrl: string
  /** Default spacing fraction (0.05..2.0) */
  defaultSpacing: number
}

export type RandomTrigger = 'dab' | 'stroke'
export type RandomPresetId = 'off' | 'min' | 'normal' | 'max' | 'ultra' | 'custom'

export interface RandomParamConfig {
  enabled: boolean
  locked: boolean
  min: number
  max: number
}

export interface BrushRandomizer {
  enabled: boolean
  preset: RandomPresetId
  trigger: RandomTrigger
  size: RandomParamConfig // % of base size (10..250)
  opacity: RandomParamConfig // % (1..100)
  flow: RandomParamConfig // % (1..100)
  angle: RandomParamConfig // degrees (0..360)
  scatter: RandomParamConfig // % of size (0..200)
}

export interface BrushSettings {
  size: number // px (1..256)
  opacity: number // 0..100
  flow: number // 0..100
  hardness: number // 0..100 (for procedural tips)
  spacing: number // 5..200 (% of size)
  angle: number // 0..360 deg
  angleJitter: number // 0..100 %
  sizeJitter: number // 0..100 %
  scatter: number // 0..150 %
  paintSource: PaintSource
  textureScale: number // 25..400 %
  randomizer: BrushRandomizer
}

export interface TextureItem {
  id: string
  name: string
  source: 'builtin' | 'imported'
  width: number
  height: number
  canvas: HTMLCanvasElement
  thumbnailUrl: string
}

export interface LayerItem {
  id: string
  name: string
  visible: boolean
  locked: boolean
  opacity: number // 0..100
  blendMode: BlendMode
  canvas: HTMLCanvasElement
  thumbnailUrl: string
}

export interface SelectionState {
  /** Byte mask (0 = unselected, 1..255 = selected) of length width * height. Null = no active selection. */
  mask: Uint8Array | null
  width: number
  height: number
  selectedCount: number
}

export interface SelectionSettings {
  tolerance: number // 0..100 %
  metric: ColorMetric
  op: SelectionOp
  sampleAllLayers: boolean
  antiAlias: boolean
}

export interface FillSettings {
  scope: FillScope
  tolerance: number // 0..100 %
  metric: ColorMetric
  paintSource: PaintSource
  sampleAllLayers: boolean
}

export const MAX_LAYERS = 10
