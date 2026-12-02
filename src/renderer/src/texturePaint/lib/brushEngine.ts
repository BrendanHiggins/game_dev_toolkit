import type {
  BrushRandomizer,
  BrushSettings,
  BrushTip,
  RGBA,
  RandomParamConfig,
  RandomPresetId,
  TextureItem
} from './types'
import type { ParsedAbrBrush } from './abrParser'

let brushUid = 1
export function nextBrushId(prefix = 'brush'): string {
  return `${prefix}-${brushUid++}`
}

export const RANDOMIZER_PRESETS: Record<
  Exclude<RandomPresetId, 'off' | 'custom'>,
  {
    label: string
    desc: string
    size: { min: number; max: number }
    opacity: { min: number; max: number }
    flow: { min: number; max: number }
    angle: { min: number; max: number }
    scatter: { min: number; max: number }
  }
> = {
  min: {
    label: 'Min',
    desc: 'Subtle organic variation',
    size: { min: 85, max: 112 },
    opacity: { min: 80, max: 100 },
    flow: { min: 85, max: 100 },
    angle: { min: 0, max: 25 },
    scatter: { min: 0, max: 15 }
  },
  normal: {
    label: 'Normal',
    desc: 'Natural painterly feel',
    size: { min: 60, max: 125 },
    opacity: { min: 50, max: 100 },
    flow: { min: 60, max: 100 },
    angle: { min: 0, max: 120 },
    scatter: { min: 0, max: 45 }
  },
  max: {
    label: 'Max',
    desc: 'Expressive texture & foliage',
    size: { min: 35, max: 150 },
    opacity: { min: 25, max: 100 },
    flow: { min: 35, max: 100 },
    angle: { min: 0, max: 360 },
    scatter: { min: 10, max: 95 }
  },
  ultra: {
    label: 'Ultra',
    desc: 'Full chaos scatter storm',
    size: { min: 15, max: 200 },
    opacity: { min: 10, max: 100 },
    flow: { min: 15, max: 100 },
    angle: { min: 0, max: 360 },
    scatter: { min: 20, max: 180 }
  }
}

export function createDefaultRandomizer(): BrushRandomizer {
  const n = RANDOMIZER_PRESETS.normal
  return {
    enabled: false,
    preset: 'off',
    trigger: 'dab',
    size: { enabled: true, locked: false, min: n.size.min, max: n.size.max },
    opacity: { enabled: true, locked: false, min: n.opacity.min, max: n.opacity.max },
    flow: { enabled: true, locked: false, min: n.flow.min, max: n.flow.max },
    angle: { enabled: true, locked: false, min: n.angle.min, max: n.angle.max },
    scatter: { enabled: true, locked: false, min: n.scatter.min, max: n.scatter.max }
  }
}

/**
 * Applies a randomization preset while respecting per-parameter lock-outs.
 */
export function applyRandomizerPreset(
  current: BrushRandomizer,
  preset: Exclude<RandomPresetId, 'custom'>
): BrushRandomizer {
  if (preset === 'off') {
    return { ...current, enabled: false, preset: 'off' }
  }
  const p = RANDOMIZER_PRESETS[preset]
  const updateParam = (
    cur: RandomParamConfig,
    vals: { min: number; max: number }
  ): RandomParamConfig => {
    if (cur.locked) return cur
    return { ...cur, enabled: true, min: vals.min, max: vals.max }
  }
  return {
    ...current,
    enabled: true,
    preset,
    size: updateParam(current.size, p.size),
    opacity: updateParam(current.opacity, p.opacity),
    flow: updateParam(current.flow, p.flow),
    angle: updateParam(current.angle, p.angle),
    scatter: updateParam(current.scatter, p.scatter)
  }
}

export interface ResolvedDabDynamics {
  size: number
  opacity: number
  flow: number
  angle: number
  scatter: number
}

function randRange(min: number, max: number, rng = Math.random): number {
  const lo = Math.min(min, max)
  const hi = Math.max(min, max)
  return lo + rng() * (hi - lo)
}

