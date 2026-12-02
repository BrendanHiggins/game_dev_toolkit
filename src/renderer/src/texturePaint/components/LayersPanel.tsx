import { Component, For, Show, createMemo, createSignal } from 'solid-js'
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eraser,
  Eye,
  EyeOff,
  GripVertical,
  Layers,
  Lock,
  Merge,
  PaintBucket,
  Plus,
  Trash2,
  Unlock
} from 'lucide-solid'
import { BLEND_MODES, MAX_LAYERS, type BlendMode, type LayerItem } from '../lib/types'

interface LayersPanelProps {
  layers: LayerItem[] // index 0 = bottom, index length-1 = top
  activeLayerId: string
  onSelectLayer: (id: string) => void
  onAddLayer: () => void
  onDuplicateLayer: () => void
  onDeleteLayer: (id: string) => void
  onClearLayer: () => void
  onFillLayer: () => void
  onMergeDown: () => void
  onToggleVisibility: (id: string) => void
  onToggleLock: (id: string) => void
  onRenameLayer: (id: string, name: string) => void
  onChangeBlendMode: (id: string, mode: BlendMode) => void
  onChangeOpacity: (id: string, opacity: number) => void
  onReorderLayer: (fromIndex: number, toIndex: number) => void
}

export const LayersPanel: Component<LayersPanelProps> = (props) => {
  const [draggedId, setDraggedId] = createSignal<string | null>(null)
  const [dragOverId, setDragOverId] = createSignal<string | null>(null)
  const [editingId, setEditingId] = createSignal<string | null>(null)
  const [editName, setEditName] = createSignal('')

  const activeLayer = createMemo(() => props.layers.find((l) => l.id === props.activeLayerId))

  // Visual display is top-to-bottom (reversed from internal bottom-to-top compositing order)
  const displayLayers = createMemo(() => [...props.layers].reverse())

  const canAdd = () => props.layers.length < MAX_LAYERS
  const activeIndex = () => props.layers.findIndex((l) => l.id === props.activeLayerId)

  const handleDrop = (targetId: string) => {
    const srcId = draggedId()
    setDraggedId(null)
    setDragOverId(null)
    if (!srcId || srcId === targetId) return
    const fromIdx = props.layers.findIndex((l) => l.id === srcId)
    const toIdx = props.layers.findIndex((l) => l.id === targetId)
    if (fromIdx >= 0 && toIdx >= 0) {
      props.onReorderLayer(fromIdx, toIdx)
    }
  }

  const commitRename = (id: string) => {
    const trimmed = editName().trim()
    if (trimmed) props.onRenameLayer(id, trimmed)
    setEditingId(null)
  }

  return (
    <div class="flex min-h-[240px] flex-1 flex-col bg-[var(--bg-panel)]">
      {/* Header */}
      <div class="flex items-center justify-between border-b border-[var(--border-color)] bg-[var(--bg-panel-header)] px-2.5 py-1.5">
        <div class="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-white uppercase">
          <Layers size={12} class="text-[var(--accent-color)]" />
          Layers
        </div>
        <span
          class={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
            props.layers.length >= MAX_LAYERS
              ? 'bg-amber-500/20 text-amber-300'
              : 'bg-white/10 text-[var(--text-muted)]'
          }`}
        >
          {props.layers.length} / {MAX_LAYERS}
        </span>
      </div>

      {/* Active Layer Blend Mode & Opacity */}
      <Show when={activeLayer()}>
        {(layer) => (
          <div class="flex flex-col gap-1.5 border-b border-[var(--border-color)] bg-[#1c1c1c] px-2.5 py-2">
            <div class="flex items-center gap-2">
              <span class="w-10 text-[10px] text-[var(--text-muted)]">Blend</span>
              <select
                value={layer().blendMode}
                onChange={(e) =>
                  props.onChangeBlendMode(layer().id, e.currentTarget.value as BlendMode)
                }
                class="flex-1 rounded border border-[var(--border-color)] bg-[var(--bg-input)] px-1.5 py-0.5 text-[11px] text-white outline-none focus:border-[var(--accent-color)]"
              >
                <For each={BLEND_MODES}>
                  {(m) => <option value={m.value}>{m.label}</option>}
                </For>
              </select>
            </div>

            <div class="flex items-center gap-2">
              <span class="w-10 text-[10px] text-[var(--text-muted)]">Opacity</span>
              <input
                type="range"
                min="0"
                max="100"
                value={layer().opacity}
                onInput={(e) => props.onChangeOpacity(layer().id, Number(e.currentTarget.value))}
                class="flex-1"
              />
              <span class="w-8 text-right font-mono text-[10px] text-white">
                {layer().opacity}%
              </span>
            </div>
          </div>
        )}
      </Show>

      {/* Drag-and-drop Layer Stack */}
      <div class="flex-1 overflow-y-auto p-1.5">
        <div class="flex flex-col gap-1">
          <For each={displayLayers()}>
            {(layer) => {
              const isActive = () => layer.id === props.activeLayerId
              const isDragOver = () => dragOverId() === layer.id && draggedId() !== layer.id
              const blendLabel = () =>
                BLEND_MODES.find((m) => m.value === layer.blendMode)?.label ?? 'Normal'

              return (
                <div
                  draggable={true}
                  onDragStart={(e) => {
                    setDraggedId(layer.id)
                    e.dataTransfer?.setData('text/plain', layer.id)
                  }}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setDragOverId(layer.id)
                  }}
                  onDragLeave={() => {
                    if (dragOverId() === layer.id) setDragOverId(null)
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    handleDrop(layer.id)
                  }}
                  onDragEnd={() => {
                    setDraggedId(null)
                    setDragOverId(null)
                  }}
                  onClick={() => props.onSelectLayer(layer.id)}
                  class={`group flex items-center gap-1.5 rounded border px-1.5 py-1 transition ${
                    isActive()
                      ? 'border-[var(--accent-color)] bg-[var(--accent-color)]/20'
                      : 'border-[var(--border-color)] bg-[#1a1a1a] hover:bg-[#242424]'
                  } ${isDragOver() ? 'ring-2 ring-sky-400' : ''}`}
                >
                  <GripVertical
                    size={12}
                    class="shrink-0 cursor-grab text-[var(--text-faint)] group-hover:text-[var(--text-muted)]"
                  />

                  <button
                    title={layer.visible ? 'Hide Layer' : 'Show Layer'}
                    class="shrink-0 rounded p-0.5 text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
                    onClick={(e) => {
                      e.stopPropagation()
                      props.onToggleVisibility(layer.id)
                    }}
                  >
                    {layer.visible ? <Eye size={13} /> : <EyeOff size={13} class="opacity-45" />}
                  </button>

                  {/* Thumbnail */}
                  <div class="dcc-checkerboard-sm h-8 w-8 shrink-0 overflow-hidden rounded-[2px] border border-white/15">
                    <img
                      src={layer.thumbnailUrl}
                      alt=""
                      class="h-full w-full object-contain"
                    />
                  </div>

                  {/* Name & Blend Info */}
                  <div
                    class="min-w-0 flex-1"
                    onDblClick={(e) => {
                      e.stopPropagation()
                      setEditingId(layer.id)
                      setEditName(layer.name)
                    }}
                  >
                    <Show
                      when={editingId() === layer.id}
                      fallback={
                        <div class="truncate text-[11px] font-medium text-white">
                          {layer.name}
                        </div>
                      }
                    >
                      <input
                        type="text"
                        autofocus
                        value={editName()}
                        onInput={(e) => setEditName(e.currentTarget.value)}
                        onBlur={() => commitRename(layer.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename(layer.id)
                          if (e.key === 'Escape') setEditingId(null)
                        }}
                        onClick={(e) => e.stopPropagation()}
                        class="w-full rounded border border-[var(--accent-color)] bg-[var(--bg-input)] px-1 py-0 text-[11px] text-white outline-none"
                      />
                    </Show>
                    <div class="flex items-center gap-1.5 text-[9px] text-[var(--text-muted)]">
                      <span>{blendLabel()}</span>
                      <span>•</span>
                      <span>{layer.opacity}%</span>
                    </div>
                  </div>

                  <button
                    title={layer.locked ? 'Unlock Layer' : 'Lock Layer'}
                    class={`shrink-0 rounded p-0.5 transition ${
                      layer.locked
                        ? 'text-amber-400 hover:bg-white/10'
                        : 'text-[var(--text-faint)] opacity-0 group-hover:opacity-100 hover:bg-white/10 hover:text-white'
                    }`}
                    onClick={(e) => {
                      e.stopPropagation()
                      props.onToggleLock(layer.id)
                    }}
                  >
                    {layer.locked ? <Lock size={11} /> : <Unlock size={11} />}
                  </button>
                </div>
              )
            }}
          </For>
        </div>
      </div>

      {/* Layer Actions Footer */}
      <div class="flex items-center justify-between border-t border-[var(--border-color)] bg-[var(--bg-panel-header)] px-2 py-1.5">
        <div class="flex items-center gap-0.5">
          <button
            disabled={!canAdd()}
            title={canAdd() ? 'New Layer' : `Maximum ${MAX_LAYERS} layers reached`}
            class="rounded p-1 text-white hover:bg-[var(--accent-color)] disabled:opacity-35"
            onClick={props.onAddLayer}
          >
            <Plus size={14} />
          </button>
          <button
            disabled={!canAdd()}
            title="Duplicate Active Layer"
            class="rounded p-1 text-[var(--text-muted)] hover:bg-white/10 hover:text-white disabled:opacity-35"
            onClick={props.onDuplicateLayer}
          >
            <Copy size={13} />
          </button>
          <button
            title="Fill Entire Layer / Selection"
            class="rounded p-1 text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
            onClick={props.onFillLayer}
          >
            <PaintBucket size={13} />
          </button>
          <button
            disabled={activeIndex() <= 0}
            title="Merge Down"
            class="rounded p-1 text-[var(--text-muted)] hover:bg-white/10 hover:text-white disabled:opacity-35"
            onClick={props.onMergeDown}
          >
            <Merge size={13} />
          </button>
          <button
            title="Clear Layer / Selection"
            class="rounded p-1 text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
            onClick={props.onClearLayer}
          >
            <Eraser size={13} />
          </button>
        </div>

        <div class="flex items-center gap-0.5">
          <button
            disabled={activeIndex() >= props.layers.length - 1}
            title="Move Layer Up"
            class="rounded p-1 text-[var(--text-muted)] hover:bg-white/10 hover:text-white disabled:opacity-35"
            onClick={() => {
              const idx = activeIndex()
              if (idx < props.layers.length - 1) props.onReorderLayer(idx, idx + 1)
            }}
          >
            <ArrowUp size={13} />
          </button>
          <button
            disabled={activeIndex() <= 0}
            title="Move Layer Down"
            class="rounded p-1 text-[var(--text-muted)] hover:bg-white/10 hover:text-white disabled:opacity-35"
            onClick={() => {
              const idx = activeIndex()
              if (idx > 0) props.onReorderLayer(idx, idx - 1)
            }}
          >
            <ArrowDown size={13} />
          </button>
          <button
            disabled={props.layers.length <= 1}
            title="Delete Active Layer"
            class="rounded p-1 text-[var(--text-muted)] hover:bg-red-500/20 hover:text-red-400 disabled:opacity-35"
            onClick={() => props.onDeleteLayer(props.activeLayerId)}
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  )
}
