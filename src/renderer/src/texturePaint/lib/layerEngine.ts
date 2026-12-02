import type { BlendMode, LayerItem, SelectionState } from './types'

let layerUid = 1

export function createLayer(
  width: number,
  height: number,
  name?: string,
  fillHex?: string
): LayerItem {
  const id = `layer-${layerUid++}`
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!

  if (fillHex) {
    ctx.fillStyle = fillHex
    ctx.fillRect(0, 0, width, height)
  }

  return {
    id,
    name: name ?? `Layer ${layerUid - 1}`,
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: 'source-over',
    canvas,
    thumbnailUrl: renderLayerThumbnail(canvas)
  }
}

export function cloneLayer(src: LayerItem): LayerItem {
  const id = `layer-${layerUid++}`
  const canvas = document.createElement('canvas')
  canvas.width = src.canvas.width
  canvas.height = src.canvas.height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(src.canvas, 0, 0)

  return {
    ...src,
    id,
    name: `${src.name} Copy`,
    canvas,
    thumbnailUrl: renderLayerThumbnail(canvas)
  }
}

export function renderLayerThumbnail(canvas: HTMLCanvasElement): string {
  const thumb = document.createElement('canvas')
  thumb.width = 40
  thumb.height = 40
  const ctx = thumb.getContext('2d')!
  const scale = Math.min(40 / canvas.width, 40 / canvas.height)
  const dw = canvas.width * scale
  const dh = canvas.height * scale
  ctx.drawImage(canvas, (40 - dw) / 2, (40 - dh) / 2, dw, dh)
  return thumb.toDataURL('image/png')
}

/**
 * Composites layers from bottom (index 0) to top (index length - 1) onto `targetCanvas`.
 */
export function compositeLayers(
  layers: LayerItem[],
  targetCanvas: HTMLCanvasElement
): void {
  const ctx = targetCanvas.getContext('2d')!
  ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height)

  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i]
    if (!layer.visible || layer.opacity <= 0) continue
    ctx.save()
    ctx.globalAlpha = layer.opacity / 100
    ctx.globalCompositeOperation = layer.blendMode as GlobalCompositeOperation
    ctx.drawImage(layer.canvas, 0, 0)
    ctx.restore()
  }
}

/**
 * Clears either the active selection or the entire layer canvas.
 */
export function clearLayerRegion(layerCanvas: HTMLCanvasElement, selection: SelectionState): void {
  const ctx = layerCanvas.getContext('2d')!
  if (!selection.mask || selection.selectedCount === 0) {
    ctx.clearRect(0, 0, layerCanvas.width, layerCanvas.height)
    return
  }

  const img = ctx.getImageData(0, 0, layerCanvas.width, layerCanvas.height)
  const data = img.data
  const mask = selection.mask
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] > 0) {
      data[i * 4 + 3] = 0
    }
  }
  ctx.putImageData(img, 0, 0)
}

export interface HistoryLayerSnapshot {
  id: string
  name: string
  visible: boolean
  locked: boolean
  opacity: number
  blendMode: BlendMode
  imageData: ImageData
}

export interface HistorySnapshot {
  label: string
  layers: HistoryLayerSnapshot[]
  activeLayerId: string
}

export function captureSnapshot(
  layers: LayerItem[],
  activeLayerId: string,
  label: string
): HistorySnapshot {
  return {
    label,
    activeLayerId,
    layers: layers.map((l) => {
      const ctx = l.canvas.getContext('2d')!
      return {
        id: l.id,
        name: l.name,
        visible: l.visible,
        locked: l.locked,
        opacity: l.opacity,
        blendMode: l.blendMode,
        imageData: ctx.getImageData(0, 0, l.canvas.width, l.canvas.height)
      }
    })
  }
}

export function restoreSnapshot(snapshot: HistorySnapshot): LayerItem[] {
  return snapshot.layers.map((s) => {
    const canvas = document.createElement('canvas')
    canvas.width = s.imageData.width
    canvas.height = s.imageData.height
    const ctx = canvas.getContext('2d')!
    ctx.putImageData(s.imageData, 0, 0)
    return {
      id: s.id,
      name: s.name,
      visible: s.visible,
      locked: s.locked,
      opacity: s.opacity,
      blendMode: s.blendMode,
      canvas,
      thumbnailUrl: renderLayerThumbnail(canvas)
    }
  })
}