/**
 * Rolls effective brush dynamics for a dab or stroke based on base settings + randomizer rules.
 */
export function resolveBrushDynamics(
  settings: BrushSettings,
  rng = Math.random
): ResolvedDabDynamics {
  const r = settings.randomizer
  if (!r || !r.enabled) {
    const sizeMult =
      settings.sizeJitter > 0 ? 1 - rng() * (settings.sizeJitter / 100) * 0.75 : 1
    const angleDelta =
      settings.angleJitter > 0 ? (rng() - 0.5) * 3.6 * settings.angleJitter : 0
    return {
      size: Math.max(1, settings.size * sizeMult),
      opacity: settings.opacity,
      flow: settings.flow,
      angle: settings.angle + angleDelta,
      scatter: settings.scatter
    }
  }

  const size =
    r.size.enabled && !r.size.locked
      ? Math.max(1, settings.size * (randRange(r.size.min, r.size.max, rng) / 100))
      : settings.size

  const opacity =
    r.opacity.enabled && !r.opacity.locked
      ? Math.max(1, Math.min(100, randRange(r.opacity.min, r.opacity.max, rng)))
      : settings.opacity

  const flow =
    r.flow.enabled && !r.flow.locked
      ? Math.max(1, Math.min(100, randRange(r.flow.min, r.flow.max, rng)))
      : settings.flow

  const angle =
    r.angle.enabled && !r.angle.locked
      ? (settings.angle + randRange(r.angle.min, r.angle.max, rng)) % 360
      : settings.angle

  const scatter =
    r.scatter.enabled && !r.scatter.locked
      ? Math.max(0, randRange(r.scatter.min, r.scatter.max, rng))
      : settings.scatter

  return { size, opacity, flow, angle, scatter }
}

/**
 * Create a cached alpha-only canvas from an ABR Uint8ClampedArray alpha mask.
 * White RGB (255, 255, 255) with alpha = alphaMask[i] so it can be tinted via source-in.
 */
const sampledTipCache = new Map<string, HTMLCanvasElement>()
const cursorPreviewCache = new Map<string, { url: string; aspect: number }>()

export function getSampledTipCanvas(brush: BrushTip): HTMLCanvasElement | null {
  if (brush.kind !== 'sampled' || !brush.alphaMask) return null
  const cached = sampledTipCache.get(brush.id)
  if (cached) return cached

  const canvas = document.createElement('canvas')
  canvas.width = brush.width
  canvas.height = brush.height
  const ctx = canvas.getContext('2d')!
  const imgData = ctx.createImageData(brush.width, brush.height)
  const data = imgData.data
  const mask = brush.alphaMask
  for (let i = 0; i < mask.length; i++) {
    const p = i * 4
    data[p] = 255
    data[p + 1] = 255
    data[p + 2] = 255
    data[p + 3] = mask[i]
  }
  ctx.putImageData(imgData, 0, 0)
  sampledTipCache.set(brush.id, canvas)
  return canvas
}

/**
 * Generates and caches a crisp silhouette + contour outline data URL for the brush cursor preview.
 * Works for both sampled .abr brush tips (showing their true shape!) and procedural brushes.
 */
