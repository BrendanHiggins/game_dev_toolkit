/**
 * Binary Photoshop Brush (.abr) Parser
 * Supports:
 *  - ABR v1 & v2 (legacy Photoshop brushes: sampled & computed)
 *  - ABR v6 (v6.1 & v6.2: modern 8BIM 'samp' section with raw & PackBits RLE 8-bit/16-bit masks)
 */

export interface ParsedAbrBrush {
  name: string
  width: number
  height: number
  /** Single-channel alpha mask (0 = transparent, 255 = full opaque ink) */
  alphaMask: Uint8ClampedArray
}

export interface AbrParseResult {
  version: number
  subversion: number
  brushes: ParsedAbrBrush[]
  warnings: string[]
}

const MAX_BRUSH_DIM = 4096

class BinaryReader {
  private view: DataView
  private bytes: Uint8Array
  public offset = 0

  constructor(data: Uint8Array) {
    this.bytes = data
    this.view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  }

  get length(): number {
    return this.bytes.byteLength
  }

  get remaining(): number {
    return this.bytes.byteLength - this.offset
  }

  seek(pos: number): void {
    this.offset = Math.max(0, Math.min(pos, this.bytes.byteLength))
  }

  skip(n: number): void {
    this.offset = Math.min(this.bytes.byteLength, this.offset + n)
  }

  u8(): number {
    if (this.offset + 1 > this.length) return 0
    const v = this.view.getUint8(this.offset)
    this.offset += 1
    return v
  }

  i8(): number {
    if (this.offset + 1 > this.length) return 0
    const v = this.view.getInt8(this.offset)
    this.offset += 1
    return v
  }

  u16(): number {
    if (this.offset + 2 > this.length) return 0
    const v = this.view.getUint16(this.offset, false)
    this.offset += 2
    return v
  }

  i16(): number {
    if (this.offset + 2 > this.length) return 0
    const v = this.view.getInt16(this.offset, false)
    this.offset += 2
    return v
  }

  u32(): number {
    if (this.offset + 4 > this.length) return 0
    const v = this.view.getUint32(this.offset, false)
    this.offset += 4
    return v
  }

  i32(): number {
    if (this.offset + 4 > this.length) return 0
    const v = this.view.getInt32(this.offset, false)
    this.offset += 4
    return v
  }

  ascii(len: number): string {
    const end = Math.min(this.length, this.offset + len)
    let str = ''
    for (let i = this.offset; i < end; i++) {
      str += String.fromCharCode(this.bytes[i])
    }
    this.offset = end
    return str
  }

  readBytes(len: number): Uint8Array {
    const end = Math.min(this.length, this.offset + len)
    const slice = this.bytes.subarray(this.offset, end)
    this.offset = end
    return slice
  }

  readUnicodeString(): string {
    const charCount = this.u32()
    if (charCount === 0 || charCount > 512) return ''
    let s = ''
    for (let i = 0; i < charCount; i++) {
      const code = this.u16()
      if (code !== 0) s += String.fromCharCode(code)
    }
    return s.trim()
  }
}

/**
 * Decode PackBits RLE scanline data (Photoshop compression = 1).
 * For each row, the scanline byte counts are stored first as uint16[height].
 */
function decodePackBitsRows(
  reader: BinaryReader,
  width: number,
  height: number,
  bytesPerPixel: number
): Uint8Array {
  const rowByteCounts = new Uint16Array(height)
  for (let y = 0; y < height; y++) {
    rowByteCounts[y] = reader.u16()
  }

  const rowBytes = width * bytesPerPixel
  const out = new Uint8Array(height * rowBytes)

  for (let y = 0; y < height; y++) {
    const packedLen = rowByteCounts[y]
    const rowEnd = Math.min(reader.length, reader.offset + packedLen)
    let dst = y * rowBytes
    const dstLimit = dst + rowBytes

    while (reader.offset < rowEnd && dst < dstLimit) {
      const n = reader.i8()
      if (n >= 0) {
        // Copy next n + 1 literal bytes
        const count = n + 1
        for (let i = 0; i < count && reader.offset < rowEnd && dst < dstLimit; i++) {
          out[dst++] = reader.u8()
        }
      } else if (n !== -128) {
        // Repeat next byte (-n + 1) times
        const count = -n + 1
        const val = reader.u8()
        for (let i = 0; i < count && dst < dstLimit; i++) {
          out[dst++] = val
        }
      }
      // n === -128 is a no-op
    }

    // Ensure reader aligns to exact end of this scanline
    reader.seek(rowEnd)
  }

  return out
}

