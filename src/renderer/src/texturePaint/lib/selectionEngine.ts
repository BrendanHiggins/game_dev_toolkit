import { colorDistancePercent, rgbToLab } from './colorMath'
import type { RGBA, SelectionOp, SelectionSettings, SelectionState } from './types'

export function createEmptySelection(width: number, height: number): SelectionState {
  return { mask: null, width, height, selectedCount: 0 }
}

export function selectAll(width: number, height: number): SelectionState {
  const mask = new Uint8Array(width * height)
  mask.fill(255)
  return { mask, width, height, selectedCount: width * height }
}

export function invertSelection(sel: SelectionState): SelectionState {
  const len = sel.width * sel.height
  if (!sel.mask) {
    return selectAll(sel.width, sel.height)
  }
  const next = new Uint8Array(len)
  let count = 0
  for (let i = 0; i < len; i++) {
    const v = 255 - sel.mask[i]
    next[i] = v
    if (v > 0) count++
  }
  return {
    mask: count > 0 ? next : null,
    width: sel.width,
    height: sel.height,
    selectedCount: count
  }
}

function combineMasks(
  existing: Uint8Array | null,
  incoming: Uint8Array,
  op: SelectionOp
): { mask: Uint8Array | null; count: number } {
  const len = incoming.length
  const out = new Uint8Array(len)
  let count = 0

  if (op === 'replace' || !existing) {
    for (let i = 0; i < len; i++) {
      out[i] = incoming[i]
      if (out[i] > 0) count++
    }
  } else if (op === 'add') {
    for (let i = 0; i < len; i++) {
      out[i] = existing[i] > incoming[i] ? existing[i] : incoming[i]
      if (out[i] > 0) count++
    }
  } else if (op === 'subtract') {
    for (let i = 0; i < len; i++) {
      const v = existing[i] - incoming[i]
      out[i] = v > 0 ? v : 0
      if (out[i] > 0) count++
    }
  } else if (op === 'intersect') {
    for (let i = 0; i < len; i++) {
      out[i] = existing[i] < incoming[i] ? existing[i] : incoming[i]
      if (out[i] > 0) count++
    }
  }

  return { mask: count > 0 ? out : null, count }
}

/**
 * Magic Wand (Contiguous flood-fill selection) using real color math distance.
 */
export function magicWandSelect(
  imageData: ImageData,
  startX: number,
  startY: number,
  settings: SelectionSettings,
  existing: SelectionState
): SelectionState {
  const { width, height, data } = imageData
  const sx = Math.floor(startX)
  const sy = Math.floor(startY)
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return existing

  const startIdx = (sy * width + sx) * 4
  const tr = data[startIdx]
  const tg = data[startIdx + 1]
  const tb = data[startIdx + 2]
  const ta = data[startIdx + 3]
  const targetLab = settings.metric === 'deltaE' ? rgbToLab(tr, tg, tb) : undefined

  const incoming = new Uint8Array(width * height)
  const visited = new Uint8Array(width * height)

  const stack = new Int32Array(width * height)
  let top = 0
  const seed = sy * width + sx
  stack[top++] = seed
  visited[seed] = 1

  const tol = settings.tolerance

  while (top > 0) {
    const idx = stack[--top]
    const p = idx * 4
    const dist = colorDistancePercent(
      tr,
      tg,
      tb,
      ta,
      data[p],
      data[p + 1],
      data[p + 2],
      data[p + 3],
      settings.metric,
      targetLab
    )

    if (dist <= tol) {
      incoming[idx] = 255
      const x = idx % width
      const y = (idx - x) / width

      if (x > 0) {
        const n = idx - 1
        if (!visited[n]) {
          visited[n] = 1
          stack[top++] = n
        }
      }
      if (x < width - 1) {
        const n = idx + 1
        if (!visited[n]) {
          visited[n] = 1
          stack[top++] = n
        }
      }
      if (y > 0) {
        const n = idx - width
        if (!visited[n]) {
          visited[n] = 1
          stack[top++] = n
        }
      }
      if (y < height - 1) {
        const n = idx + width
        if (!visited[n]) {
          visited[n] = 1
          stack[top++] = n
        }
      }
    }
  }

  const { mask, count } = combineMasks(existing.mask, incoming, settings.op)
  return { mask, width, height, selectedCount: count }
}