export function getBrushCursorPreview(brush: BrushTip): { url: string; aspect: number } {
  const cached = cursorPreviewCache.get(brush.id)
  if (cached) return cached

  const aspect = brush.kind === 'sampled' && brush.height > 0 ? brush.width / brush.height : 1
  const maxDim = 96
  const cw = aspect >= 1 ? maxDim : Math.max(12, Math.round(maxDim * aspect))
  const ch = aspect >= 1 ? Math.max(12, Math.round(maxDim / aspect)) : maxDim

  const canvas = document.createElement('canvas')
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d')!

  if (brush.kind === 'sampled' && brush.alphaMask) {
    // Draw scaled alpha mask to sample its silhouette at preview resolution
    const tipCanvas = getSampledTipCanvas(brush)
    if (tipCanvas) {
      const sampleCanvas = document.createElement('canvas')
      sampleCanvas.width = cw
      sampleCanvas.height = ch
      const sctx = sampleCanvas.getContext('2d')!
      sctx.drawImage(tipCanvas, 0, 0, cw, ch)
      const sData = sctx.getImageData(0, 0, cw, ch).data

      const out = ctx.createImageData(cw, ch)
      const oData = out.data
      const threshold = 24

      // Build binary inside mask
      const inside = new Uint8Array(cw * ch)
      for (let i = 0; i < cw * ch; i++) {
        inside[i] = sData[i * 4 + 3] >= threshold ? 1 : 0
      }

      // Trace contour edge (white) + 1px dark halo + subtle translucent interior
      for (let y = 0; y < ch; y++) {
        const row = y * cw
        for (let x = 0; x < cw; x++) {
          const idx = row + x
          const p = idx * 4
          if (inside[idx]) {
            const isEdge =
              x === 0 ||
              x === cw - 1 ||
              y === 0 ||
              y === ch - 1 ||
              !inside[idx - 1] ||
              !inside[idx + 1] ||
              !inside[idx - cw] ||
              !inside[idx + cw]

            if (isEdge) {
              oData[p] = 255
              oData[p + 1] = 255
              oData[p + 2] = 255
              oData[p + 3] = 235
            } else {
              // Subtle interior ghosting so complex/noisy ABR shapes are instantly recognizable
              const alphaHint = Math.min(55, Math.round(sData[p + 3] * 0.16))
              oData[p] = 255
              oData[p + 1] = 255
              oData[p + 2] = 255
              oData[p + 3] = alphaHint
            }
          } else {
            // Outer 1px dark halo for contrast against light canvases
            const nearInside =
              (x > 0 && inside[idx - 1]) ||
              (x < cw - 1 && inside[idx + 1]) ||
              (y > 0 && inside[idx - cw]) ||
              (y < ch - 1 && inside[idx + cw])
            if (nearInside) {
              oData[p] = 0
              oData[p + 1] = 0
              oData[p + 2] = 0
              oData[p + 3] = 190
            }
          }
        }
      }
      ctx.putImageData(out, 0, 0)
    }
  } else {
    // Procedural brush outline preview
    const shape = brush.proceduralShape ?? 'soft-round'
    const pad = 3
    const r = cw / 2 - pad

    const strokeDual = (drawPath: () => void) => {
      ctx.save()
      ctx.strokeStyle = 'rgba(0,0,0,0.8)'
      ctx.lineWidth = 3
      drawPath()
      ctx.stroke()
      ctx.strokeStyle = 'rgba(255,255,255,0.92)'
      ctx.lineWidth = 1.4
      drawPath()
      ctx.stroke()
      ctx.restore()
    }

    if (shape === 'square' || shape === 'pixel') {
      strokeDual(() => {
        ctx.beginPath()
        ctx.rect(pad, pad, cw - pad * 2, ch - pad * 2)
      })
    } else if (shape === 'calligraphy') {
      strokeDual(() => {
        ctx.save()
        ctx.translate(cw / 2, ch / 2)
        ctx.rotate(-Math.PI / 4)
        ctx.beginPath()
        ctx.ellipse(0, 0, r, Math.max(3, r * 0.28), 0, 0, Math.PI * 2)
        ctx.restore()
      })
    } else if (shape === 'chalk' || shape === 'splatter') {
      ctx.save()
      ctx.setLineDash([5, 4])
      strokeDual(() => {
        ctx.beginPath()
        ctx.arc(cw / 2, ch / 2, r, 0, Math.PI * 2)
      })
      ctx.restore()
    } else {
      strokeDual(() => {
        ctx.beginPath()
        ctx.arc(cw / 2, ch / 2, r, 0, Math.PI * 2)
      })
    }
  }

  const entry = { url: canvas.toDataURL('image/png'), aspect }
  cursorPreviewCache.set(brush.id, entry)
  return entry
}