/**
 * Convert raw 8-bit or 16-bit big-endian grayscale sample buffer to Uint8ClampedArray alpha mask.
 */
function samplesToAlphaMask(
  raw: Uint8Array,
  width: number,
  height: number,
  depth: number
): Uint8ClampedArray {
  const pixelCount = width * height
  const mask = new Uint8ClampedArray(pixelCount)

  if (depth === 16) {
    for (let i = 0; i < pixelCount; i++) {
      const idx = i * 2
      mask[i] = idx < raw.length ? raw[idx] : 0
    }
  } else {
    const len = Math.min(pixelCount, raw.length)
    mask.set(raw.subarray(0, len))
  }

  return mask
}

/**
 * Generate a circular soft/hard brush mask for ABR v1/v2 computed brushes.
 */
function buildComputedBrushMask(diameter: number, hardnessPct: number): {
  width: number
  height: number
  alphaMask: Uint8ClampedArray
} {
  const size = Math.max(4, Math.min(512, Math.round(diameter)))
  const mask = new Uint8ClampedArray(size * size)
  const r = size / 2
  const hardness = Math.max(0, Math.min(1, hardnessPct / 100))

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - r
      const dy = y + 0.5 - r
      const dist = Math.sqrt(dx * dx + dy * dy) / r
      if (dist >= 1) {
        mask[y * size + x] = 0
      } else if (dist <= hardness) {
        mask[y * size + x] = 255
      } else {
        const t = (dist - hardness) / Math.max(0.0001, 1 - hardness)
        // Smoothstep falloff
        const alpha = 1 - t * t * (3 - 2 * t)
        mask[y * size + x] = Math.round(alpha * 255)
      }
    }
  }

  return { width: size, height: size, alphaMask: mask }
}

function parseAbrV1V2(reader: BinaryReader, version: number, baseName: string): AbrParseResult {
  const count = reader.u16()
  const brushes: ParsedAbrBrush[] = []
  const warnings: string[] = []

  for (let i = 0; i < count && reader.remaining >= 6; i++) {
    const brushType = reader.u16()
    const brushSize = reader.u32()
    const brushEnd = reader.offset + brushSize

    if (brushEnd > reader.length) {
      warnings.push(`Brush #${i + 1} truncated (expected ${brushSize} bytes).`)
      break
    }

    if (brushType === 1) {
      // Computed brush
      reader.skip(4) // misc
      reader.skip(2) // spacing
      let name = `${baseName} #${i + 1}`
      if (version === 2) {
        const parsedName = reader.readUnicodeString()
        if (parsedName) name = parsedName
      }
      const diameter = reader.u16() || 32
      const _roundness = reader.u16()
      const _angle = reader.i16()
      const hardness = reader.u16()
      const { width, height, alphaMask } = buildComputedBrushMask(diameter, hardness)
      brushes.push({ name, width, height, alphaMask })
    } else if (brushType === 2) {
      // Sampled brush
      reader.skip(4) // misc
      reader.skip(2) // spacing
      let name = `${baseName} #${i + 1}`
      if (version === 2) {
        const parsedName = reader.readUnicodeString()
        if (parsedName) name = parsedName
      }
      reader.skip(1) // antialiasing flag
      reader.skip(8) // short bounds (top, left, bottom, right as int16)
      const top = reader.i32()
      const left = reader.i32()
      const bottom = reader.i32()
      const right = reader.i32()
      const depth = reader.u16()
      const compression = reader.u8()

      const width = right - left
      const height = bottom - top

      if (width > 0 && height > 0 && width <= MAX_BRUSH_DIM && height <= MAX_BRUSH_DIM) {
        const bytesPerPixel = depth === 16 ? 2 : 1
        let raw: Uint8Array
        if (compression === 1) {
          raw = decodePackBitsRows(reader, width, height, bytesPerPixel)
        } else {
          raw = reader.readBytes(width * height * bytesPerPixel)
        }
        const alphaMask = samplesToAlphaMask(raw, width, height, depth)
        brushes.push({ name, width, height, alphaMask })
      } else {
        warnings.push(`Skipped brush #${i + 1} with invalid bounds (${width}x${height}).`)
      }
    }

    reader.seek(brushEnd)
  }

  return { version, subversion: 0, brushes, warnings }
}

