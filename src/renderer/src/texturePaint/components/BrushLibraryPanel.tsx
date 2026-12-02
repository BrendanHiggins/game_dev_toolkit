import { Component, For, Show, createMemo, createSignal } from 'solid-js'
import { Brush, FolderOpen, Search, Trash2 } from 'lucide-solid'
import type { BrushTip } from '../lib/types'

interface BrushLibraryPanelProps {
  brushes: BrushTip[]
  activeBrushId: string
  onSelectBrush: (id: string) => void
  onLoadAbr: () => void
  onRemovePack: (packName: string) => void
}

export const BrushLibraryPanel: Component<BrushLibraryPanelProps> = (props) => {
  const [selectedPack, setSelectedPack] = createSignal<string>('ALL')
  const [query, setQuery] = createSignal('')

  const packs = createMemo(() => {
    const names = new Set<string>()
    for (const b of props.brushes) names.add(b.packName)
    return Array.from(names)
  })

  const filteredBrushes = createMemo(() => {
    const q = query().trim().toLowerCase()
    const pack = selectedPack()
    return props.brushes.filter((b) => {
      if (pack !== 'ALL' && b.packName !== pack) return false
      if (q && !b.name.toLowerCase().includes(q) && !b.packName.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  })

  const canDeleteSelectedPack = () =>
    selectedPack() !== 'ALL' && selectedPack() !== 'Built-in Presets'

  return (
    <div class="flex min-h-0 flex-1 flex-col border-b border-[var(--border-color)] bg-[var(--bg-panel)]">
      {/* Panel Header */}
      <div class="flex items-center justify-between border-b border-[var(--border-color)] bg-[var(--bg-panel-header)] px-2.5 py-1.5">
        <div class="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-white uppercase">
          <Brush size={12} class="text-[var(--accent-color)]" />
          Brush Library
          <span class="rounded bg-white/10 px-1 font-mono text-[10px] font-normal text-[var(--text-muted)]">
            {props.brushes.length}
          </span>
        </div>

        <button
          title="Load Photoshop .abr brush pack into library"
          class="flex items-center gap-1 rounded bg-[var(--accent-color)] px-2 py-0.5 text-[11px] font-medium text-white transition hover:bg-[var(--accent-hover)]"
          onClick={props.onLoadAbr}
        >
          <FolderOpen size={12} />
          Load .ABR
        </button>
      </div>

      {/* Pack filter & search */}
      <div class="flex items-center gap-1.5 border-b border-[var(--border-color)] px-2 py-1.5">
        <select
          value={selectedPack()}
          onChange={(e) => setSelectedPack(e.currentTarget.value)}
          class="min-w-0 flex-1 rounded border border-[var(--border-color)] bg-[var(--bg-input)] px-1.5 py-0.5 text-[11px] text-white outline-none focus:border-[var(--accent-color)]"
        >
          <option value="ALL">All Packs ({props.brushes.length})</option>
          <For each={packs()}>{(pack) => <option value={pack}>{pack}</option>}</For>
        </select>

        <Show when={canDeleteSelectedPack()}>
          <button
            title={`Remove pack "${selectedPack()}"`}
            class="rounded p-1 text-[var(--text-muted)] hover:bg-red-500/20 hover:text-red-400"
            onClick={() => {
              const pack = selectedPack()
              setSelectedPack('ALL')
              props.onRemovePack(pack)
            }}
          >
            <Trash2 size={12} />
          </button>
        </Show>

        <div class="relative w-24">
          <Search
            size={11}
            class="pointer-events-none absolute top-1/2 left-1.5 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input
            type="text"
            placeholder="Filter..."
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
            class="w-full rounded border border-[var(--border-color)] bg-[var(--bg-input)] py-0.5 pr-1.5 pl-5 text-[11px] text-white outline-none focus:border-[var(--accent-color)]"
          />
        </div>
      </div>

      {/* Brush Tip Grid */}
      <div class="grid flex-1 grid-cols-4 content-start gap-1.5 overflow-y-auto p-2">
        <For each={filteredBrushes()}>
          {(brush) => {
            const active = () => brush.id === props.activeBrushId
            return (
              <button
                title={`${brush.name}\nPack: ${brush.packName}\nTip: ${brush.width}×${brush.height}px`}
                class={`group relative flex flex-col items-center rounded border p-1 transition ${
                  active()
                    ? 'border-[var(--accent-color)] bg-[var(--accent-color)]/20 ring-1 ring-[var(--accent-color)]/50'
                    : 'border-[var(--border-color)] bg-[#161616] hover:border-white/35 hover:bg-[#1d1d1d]'
                }`}
                onClick={() => props.onSelectBrush(brush.id)}
              >
                <div class="flex h-10 w-10 items-center justify-center">
                  <img
                    src={brush.thumbnailUrl}
                    alt={brush.name}
                    class="max-h-10 max-w-10 object-contain"
                  />
                </div>
                <span class="w-full truncate pt-0.5 text-center text-[9px] text-[var(--text-muted)] group-hover:text-white">
                  {brush.name}
                </span>
                <Show when={brush.source === 'abr'}>
                  <span class="absolute top-0.5 right-0.5 rounded bg-black/70 px-1 text-[8px] font-semibold text-sky-300">
                    ABR
                  </span>
                </Show>
              </button>
            )
          }}
        </For>
      </div>
    </div>
  )
}