/**
 * Render a clean white-on-dark-transparent thumbnail for a BrushTip.
 */
export function renderBrushThumbnail(brush: Omit<BrushTip, 'thumbnailUrl'>): string {
  const size = 48
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!

  if (brush.kind === 'sampled' && brush.alphaMask) {
    const temp = document.createElement('canvas')
    temp.width = brush.width
    temp.height = brush.height
    const tctx = temp.getContext('2d')!
    const img = tctx.createImageData(brush.width, brush.height)
    for (let i = 0; i < brush.alphaMask.length; i++) {
      const p = i * 4
      img.data[p] = 235
      img.data[p + 1] = 240
      img.data[p + 2] = 248
      img.data[p + 3] = brush.alphaMask[i]
    }
    tctx.putImageData(img, 0, 0)

    const pad = 4
    const avail = size - pad * 2
    const scale = Math.min(avail / brush.width, avail / brush.height)
    const dw = Math.max(2, brush.width * scale)
    const dh = Math.max(2, brush.height * scale)
    ctx.drawImage(temp, (size - dw) / 2, (size - dh) / 2, dw, dh)
  } else {
    drawProceduralMask(ctx, size / 2, size / 2, 34, brush.proceduralShape ?? 'soft-round', 60, '#ebf0f8')
  }

  return canvas.toDataURL('image/png')
}

export function createBuiltinBrushes(): BrushTip[] {
  const defs: Array<{
    name: string
    shape: NonNullable<BrushTip['proceduralShape']>
    spacing: number
  }> = [
    { name: 'Soft Round', shape: 'soft-round', spacing: 12 },
    { name: 'Hard Round', shape: 'hard-round', spacing: 10 },
    { name: 'Pixel Pen', shape: 'pixel', spacing: 5 },
    { name: 'Hard Square', shape: 'square', spacing: 12 },
    { name: 'Chalk Grain', shape: 'chalk', spacing: 18 },
    { name: 'Ink Splatter', shape: 'splatter', spacing: 35 },
    { name: 'Calligraphy', shape: 'calligraphy', spacing: 8 }
  ]

  return defs.map((d) => {
    const base: Omit<BrushTip, 'thumbnailUrl'> = {
      id: nextBrushId('builtin'),
      name: d.name,
      packName: 'Built-in Presets',
      source: 'builtin',
      kind: 'procedural',
      proceduralShape: d.shape,
      width: 64,
      height: 64,
      defaultSpacing: d.spacing
    }
    return {
      ...base,
      thumbnailUrl: renderBrushThumbnail(base)
    }
  })
}

export function abrBrushesToTips(parsed: ParsedAbrBrush[], packName: string): BrushTip[] {
  return parsed.map((b) => {
    const base: Omit<BrushTip, 'thumbnailUrl'> = {
      id: nextBrushId('abr'),
      name: b.name,
      packName,
      source: 'abr',
      kind: 'sampled',
      width: b.width,
      height: b.height,
      alphaMask: b.alphaMask,
      defaultSpacing: 15
    }
    return {
      ...base,
      thumbnailUrl: renderBrushThumbnail(base)
    }
  })
}

/**
 * Draw a procedural brush shape centered at (cx, cy) with diameter `size`.
 */