/**
 * Extract brush names from an 8BIM 'desc' section by scanning for 'Nm  TEXT' descriptors.
 */
function extractDescBrushNames(descBytes: Uint8Array): string[] {
  const names: string[] = []
  const view = new DataView(descBytes.buffer, descBytes.byteOffset, descBytes.byteLength)

  for (let i = 0; i < descBytes.length - 12; i++) {
    // Look for 'Nm  TEXT' (0x4E 0x6D 0x20 0x20 0x54 0x45 0x58 0x54)
    if (
      descBytes[i] === 0x4e &&
      descBytes[i + 1] === 0x6d &&
      descBytes[i + 2] === 0x20 &&
      descBytes[i + 3] === 0x20 &&
      descBytes[i + 4] === 0x54 &&
      descBytes[i + 5] === 0x45 &&
      descBytes[i + 6] === 0x58 &&
      descBytes[i + 7] === 0x54
    ) {
      const len = view.getUint32(i + 8, false)
      if (len > 0 && len < 128 && i + 12 + len * 2 <= descBytes.length) {
        let name = ''
        for (let c = 0; c < len; c++) {
          const code = view.getUint16(i + 12 + c * 2, false)
          if (code !== 0) name += String.fromCharCode(code)
        }
        const trimmed = name.trim()
        if (trimmed) names.push(trimmed)
      }
    }
  }
  return names
}