/**
 * Select by Color (Global non-contiguous selection with exact 0% or +% color math range).
 */
export function selectByColor(
  imageData: ImageData,
  target: RGBA,
  settings: SelectionSettings,
  existing: SelectionState
): SelectionState {
  const { width, height, data } = imageData
  const len = width * height
  const incoming = new Uint8Array(len)
  const targetLab = settings.metric === 'deltaE' ? rgbToLab(target.r, target.g, target.b) : undefined
  const tol = settings.tolerance

  for (let i = 0; i < len; i++) {
    const p = i * 4
    const dist = colorDistancePercent(
      target.r,
      target.g,
      target.b,
      target.a,
      data[p],
      data[p + 1],
      data[p + 2],
      data[p + 3],
      settings.metric,
      targetLab
    )
    if (dist <= tol) {
      incoming[i] = 255
    }
  }

  const { mask, count } = combineMasks(existing.mask, incoming, settings.op)
  return { mask, width, height, selectedCount: count }
}

/**
 * Rectangular Marquee Selection.
 */
export function rectMarqueeSelect(
  width: number,
  height: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  op: SelectionOp,
  existing: SelectionState
): SelectionState {
  const minX = Math.max(0, Math.floor(Math.min(x0, x1)))
  const maxX = Math.min(width - 1, Math.floor(Math.max(x0, x1)))
  const minY = Math.max(0, Math.floor(Math.min(y0, y1)))
  const maxY = Math.min(height - 1, Math.floor(Math.max(y0, y1)))

  const incoming = new Uint8Array(width * height)
  if (maxX >= minX && maxY >= minY) {
    for (let y = minY; y <= maxY; y++) {
      const row = y * width
      for (let x = minX; x <= maxX; x++) {
        incoming[row + x] = 255
      }
    }
  }

  const { mask, count } = combineMasks(existing.mask, incoming, op)
  return { mask, width, height, selectedCount: count }
}

/**
 * Builds an offscreen alpha canvas from a SelectionState for fast destination-in clipping.
 */
export function buildSelectionMaskCanvas(sel: SelectionState): HTMLCanvasElement | null {
  if (!sel.mask || sel.selectedCount === 0) return null
  const canvas = document.createElement('canvas')
  canvas.width = sel.width
  canvas.height = sel.height
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(sel.width, sel.height)
  const data = img.data
  const mask = sel.mask
  for (let i = 0; i < mask.length; i++) {
    const p = i * 4
    data[p] = 255
    data[p + 1] = 255
    data[p + 2] = 255
    data[p + 3] = mask[i]
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}

/**
 * Renders animated marching-ants boundary outline onto an overlay canvas (same pixel dimensions as document).
 */
export function drawMarchingAnts(
  ctx: CanvasRenderingContext2D,
  sel: SelectionState,
  phase: number
): void {
  ctx.clearRect(0, 0, sel.width, sel.height)
  if (!sel.mask || sel.selectedCount === 0) return

  const { width, height, mask } = sel
  const img = ctx.createImageData(width, height)
  const data = img.data
  const pShift = Math.floor(phase)

  for (let y = 0; y < height; y++) {
    const row = y * width
    for (let x = 0; x < width; x++) {
      const idx = row + x
      if (mask[idx] === 0) continue

      const isEdge =
        x === 0 ||
        x === width - 1 ||
        y === 0 ||
        y === height - 1 ||
        mask[idx - 1] === 0 ||
        mask[idx + 1] === 0 ||
        mask[idx - width] === 0 ||
        mask[idx + width] === 0

      if (isEdge) {
        const stripe = ((x + y + pShift) & 7) < 4
        const p = idx * 4
        if (stripe) {
          data[p] = 255
          data[p + 1] = 255
          data[p + 2] = 255
          data[p + 3] = 255
        } else {
          data[p] = 15
          data[p + 1] = 20
          data[p + 2] = 30
          data[p + 3] = 255
        }
      }
    }
  }

  ctx.putImageData(img, 0, 0)
}
