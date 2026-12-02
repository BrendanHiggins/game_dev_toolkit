import { describe, expect, it } from 'vitest'
import { parseAbrBuffer } from '../../../src/renderer/src/texturePaint/lib/abrParser'

function writeU16(arr: number[], v: number) {
  arr.push((v >> 8) & 0xff, v & 0xff)
}

function writeU32(arr: number[], v: number) {
  arr.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff)
}

function writeAscii(arr: number[], s: string) {
  for (let i = 0; i < s.length; i++) arr.push(s.charCodeAt(i))
}

describe('parseAbrBuffer', () => {
  it('parses an ABR v1 sampled raw 8-bit brush', () => {
    const body: number[] = []
    // misc(4) + spacing(2) + antialias(1) + shortBounds(8)
    for (let i = 0; i < 15; i++) body.push(0)
    // int32 bounds: top=0, left=0, bottom=2, right=2
    writeU32(body, 0)
    writeU32(body, 0)
    writeU32(body, 2)
    writeU32(body, 2)
    // depth = 8
    writeU16(body, 8)
    // compression = 0 (raw)
    body.push(0)
    // 2x2 pixel mask
    body.push(10, 80, 160, 255)

    const bytes: number[] = []
    writeU16(bytes, 1) // version 1
    writeU16(bytes, 1) // 1 brush
    writeU16(bytes, 2) // type = sampled
    writeU32(bytes, body.length)
    bytes.push(...body)

    const res = parseAbrBuffer(new Uint8Array(bytes), 'test_v1.abr')
    expect(res.version).toBe(1)
    expect(res.brushes).toHaveLength(1)
    expect(res.brushes[0].width).toBe(2)
    expect(res.brushes[0].height).toBe(2)
    expect(Array.from(res.brushes[0].alphaMask)).toEqual([10, 80, 160, 255])
  })

  it('parses an ABR v6.1 8BIM samp brush with PackBits RLE and desc name', () => {
    // Build a 4x2 brush where row 0 is [255,255,255,255] (RLE: -3, 255) and row 1 is [10,20,30,40] (RLE: 3, 10,20,30,40)
    const brushPayload: number[] = []
    // Pascal UUID string (len 4 + "test")
    brushPayload.push(4)
    writeAscii(brushPayload, 'test')
    // v6.1 10-byte header skip
    for (let i = 0; i < 10; i++) brushPayload.push(0)
    // bounds: top=0, left=0, bottom=2, right=4
    writeU32(brushPayload, 0)
    writeU32(brushPayload, 0)
    writeU32(brushPayload, 2)
    writeU32(brushPayload, 4)
    // depth = 8, compression = 1 (PackBits)
    writeU16(brushPayload, 8)
    brushPayload.push(1)
    // Row byte counts: row0=2 bytes, row1=5 bytes
    writeU16(brushPayload, 2)
    writeU16(brushPayload, 5)
    // Row 0: repeat 255 four times -> n = -3 (0xfd), val = 255
    brushPayload.push(0xfd, 255)
    // Row 1: 4 literal bytes -> n = 3, 10, 20, 30, 40
    brushPayload.push(3, 10, 20, 30, 40)

    const sampData: number[] = []
    writeU32(sampData, brushPayload.length)
    sampData.push(...brushPayload)
    while (sampData.length % 4 !== 0) sampData.push(0)

    // Build minimal 'desc' section containing 'Nm  TEXT' + UTF-16BE "InkTip\0"
    const descData: number[] = []
    writeAscii(descData, 'Nm  TEXT')
    const nameStr = 'InkTip\0'
    writeU32(descData, nameStr.length)
    for (let i = 0; i < nameStr.length; i++) writeU16(descData, nameStr.charCodeAt(i))

    const bytes: number[] = []
    writeU16(bytes, 6) // version 6
    writeU16(bytes, 1) // subversion 1
    // 8BIM samp
    writeAscii(bytes, '8BIMsamp')
    writeU32(bytes, sampData.length)
    bytes.push(...sampData)
    // 8BIM desc
    writeAscii(bytes, '8BIMdesc')
    writeU32(bytes, descData.length)
    bytes.push(...descData)

    const res = parseAbrBuffer(new Uint8Array(bytes), 'modern.abr')
    expect(res.version).toBe(6)
    expect(res.subversion).toBe(1)
    expect(res.brushes).toHaveLength(1)
    expect(res.brushes[0].name).toBe('InkTip')
    expect(res.brushes[0].width).toBe(4)
    expect(res.brushes[0].height).toBe(2)
    expect(Array.from(res.brushes[0].alphaMask)).toEqual([255, 255, 255, 255, 10, 20, 30, 40])
  })

  it('handles unsupported or truncated buffers gracefully', () => {
    const res = parseAbrBuffer(new Uint8Array([0, 99, 0, 1, 0, 0]), 'bad.abr')
    expect(res.brushes).toHaveLength(0)
    expect(res.warnings.length).toBeGreaterThan(0)
  })
})