function parseAbrV6(
  reader: BinaryReader,
  version: number,
  subversion: number,
  baseName: string
): AbrParseResult {
  const brushes: ParsedAbrBrush[] = []
  const warnings: string[] = []
  let descNames: string[] = []

  // First pass: locate 8BIM chunks ('samp' and 'desc')
  let sampOffset = -1
  let sampSize = 0

  while (reader.remaining >= 12) {
    const sig = reader.ascii(4)
    if (sig !== '8BIM') {
      // Try to resync by searching for next 8BIM
      reader.seek(reader.offset - 3)
      continue
    }
    const tag = reader.ascii(4)
    const sectionSize = reader.u32()
    const sectionStart = reader.offset
    const sectionEnd = Math.min(reader.length, sectionStart + sectionSize)

    if (tag === 'samp') {
      sampOffset = sectionStart
      sampSize = sectionSize
    } else if (tag === 'desc') {
      const descBytes = reader.readBytes(sectionSize)
      descNames = extractDescBrushNames(descBytes)
    }

    // 8BIM sections are padded to even or 4-byte boundaries
    reader.seek(sectionEnd)
    if (sectionSize % 2 !== 0 && reader.remaining > 0) {
      // Only skip pad byte if next byte isn't '8'
      const peek = reader.u8()
      if (peek === 0x38) {
        reader.seek(reader.offset - 1)
      }
    }
  }

  if (sampOffset < 0 || sampSize === 0) {
    warnings.push('No sampled brush ("samp") section found in ABR v6 file.')
    return { version, subversion, brushes, warnings }
  }

  const sampEnd = Math.min(reader.length, sampOffset + sampSize)
  reader.seek(sampOffset)

  let brushIndex = 0
  while (reader.offset + 4 < sampEnd) {
    const brushSize = reader.u32()
    if (brushSize === 0 || reader.offset + brushSize > sampEnd + 4) {
      break
    }

    const brushStart = reader.offset
    // Each brush entry in 'samp' is padded to a 4-byte multiple
    const paddedSize = Math.ceil(brushSize / 4) * 4
    const nextBrushPos = Math.min(sampEnd, brushStart + paddedSize)

    // Pascal string identifier (usually UUID like "$f0a3...")
    const idLen = reader.u8()
    reader.skip(idLen)

    // Subversion header skip:
    // v6.1: 10 bytes unknown (actually 4+2+4? Standard GIMP/Krita ABR loader uses 47 for 6.1 and 264 for 6.2 after Pascal string, or 10 vs 264)
    // Wait: let's handle exact standard GIMP abr-load.c layout:
    // In GIMP abr_brush_load_v6:
    //   1. brush_size (u32)
    //   2. Pascal string: len (u8) + len bytes
    //   3. If subversion === 1: skip 10 bytes (Wait: GIMP skips 47? No: GIMP skips 10 for 6.1, 264 for 6.2!)
    //   Let's verify: in v6.1 there are 10 bytes before top/left/bottom/right. In v6.2 there are 264 bytes before top/left/bottom/right.
    //   To be extra resilient across Photoshop CS..CC variants, we try the standard skip first, and if bounds are invalid, probe both offsets!
    const primarySkip = subversion === 1 ? 10 : 264
    const fallbackSkips = subversion === 1 ? [264, 47, 0] : [10, 47, 263, 265]
    const afterIdPos = reader.offset

    let parsed = false
    for (const skipBytes of [primarySkip, ...fallbackSkips]) {
      const candidatePos = afterIdPos + skipBytes
      if (candidatePos + 19 > brushStart + brushSize) continue

      reader.seek(candidatePos)
      const top = reader.i32()
      const left = reader.i32()
      const bottom = reader.i32()
      const right = reader.i32()
      const depth = reader.u16()
      const compression = reader.u8()

      const width = right - left
      const height = bottom - top

      if (
        width > 0 &&
        height > 0 &&
        width <= MAX_BRUSH_DIM &&
        height <= MAX_BRUSH_DIM &&
        (depth === 8 || depth === 16) &&
        (compression === 0 || compression === 1)
      ) {
        const bytesPerPixel = depth === 16 ? 2 : 1
        let raw: Uint8Array
        if (compression === 1) {
          raw = decodePackBitsRows(reader, width, height, bytesPerPixel)
        } else {
          raw = reader.readBytes(width * height * bytesPerPixel)
        }

        const alphaMask = samplesToAlphaMask(raw, width, height, depth)
        const name = descNames[brushIndex] || `${baseName} #${brushIndex + 1}`
        brushes.push({ name, width, height, alphaMask })
        parsed = true
        break
      }
    }

    if (!parsed) {
      warnings.push(`Could not decode sampled brush #${brushIndex + 1} in ABR v6.${subversion}.`)
    }

    brushIndex++
    reader.seek(nextBrushPos)
  }

  return { version, subversion, brushes, warnings }
}

/**
 * Parse a Photoshop .abr binary buffer into usable brush tip alpha masks.
 */
export function parseAbrBuffer(data: Uint8Array, fileName = 'Brush Pack'): AbrParseResult {
  const baseName = fileName.replace(/\.abr$/i, '')
  if (data.byteLength < 6) {
    return { version: 0, subversion: 0, brushes: [], warnings: ['File is too small to be a valid .abr file.'] }
  }

  const reader = new BinaryReader(data)
  const version = reader.u16()

  if (version === 1 || version === 2) {
    return parseAbrV1V2(reader, version, baseName)
  }

  if (version === 6 || version === 7 || version === 10) {
    const subversion = reader.u16()
    return parseAbrV6(reader, version, subversion, baseName)
  }

  return {
    version,
    subversion: 0,
    brushes: [],
    warnings: [`Unsupported .abr version (${version}). Supported versions: v1, v2, v6 (6.1/6.2), v7, v10.`]
  }
}
