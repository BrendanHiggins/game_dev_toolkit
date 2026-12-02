import { Component, For, Show, createEffect, createSignal } from 'solid-js'
import { ArrowLeftRight, ImagePlus, Palette, Sparkles } from 'lucide-solid'
import { hexToRgba, hsvToRgb, rgbToHsv, rgbaToHex } from '../lib/colorMath'
import type { PaintSource, TextureItem } from '../lib/types'

const QUICK_PALETTE = [
  '#000000',
  '#1d2b53',
  '#7e2553',
  '#008751',
  '#ab5236',
  '#5f574f',
  '#c2c3c7',
  '#fff1e8',
  '#ff004d',
  '#ffa300',
  '#ffec27',
  '#00e436',
  '#29adff',
  '#83769c',
  '#ff77a8',
  '#ffccaa'
]

interface ColorTexturePanelProps {
  fgHex: string
  bgHex: string
  recentColors: string[]
  paintSource: PaintSource
  textures: TextureItem[]
  activeTextureId: string
  textureScale: number
  onChangeFg: (hex: string) => void
  onSwapColors: () => void
  onChangePaintSource: (src: PaintSource) => void
  onSelectTexture: (id: string) => void
  onChangeTextureScale: (scale: number) => void
  onImportTexture: () => void
}

