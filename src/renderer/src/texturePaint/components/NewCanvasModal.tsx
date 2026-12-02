import { Component, For, Show, createEffect, createSignal } from 'solid-js'
import { FolderOpen, Image as ImageIcon, X } from 'lucide-solid'

const PRESETS = [
  { label: 'Sprite 64×64', w: 64, h: 64 },
  { label: 'Tile 256×256', w: 256, h: 256 },
  { label: 'Texture 512×512', w: 512, h: 512 },
  { label: 'Texture 1024×1024', w: 1024, h: 1024 },
  { label: 'HD 1280×720', w: 1280, h: 720 },
  { label: 'Full HD 1920×1080', w: 1920, h: 1080 }
]

export interface NewDocumentSourceImage {
  fileName: string
  dataUrl: string
  width: number
  height: number
  image: HTMLImageElement
}

interface NewCanvasModalProps {
  open: boolean
  currentWidth: number
  currentHeight: number
  onClose: () => void
  onCreate: (
    width: number,
    height: number,
    fillBg: 'transparent' | 'white' | 'dark',
    sourceImage?: NewDocumentSourceImage
  ) => void
}

export const NewCanvasModal: Component<NewCanvasModalProps> = (props) => {
  const [width, setWidth] = createSignal(props.currentWidth)
  const [height, setHeight] = createSignal(props.currentHeight)
  const [fillBg, setFillBg] = createSignal<'transparent' | 'white' | 'dark'>('transparent')
  const [sourceImage, setSourceImage] = createSignal<NewDocumentSourceImage | null>(null)
  const [includeImage, setIncludeImage] = createSignal(true)

  createEffect(() => {
    if (props.open) {
      setWidth(props.currentWidth)
      setHeight(props.currentHeight)
      setSourceImage(null)
      setIncludeImage(true)
    }
  })

  const loadFromDataUrl = (dataUrl: string, fileName: string) => {
    const img = new Image()
    img.onload = () => {
      const clampedW = Math.max(8, Math.min(4096, img.naturalWidth || img.width))
      const clampedH = Math.max(8, Math.min(4096, img.naturalHeight || img.height))
      setSourceImage({
        fileName,
        dataUrl,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        image: img
      })
      setWidth(clampedW)
      setHeight(clampedH)
      setIncludeImage(true)
    }
    img.src = dataUrl
  }

  const handleBrowseImage = async () => {
    if (window.api?.openImage) {
      const res = await window.api.openImage()
      if (res.canceled || !res.dataUrl) return
      loadFromDataUrl(res.dataUrl, res.fileName ?? 'image.png')
      return
    }

    // Fallback for non-Electron preview
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/png,image/jpeg,image/webp,image/bmp'
    input.onchange = () => {
      const file = input.files?.[0]
      if (!file) return
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          loadFromDataUrl(reader.result, file.name)
        }
      }
      reader.readAsDataURL(file)
    }
    input.click()
  }

  const handleSubmit = (e: Event) => {
    e.preventDefault()
    const w = Math.max(8, Math.min(4096, Math.round(width())))
    const h = Math.max(8, Math.min(4096, Math.round(height())))
    const src = sourceImage()
    props.onCreate(w, h, fillBg(), src && includeImage() ? src : undefined)
    props.onClose()
  }

  return (
    <Show when={props.open}>
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-[1px]">
        <form
          onSubmit={handleSubmit}
          class="w-[400px] overflow-hidden rounded border border-[var(--border-color)] bg-[var(--bg-panel)] shadow-2xl"
        >
          <div class="flex items-center justify-between border-b border-[var(--border-color)] bg-[var(--bg-panel-header)] px-3 py-2">
            <span class="text-xs font-semibold tracking-wide text-white uppercase">
              New Document
            </span>
            <button
              type="button"
              class="rounded p-0.5 text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
              onClick={props.onClose}
            >
              <X size={14} />
            </button>
          </div>

          <div class="flex flex-col gap-3 p-3.5">
            {/* Start From Image File */}
            <div>
              <div class="mb-1.5 text-[10px] font-medium text-[var(--text-muted)] uppercase">
                From Image on Disk
              </div>
              <Show
                when={sourceImage()}
                fallback={
                  <button
                    type="button"
                    class="flex w-full items-center justify-center gap-2 rounded border border-dashed border-[var(--border-color)] bg-[var(--bg-input)] px-3 py-2 text-[11px] text-[var(--text-muted)] transition hover:border-[var(--accent-color)] hover:text-white"
                    onClick={handleBrowseImage}
                  >
                    <FolderOpen size={14} class="text-[var(--accent-color)]" />
                    Load Image File as Preset (Matches Resolution)...
                  </button>
                }
              >
                {(img) => (
                  <div class="flex flex-col gap-2 rounded border border-[var(--accent-color)]/60 bg-[var(--accent-color)]/10 p-2">
                    <div class="flex items-center gap-2">
                      <div class="dcc-checkerboard-sm h-10 w-10 shrink-0 overflow-hidden rounded border border-white/15">
                        <img
                          src={img().dataUrl}
                          alt={img().fileName}
                          class="h-full w-full object-contain"
                        />
                      </div>
                      <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-1 truncate text-[11px] font-medium text-white">
                          <ImageIcon size={11} class="shrink-0 text-sky-300" />
                          <span class="truncate">{img().fileName}</span>
                        </div>
                        <div class="font-mono text-[10px] text-sky-300">
                          {img().width} × {img().height} px
                        </div>
                      </div>
                      <button
                        type="button"
                        title="Choose a different image"
                        class="rounded border border-[var(--border-color)] bg-[var(--bg-input)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)] hover:text-white"
                        onClick={handleBrowseImage}
                      >
                        Change
                      </button>
                      <button
                        type="button"
                        title="Clear image"
                        class="rounded p-1 text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
                        onClick={() => setSourceImage(null)}
                      >
                        <X size={12} />
                      </button>
                    </div>

                    <label class="flex cursor-pointer items-center gap-1.5 text-[11px] text-[var(--text-main)]">
                      <input
                        type="checkbox"
                        checked={includeImage()}
                        onChange={(e) => setIncludeImage(e.currentTarget.checked)}
                      />
                      Include image pixels as base layer
                    </label>
                  </div>
                )}
              </Show>
            </div>

            <div>
              <div class="mb-1.5 text-[10px] font-medium text-[var(--text-muted)] uppercase">
                Quick Presets
              </div>
              <div class="grid grid-cols-2 gap-1.5">
                <For each={PRESETS}>
                  {(p) => (
                    <button
                      type="button"
                      class={`rounded border px-2 py-1 text-left text-[11px] transition ${
                        width() === p.w && height() === p.h
                          ? 'border-[var(--accent-color)] bg-[var(--accent-color)]/20 text-white'
                          : 'border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-muted)] hover:border-white/30 hover:text-white'
                      }`}
                      onClick={() => {
                        setWidth(p.w)
                        setHeight(p.h)
                      }}
                    >
                      {p.label}
                    </button>
                  )}
                </For>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2.5">
              <label class="flex flex-col gap-1">
                <span class="text-[10px] text-[var(--text-muted)]">Width (px)</span>
                <input
                  type="number"
                  min="8"
                  max="4096"
                  value={width()}
                  onInput={(e) => setWidth(Number(e.currentTarget.value))}
                  class="rounded border border-[var(--border-color)] bg-[var(--bg-input)] px-2 py-1 font-mono text-xs text-white outline-none focus:border-[var(--accent-color)]"
                />
              </label>

              <label class="flex flex-col gap-1">
                <span class="text-[10px] text-[var(--text-muted)]">Height (px)</span>
                <input
                  type="number"
                  min="8"
                  max="4096"
                  value={height()}
                  onInput={(e) => setHeight(Number(e.currentTarget.value))}
                  class="rounded border border-[var(--border-color)] bg-[var(--bg-input)] px-2 py-1 font-mono text-xs text-white outline-none focus:border-[var(--accent-color)]"
                />
              </label>
            </div>

            <div>
              <div class="mb-1 text-[10px] text-[var(--text-muted)]">Background Layer</div>
              <div class="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['transparent', 'Transparent'],
                    ['white', 'White'],
                    ['dark', 'Dark Slate']
                  ] as const
                ).map(([val, label]) => (
                  <button
                    type="button"
                    class={`rounded border py-1 text-[11px] transition ${
                      fillBg() === val
                        ? 'border-[var(--accent-color)] bg-[var(--accent-color)]/20 text-white'
                        : 'border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-muted)] hover:text-white'
                    }`}
                    onClick={() => setFillBg(val)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div class="flex justify-end gap-2 border-t border-[var(--border-color)] bg-[var(--bg-panel-header)] px-3 py-2">
            <button
              type="button"
              class="rounded border border-[var(--border-color)] px-3 py-1 text-xs text-[var(--text-muted)] hover:text-white"
              onClick={props.onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              class="rounded bg-[var(--accent-color)] px-3 py-1 text-xs font-medium text-white hover:bg-[var(--accent-hover)]"
            >
              {sourceImage() && includeImage() ? 'Create From Image' : 'Create Canvas'}
            </button>
          </div>
        </form>
      </div>
    </Show>
  )
}
