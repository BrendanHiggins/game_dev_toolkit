import type { TextureItem } from './types'

let texUid = 1
function nextTexId(prefix = 'tex'): string {
  return `${prefix}-${texUid++}`
}

function makeThumbnail(src: HTMLCanvasElement): string {
  const c = document.createElement('canvas')
  c.width = 48
  c.height = 48
  const ctx = c.getContext('2d')!
  ctx.drawImage(src, 0, 0, 48, 48)
  return c.toDataURL('image/png')
}

function createNoiseCanvas(size = 128): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(size, size)
  // Deterministic LCG
  let seed = 1337
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 0xffffffff
  }
  for (let i = 0; i < size * size; i++) {
    const v = Math.floor(80 + rand() * 140)
    const p = i * 4
    img.data[p] = v
    img.data[p + 1] = v
    img.data[p + 2] = Math.min(255, v + 8)
    img.data[p + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  return c
}

function createBrickCanvas(size = 128): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#5c534a'
  ctx.fillRect(0, 0, size, size)

  const rows = 4
  const cols = 2
  const rowH = size / rows
  const colW = size / cols
  const mortar = 3

  const tones = ['#9d4436', '#8d3a2d', '#a94f3e', '#7e3328']
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW / 2)
    for (let col = -1; col <= cols; col++) {
      ctx.fillStyle = tones[(r * 3 + col + 4) % tones.length]
      ctx.fillRect(
        col * colW + offset + mortar / 2,
        r * rowH + mortar / 2,
        colW - mortar,
        rowH - mortar
      )
    }
  }
  return c
}

function createCrosshatchCanvas(size = 64): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#e5e0d5'
  ctx.fillRect(0, 0, size, size)
  ctx.strokeStyle = '#332e2a'
  ctx.lineWidth = 1.5
  for (let i = -size; i < size * 2; i += 8) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i + size, size)
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(i + size, 0)
    ctx.lineTo(i, size)
    ctx.stroke()
  }
  return c
}

function createWoodCanvas(size = 128): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const wave = Math.sin(x * 0.14 + Math.sin(y * 0.08) * 2.2) * 0.5 + 0.5
      const ring = Math.sin(wave * Math.PI * 4) * 0.5 + 0.5
      const p = (y * size + x) * 4
      img.data[p] = Math.round(92 + ring * 68)
      img.data[p + 1] = Math.round(58 + ring * 46)
      img.data[p + 2] = Math.round(34 + ring * 26)
      img.data[p + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return c
}

function createPolkaGridCanvas(size = 64): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#1e293b'
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = '#38bdf8'
  for (let y = 8; y < size; y += 16) {
    for (let x = 8; x < size; x += 16) {
      ctx.beginPath()
      ctx.arc(x, y, 4, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  return c
}

function createMarbleCanvas(size = 128): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v =
        Math.sin(
          (x * 0.08 + y * 0.06) +
            Math.sin(x * 0.05 - y * 0.09) * 2.5 +
            Math.cos(y * 0.12) * 1.2
        ) *
          0.5 +
        0.5
      const shade = Math.round(165 + Math.pow(v, 0.55) * 85)
      const p = (y * size + x) * 4
      img.data[p] = shade
      img.data[p + 1] = shade
      img.data[p + 2] = Math.min(255, shade + 6)
      img.data[p + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return c
}

export function createBuiltinTextures(): TextureItem[] {
  const builders: Array<{ name: string; build: () => HTMLCanvasElement }> = [
    { name: 'Stone Grain', build: () => createNoiseCanvas(128) },
    { name: 'Clay Brick', build: () => createBrickCanvas(128) },
    { name: 'Timber Wood', build: () => createWoodCanvas(128) },
    { name: 'Marble Vein', build: () => createMarbleCanvas(128) },
    { name: 'Crosshatch', build: () => createCrosshatchCanvas(64) },
    { name: 'Tech Dots', build: () => createPolkaGridCanvas(64) }
  ]

  return builders.map((b) => {
    const canvas = b.build()
    return {
      id: nextTexId('builtin-tex'),
      name: b.name,
      source: 'builtin',
      width: canvas.width,
      height: canvas.height,
      canvas,
      thumbnailUrl: makeThumbnail(canvas)
    }
  })
}

export function loadTextureFromDataUrl(dataUrl: string, name: string): Promise<TextureItem> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      resolve({
        id: nextTexId('imported-tex'),
        name: name.replace(/\.[^.]+$/, ''),
        source: 'imported',
        width: img.width,
        height: img.height,
        canvas,
        thumbnailUrl: makeThumbnail(canvas)
      })
    }
    img.onerror = () => reject(new Error('Failed to load texture image'))
    img.src = dataUrl
  })
}