export const ColorTexturePanel: Component<ColorTexturePanelProps> = (props) => {
  const [hsv, setHsv] = createSignal(rgbToHsv(255, 255, 255))
  const [hexInput, setHexInput] = createSignal(props.fgHex)
  let svBoxRef: HTMLDivElement | undefined

  createEffect(() => {
    const hex = props.fgHex
    setHexInput(hex)
    const { r, g, b } = hexToRgba(hex)
    const next = rgbToHsv(r, g, b)
    setHsv((prev) => ({
      h: next.s === 0 ? prev.h : next.h,
      s: next.s,
      v: next.v
    }))
  })

  const updateFromHsv = (h: number, s: number, v: number) => {
    setHsv({ h, s, v })
    const { r, g, b } = hsvToRgb(h, s, v)
    props.onChangeFg(rgbaToHex(r, g, b))
  }

  const handleSvPointer = (e: PointerEvent) => {
    if (!svBoxRef) return
    const rect = svBoxRef.getBoundingClientRect()
    const s = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100))
    const v = Math.max(0, Math.min(100, (1 - (e.clientY - rect.top) / rect.height) * 100))
    updateFromHsv(hsv().h, s, v)
  }

  const startSvDrag = (e: PointerEvent) => {
    svBoxRef?.setPointerCapture(e.pointerId)
    handleSvPointer(e)
  }

  const moveSvDrag = (e: PointerEvent) => {
    if (e.buttons !== 1) return
    handleSvPointer(e)
  }

  const huePureHex = () => {
    const { r, g, b } = hsvToRgb(hsv().h, 100, 100)
    return rgbaToHex(r, g, b)
  }

  const rgba = () => hexToRgba(props.fgHex)

  const commitHex = () => {
    const cleaned = hexInput().trim()
    if (/^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(cleaned)) {
      const normalized = cleaned.startsWith('#') ? cleaned : `#${cleaned}`
      const { r, g, b } = hexToRgba(normalized)
      props.onChangeFg(rgbaToHex(r, g, b))
    } else {
      setHexInput(props.fgHex)
    }
  }

  return (
    <div class="flex flex-col border-b border-[var(--border-color)] bg-[var(--bg-panel)]">
      {/* Header tabs — also controls active paint/fill source */}
      <div class="flex items-center justify-between border-b border-[var(--border-color)] bg-[var(--bg-panel-header)] px-2 py-1">
        <div class="flex items-center gap-1">
          <button
            class={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition ${
              props.paintSource === 'color'
                ? 'bg-[var(--accent-color)] text-white'
                : 'text-[var(--text-muted)] hover:bg-white/5 hover:text-white'
            }`}
            onClick={() => props.onChangePaintSource('color')}
          >
            <Palette size={12} />
            Color
          </button>
          <button
            class={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition ${
              props.paintSource === 'texture'
                ? 'bg-[var(--accent-color)] text-white'
                : 'text-[var(--text-muted)] hover:bg-white/5 hover:text-white'
            }`}
            onClick={() => props.onChangePaintSource('texture')}
          >
            <Sparkles size={12} />
            Textures
          </button>
        </div>
      </div>

      <Show when={props.paintSource === 'color'}>
        <div class="flex flex-col gap-2 p-2.5">
          {/* SV Picker Square */}
          <div
            ref={svBoxRef}
            onPointerDown={startSvDrag}
            onPointerMove={moveSvDrag}
            class="relative h-28 w-full cursor-crosshair overflow-hidden rounded border border-[var(--border-color)]"
            style={{
              background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${huePureHex()})`
            }}
          >
            <div
              class="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_2px_rgba(0,0,0,0.9)]"
              style={{
                left: `${hsv().s}%`,
                top: `${100 - hsv().v}%`
              }}
            />
          </div>

          {/* Hue Slider */}
          <div class="flex items-center gap-2">
            <span class="w-4 text-[10px] text-[var(--text-muted)]">H</span>
            <input
              type="range"
              min="0"
              max="359"
              value={Math.round(hsv().h)}
              onInput={(e) => updateFromHsv(Number(e.currentTarget.value), hsv().s, hsv().v)}
              class="h-2.5 flex-1 cursor-pointer appearance-none rounded"
              style={{
                background:
                  'linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)'
              }}
            />
          </div>

          {/* FG/BG Swatches + Swap + Hex + RGB Readout */}
          <div class="flex items-center gap-1.5">
            <div class="relative h-7 w-7 shrink-0">
              <button
                type="button"
                title={`Background: ${props.bgHex} (click to swap)`}
                onClick={props.onSwapColors}
                class="absolute right-0 bottom-0 h-4 w-4 rounded-[2px] border border-white/40 transition hover:border-white"
                style={{ background: props.bgHex }}
              />
              <div
                title={`Foreground: ${props.fgHex}`}
                class="absolute top-0 left-0 h-4 w-4 rounded-[2px] border-2 border-white shadow"
                style={{ background: props.fgHex }}
              />
            </div>
            <button
              type="button"
              title="Swap Foreground / Background (X)"
              class="shrink-0 rounded p-1 text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
              onClick={props.onSwapColors}
            >
              <ArrowLeftRight size={12} />
            </button>
            <input
              type="text"
              value={hexInput()}
              onInput={(e) => setHexInput(e.currentTarget.value)}
              onBlur={commitHex}
              onKeyDown={(e) => e.key === 'Enter' && commitHex()}
              class="w-[70px] rounded border border-[var(--border-color)] bg-[var(--bg-input)] px-1.5 py-0.5 font-mono text-[11px] uppercase text-white outline-none focus:border-[var(--accent-color)]"
            />
            <div class="flex flex-1 justify-end gap-1 font-mono text-[10px] text-[var(--text-muted)]">
              <span>R:{rgba().r}</span>
              <span>G:{rgba().g}</span>
              <span>B:{rgba().b}</span>
            </div>
          </div>

          {/* Quick Palette (Aseprite-inspired PICO-8 16-color swatches) */}
          <div class="grid grid-cols-8 gap-1">
            <For each={QUICK_PALETTE}>
              {(hex) => (
                <button
                  title={hex}
                  class={`h-4 w-full rounded-[2px] border transition ${
                    props.fgHex.toLowerCase() === hex.toLowerCase()
                      ? 'scale-110 border-white'
                      : 'border-black/40 hover:border-white/60'
                  }`}
                  style={{ background: hex }}
                  onClick={() => props.onChangeFg(hex)}
                />
              )}
            </For>
          </div>

          {/* Recent Colors */}
          <Show when={props.recentColors.length > 0}>
            <div class="flex items-center gap-1">
              <span class="text-[10px] text-[var(--text-muted)]">Recent:</span>
              <div class="flex flex-1 gap-1 overflow-hidden">
                <For each={props.recentColors.slice(0, 8)}>
                  {(hex) => (
                    <button
                      title={hex}
                      class="h-3.5 w-3.5 shrink-0 rounded-[2px] border border-white/20 hover:border-white"
                      style={{ background: hex }}
                      onClick={() => props.onChangeFg(hex)}
                    />
                  )}
                </For>
              </div>
            </div>
          </Show>
        </div>
      </Show>

      <Show when={props.paintSource === 'texture'}>
        <div class="flex flex-col gap-2 p-2.5">
          <div class="flex items-center justify-between">
            <span class="text-[11px] text-[var(--text-muted)]">
              Paint &amp; Fill Textures ({props.textures.length})
            </span>
            <button
              class="flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-[11px] text-white transition hover:bg-[var(--accent-color)]"
              onClick={props.onImportTexture}
            >
              <ImagePlus size={12} />
              Import
            </button>
          </div>

          <div class="grid max-h-36 grid-cols-4 gap-1.5 overflow-y-auto pr-0.5">
            <For each={props.textures}>
              {(tex) => {
                const active = () => tex.id === props.activeTextureId
                return (
                  <button
                    title={`${tex.name} (${tex.width}×${tex.height})`}
                    class={`group relative flex flex-col items-center overflow-hidden rounded border p-0.5 transition ${
                      active()
                        ? 'border-[var(--accent-color)] bg-[var(--accent-color)]/20'
                        : 'border-[var(--border-color)] bg-[var(--bg-input)] hover:border-white/40'
                    }`}
                    onClick={() => {
                      props.onSelectTexture(tex.id)
                      props.onChangePaintSource('texture')
                    }}
                  >
                    <img
                      src={tex.thumbnailUrl}
                      alt={tex.name}
                      class="h-11 w-full rounded-[1px] object-cover"
                    />
                    <span class="w-full truncate px-0.5 pt-0.5 text-center text-[9px] text-[var(--text-muted)] group-hover:text-white">
                      {tex.name}
                    </span>
                  </button>
                )
              }}
            </For>
          </div>

          <div class="flex items-center gap-2 pt-0.5">
            <span class="text-[10px] text-[var(--text-muted)]">Tex Scale</span>
            <input
              type="range"
              min="25"
              max="400"
              step="5"
              value={props.textureScale}
              onInput={(e) => props.onChangeTextureScale(Number(e.currentTarget.value))}
              class="flex-1"
            />
            <span class="w-9 text-right font-mono text-[10px] text-white">
              {props.textureScale}%
            </span>
          </div>
        </div>
      </Show>
    </div>
  )
}