function drawProceduralMask(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  shape: NonNullable<BrushTip['proceduralShape']>,
  hardnessPct: number,
  fillStyle: string
): void {
  const r = Math.max(0.5, size / 2)
  ctx.save()

  if (shape === 'pixel') {
    ctx.fillStyle = fillStyle
    const pxSize = Math.max(1, Math.round(size))
    ctx.fillRect(Math.floor(cx - pxSize / 2), Math.floor(cy - pxSize / 2), pxSize, pxSize)
    ctx.restore()
    return
  }

  if (shape === 'square') {
    ctx.fillStyle = fillStyle
    ctx.fillRect(cx - r, cy - r, size, size)
    ctx.restore()
    return
  }

  if (shape === 'calligraphy') {
    ctx.translate(cx, cy)
    ctx.rotate(-Math.PI / 4)
    ctx.fillStyle = fillStyle
    ctx.beginPath()
    ctx.ellipse(0, 0, r, Math.max(1, r * 0.28), 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    return
  }

  if (shape === 'chalk') {
    ctx.fillStyle = fillStyle
    const count = Math.max(18, Math.min(180, Math.round(size * 2.5)))
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const dist = Math.sqrt(Math.random()) * r
      const dotR = Math.max(0.6, (Math.random() * 0.14 + 0.04) * size)
      ctx.globalAlpha = 0.35 + Math.random() * 0.65
      ctx.fillRect(cx + Math.cos(a) * dist - dotR / 2, cy + Math.sin(a) * dist - dotR / 2, dotR, dotR)
    }
    ctx.restore()
    return
  }

  if (shape === 'splatter') {
    ctx.fillStyle = fillStyle
    const droplets = Math.max(8, Math.min(40, Math.round(size * 0.5)))
    for (let i = 0; i < droplets; i++) {
      const a = Math.random() * Math.PI * 2
      const dist = Math.pow(Math.random(), 0.7) * r
      const dr = Math.max(0.8, Math.random() * r * 0.25)
      ctx.beginPath()
      ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, dr, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
    return
  }

  if (shape === 'hard-round') {
    ctx.fillStyle = fillStyle
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    return
  }

  // soft-round with hardness
  const hardness = Math.max(0, Math.min(0.99, hardnessPct / 100))
  const grad = ctx.createRadialGradient(cx, cy, r * hardness, cx, cy, r)
  grad.addColorStop(0, fillStyle)
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

// Reusable scratch dab canvas to avoid GC churn during fast strokes
let scratchDabCanvas: HTMLCanvasElement | null = null
let scratchDabCtx: CanvasRenderingContext2D | null = null

function getScratchDab(w: number, h: number): {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
} {
  if (!scratchDabCanvas) {
    scratchDabCanvas = document.createElement('canvas')
    scratchDabCtx = scratchDabCanvas.getContext('2d')!
  }
  const cw = Math.max(1, Math.ceil(w))
  const ch = Math.max(1, Math.ceil(h))
  if (scratchDabCanvas.width < cw || scratchDabCanvas.height < ch) {
    scratchDabCanvas.width = Math.max(cw, scratchDabCanvas.width)
    scratchDabCanvas.height = Math.max(ch, scratchDabCanvas.height)
  }
  scratchDabCtx!.clearRect(0, 0, cw, ch)
  return { canvas: scratchDabCanvas, ctx: scratchDabCtx! }
}

export interface DabParams {
  targetCtx: CanvasRenderingContext2D
  x: number
  y: number
  brush: BrushTip
  settings: BrushSettings
  color: RGBA
  texture: TextureItem | null
  isEraser: boolean
  selectionMaskCanvas: HTMLCanvasElement | null
  /** Pre-rolled dynamics when randomizer.trigger === 'stroke' */
  strokeDynamics?: ResolvedDabDynamics | null
}

/**
 * Stamps a single brush dab onto `targetCtx`, optionally using Texture Paint, Randomizer dynamics,
 * and clipped by `selectionMaskCanvas`.
 */
export function stampBrushDab(p: DabParams): void {
  const { targetCtx, brush, settings, color, texture, isEraser, selectionMaskCanvas } = p

  const dyn =
    p.strokeDynamics && settings.randomizer?.enabled && settings.randomizer.trigger === 'stroke'
      ? p.strokeDynamics
      : resolveBrushDynamics(settings)

  const dabSize = Math.max(1, dyn.size)
  const scatterRad = (dyn.scatter / 100) * dabSize
  const ox = scatterRad > 0 ? (Math.random() - 0.5) * 2 * scatterRad : 0
  const oy = scatterRad > 0 ? (Math.random() - 0.5) * 2 * scatterRad : 0
  const cx = p.x + ox
  const cy = p.y + oy

  const angleRad = (dyn.angle * Math.PI) / 180
  const alpha = Math.max(0.01, (dyn.opacity / 100) * (dyn.flow / 100))

  // Compute dab bounding box
  const aspect = brush.kind === 'sampled' && brush.height > 0 ? brush.width / brush.height : 1
  const drawW = aspect >= 1 ? dabSize : dabSize * aspect
  const drawH = aspect >= 1 ? dabSize / aspect : dabSize
  const boxSize = Math.ceil(Math.hypot(drawW, drawH)) + 4
  const halfBox = boxSize / 2

  const { canvas: dabCanvas, ctx: dabCtx } = getScratchDab(boxSize, boxSize)

  // 1. Draw the brush tip alpha mask into dabCanvas
  dabCtx.save()
  dabCtx.translate(halfBox, halfBox)
  if (angleRad !== 0) dabCtx.rotate(angleRad)

  if (brush.kind === 'sampled') {
    const tipCanvas = getSampledTipCanvas(brush)
    if (tipCanvas) {
      dabCtx.imageSmoothingEnabled = true
      dabCtx.drawImage(tipCanvas, -drawW / 2, -drawH / 2, drawW, drawH)
    }
  } else {
    drawProceduralMask(
      dabCtx,
      0,
      0,
      dabSize,
      brush.proceduralShape ?? 'soft-round',
      settings.hardness,
      '#ffffff'
    )
  }
  dabCtx.restore()

  // 2. Fill the mask with either Solid Color or world-aligned Texture (unless erasing)
  if (!isEraser) {
    dabCtx.save()
    dabCtx.globalCompositeOperation = 'source-in'
    if (settings.paintSource === 'texture' && texture) {
      const pattern = dabCtx.createPattern(texture.canvas, 'repeat')
      if (pattern) {
        const scale = Math.max(0.1, settings.textureScale / 100)
        const dstLeft = cx - halfBox
        const dstTop = cy - halfBox
        const mat = new DOMMatrix().translate(-dstLeft, -dstTop).scale(scale, scale)
        pattern.setTransform(mat)
        dabCtx.fillStyle = pattern
      } else {
        dabCtx.fillStyle = `rgb(${color.r}, ${color.g}, ${color.b})`
      }
    } else {
      dabCtx.fillStyle = `rgb(${color.r}, ${color.g}, ${color.b})`
    }
    dabCtx.fillRect(0, 0, boxSize, boxSize)
    dabCtx.restore()
  }

  // 3. Clip the dab to the active selection mask if present
  const dstX = Math.round(cx - halfBox)
  const dstY = Math.round(cy - halfBox)

  if (selectionMaskCanvas) {
    dabCtx.save()
    dabCtx.globalCompositeOperation = 'destination-in'
    dabCtx.drawImage(
      selectionMaskCanvas,
      dstX,
      dstY,
      boxSize,
      boxSize,
      0,
      0,
      boxSize,
      boxSize
    )
    dabCtx.restore()
  }

  // 4. Composite onto target layer canvas
  targetCtx.save()
  targetCtx.globalAlpha = alpha
  targetCtx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over'
  targetCtx.drawImage(dabCanvas, 0, 0, boxSize, boxSize, dstX, dstY, boxSize, boxSize)
  targetCtx.restore()
}

/**
 * Interpolate and stamp dabs along a segment from (x0, y0) to (x1, y1),
 * returning leftover distance to keep spacing consistent across mousemove events.
 */
export function stampStrokeSegment(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  carryDist: number,
  params: Omit<DabParams, 'x' | 'y'>
): number {
  const dx = x1 - x0
  const dy = y1 - y0
  const dist = Math.hypot(dx, dy)
  const step = Math.max(1, (params.settings.spacing / 100) * params.settings.size)

  if (dist < 0.001) return carryDist

  let d = step - carryDist
  while (d <= dist) {
    const t = d / dist
    stampBrushDab({
      ...params,
      x: x0 + dx * t,
      y: y0 + dy * t
    })
    d += step
  }

  return dist - (d - step)
}
