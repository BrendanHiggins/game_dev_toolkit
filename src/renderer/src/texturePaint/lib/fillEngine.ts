import { colorDistancePercent, rgbToLab } from './colorMath'
import { buildSelectionMaskCanvas } from './selectionEngine'
import type { FillSettings, RGBA, SelectionState, TextureItem } from './types'

/**
 * Fills the entire layer (or active selection) with either a solid RGBA color or a tiled texture.
 */
export function fillEntireLayer(
  layerCanvas: HTMLCanvasElement,
  color: RGBA,
  texture: TextureItem | null,
  textureScalePct: number,
  paintSource: 'color' | 'texture',
  selection: SelectionState
): void {
  const ctx = layerCanvas.getContext('2d')!
  const w = layerCanvas.width
  const h = layerCanvas.height

  const temp = document.createElement('canvas')
  temp.width = w
  temp.height = h
  const tctx = temp.getContext('2d')!

  if (paintSource === 'texture' && texture) {
    const pat = tctx.createPattern(texture.canvas, 'repeat')
    if (pat) {
      const s = Math.max(0.1, textureScalePct / 100)
      pat.setTransform(new DOMMatrix().scale(s, s))
      tctx.fillStyle = pat
    } else {
      tctx.fillStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${color.a / 255})`
    }
  } else {
    tctx.fillStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${color.a / 255})`
  }
  tctx.fillRect(0, 0, w, h)

  const selCanvas = buildSelectionMaskCanvas(selection)
  if (selCanvas) {
    tctx.globalCompositeOperation = 'destination-in'
    tctx.drawImage(selCanvas, 0, 0)
  }

  ctx.save()
  ctx.globalCompositeOperation = 'source-over'
  ctx.drawImage(temp, 0, 0)
  ctx.restore()
}

/**
 * Contiguous flood fill (Paint Bucket) with color math tolerance, optional texture fill,
 * and full respect for active selection mask.
 */
export function floodFillLayer(
  layerCanvas: HTMLCanvasElement,
  sampleImageData: ImageData,
  startX: number,
  startY: number,
  color: RGBA,
  texture: TextureItem | null,
  textureScalePct: number,
  settings: FillSettings,
  selection: SelectionState
): void {
  const w = layerCanvas.width
  const h = layerCanvas.height
  const sx = Math.floor(startX)
  const sy = Math.floor(startY)
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return

  const selMask = selection.mask
  if (selMask && selMask[sy * w + sx] === 0) return

  const sData = sampleImageData.data
  const seedIdx = (sy * w + sx) * 4
  const tr = sData[seedIdx]
  const tg = sData[seedIdx + 1]
  const tb = sData[seedIdx + 2]
  const ta = sData[seedIdx + 3]

  const targetLab = settings.metric === 'deltaE' ? rgbToLab(tr, tg, tb) : undefined
  const tol = settings.tolerance

  const visited = new Uint8Array(w * h)
  const filled = new Uint8Array(w * h)
  const stack = new Int32Array(w * h)
  let top = 0

  const startPos = sy * w + sx
  stack[top++] = startPos
  visited[startPos] = 1

  while (top > 0) {
    const idx = stack[--top]
    if (selMask && selMask[idx] === 0) continue

    const p = idx * 4
    const dist = colorDistancePercent(
      tr,
      tg,
      tb,
      ta,
      sData[p],
      sData[p + 1],
      sData[p + 2],
      sData[p + 3],
      settings.metric,
      targetLab
    )

    if (dist <= tol) {
      filled[idx] = 255
      const x = idx % w
      const y = (idx - x) / w

      if (x > 0 && !visited[idx - 1]) {
        visited[idx - 1] = 1
        stack[top++] = idx - 1
      }
      if (x < w - 1 && !visited[idx + 1]) {
        visited[idx + 1] = 1
        stack[top++] = idx + 1
      }
      if (y > 0 && !visited[idx - w]) {
        visited[idx - w] = 1
        stack[top++] = idx - w
      }
      if (y < h - 1 && !visited[idx + w]) {
        visited[idx + w] = 1
        stack[top++] = idx + w
      }
    }
  }

  // Build fill mask canvas and fill with color or tiled texture
  const maskCanvas = document.createElement('canvas')
  maskCanvas.width = w
  maskCanvas.height = h
  const mctx = maskCanvas.getContext('2d')!
  const maskImg = mctx.createImageData(w, h)
  for (let i = 0; i < filled.length; i++) {
    if (filled[i]) {
      const p = i * 4
      maskImg.data[p] = 255
      maskImg.data[p + 1] = 255
      maskImg.data[p + 2] = 255
      maskImg.data[p + 3] = 255
    }
  }
  mctx.putImageData(maskImg, 0, 0)

  mctx.globalCompositeOperation = 'source-in'
  if (settings.paintSource === 'texture' && texture) {
    const pat = mctx.createPattern(texture.canvas, 'repeat')
    if (pat) {
      const s = Math.max(0.1, textureScalePct / 100)
      pat.setTransform(new DOMMatrix().scale(s, s))
      mctx.fillStyle = pat
    } else {
      mctx.fillStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${color.a / 255})`
    }
  } else {
    mctx.fillStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${color.a / 255})`
  }
  mctx.fillRect(0, 0, w, h)

  const ctx = layerCanvas.getContext('2d')!
  ctx.save()
  ctx.globalCompositeOperation = 'source-over'
  ctx.drawImage(maskCanvas, 0, 0)
  ctx.restore()
}
