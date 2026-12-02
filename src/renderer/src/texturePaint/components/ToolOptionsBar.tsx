import { Component, For, Show } from 'solid-js'
import { PaintBucket, Pipette, Shuffle } from 'lucide-solid'
import { RANDOMIZER_PRESETS } from '../lib/brushEngine'
import {
  COLOR_METRICS,
  type BrushSettings,
  type BrushTip,
  type ColorMetric,
  type FillSettings,
  type SelectionOp,
  type SelectionSettings,
  type ToolId
} from '../lib/types'

interface ToolOptionsBarProps {
  tool: ToolId
  activeBrush: BrushTip | undefined
  brushSettings: BrushSettings
  onUpdateBrush: (patch: Partial<BrushSettings>) => void
  randomizerOpen: boolean
  onToggleRandomizerOpen: () => void
  fillSettings: FillSettings
  onUpdateFill: (patch: Partial<FillSettings>) => void
  onFillEntireLayerNow: () => void
  selectionSettings: SelectionSettings
  onUpdateSelection: (patch: Partial<SelectionSettings>) => void
  onSelectByForegroundColor: () => void
  eyedropperSampleAll: boolean
  onToggleEyedropperSampleAll: (val: boolean) => void
  fgHex: string
}

const SEL_OPS: Array<{ value: SelectionOp; label: string }> = [
  { value: 'replace', label: 'New' },
  { value: 'add', label: 'Add' },
  { value: 'subtract', label: 'Sub' },
  { value: 'intersect', label: 'Int' }
]

export const ToolOptionsBar: Component<ToolOptionsBarProps> = (props) => {
  return (
    <div class="flex h-9 shrink-0 items-center gap-3 overflow-x-auto border-b border-[var(--border-color)] bg-[#1c1c1c] px-3 text-[11px]">
      {/* BRUSH & ERASER OPTIONS */}
      <Show when={props.tool === 'brush' || props.tool === 'eraser'}>
        <span class="font-semibold text-white uppercase">
          {props.tool === 'brush' ? 'Brush' : 'Eraser'}
        </span>
        <span class="max-w-28 truncate rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
          {props.activeBrush?.name ?? 'Default'}
        </span>

        <label class="flex items-center gap-1.5">
          <span class="text-[var(--text-muted)]">Size</span>
          <input
            type="range"
            min="1"
            max="256"
            value={props.brushSettings.size}
            onInput={(e) => props.onUpdateBrush({ size: Number(e.currentTarget.value) })}
            class="w-20"
          />
          <span class="w-8 font-mono text-white">{props.brushSettings.size}px</span>
        </label>

        <label class="flex items-center gap-1.5">
          <span class="text-[var(--text-muted)]">Opacity</span>
          <input
            type="range"
            min="1"
            max="100"
            value={props.brushSettings.opacity}
            onInput={(e) => props.onUpdateBrush({ opacity: Number(e.currentTarget.value) })}
            class="w-16"
          />
          <span class="w-7 font-mono text-white">{props.brushSettings.opacity}%</span>
        </label>

        <label class="flex items-center gap-1.5">
          <span class="text-[var(--text-muted)]">Flow</span>
          <input
            type="range"
            min="1"
            max="100"
            value={props.brushSettings.flow}
            onInput={(e) => props.onUpdateBrush({ flow: Number(e.currentTarget.value) })}
            class="w-14"
          />
          <span class="w-7 font-mono text-white">{props.brushSettings.flow}%</span>
        </label>

        <Show when={props.activeBrush?.kind === 'procedural'}>
          <label class="flex items-center gap-1.5">
            <span class="text-[var(--text-muted)]">Hard</span>
            <input
              type="range"
              min="0"
              max="100"
              value={props.brushSettings.hardness}
              onInput={(e) => props.onUpdateBrush({ hardness: Number(e.currentTarget.value) })}
              class="w-14"
            />
            <span class="w-7 font-mono text-white">{props.brushSettings.hardness}%</span>
          </label>
        </Show>

        <label class="flex items-center gap-1.5">
          <span class="text-[var(--text-muted)]">Spacing</span>
          <input
            type="range"
            min="5"
            max="150"
            value={props.brushSettings.spacing}
            onInput={(e) => props.onUpdateBrush({ spacing: Number(e.currentTarget.value) })}
            class="w-14"
          />
          <span class="w-8 font-mono text-white">{props.brushSettings.spacing}%</span>
        </label>

        <label class="flex items-center gap-1.5">
          <span class="text-[var(--text-muted)]">Angle</span>
          <input
            type="range"
            min="0"
            max="359"
            value={props.brushSettings.angle}
            onInput={(e) => props.onUpdateBrush({ angle: Number(e.currentTarget.value) })}
            class="w-14"
          />
          <span class="w-7 font-mono text-white">{props.brushSettings.angle}°</span>
        </label>

        <label class="flex items-center gap-1.5">
          <span class="text-[var(--text-muted)]">Scatter</span>
          <input
            type="range"
            min="0"
            max="120"
            value={props.brushSettings.scatter}
            onInput={(e) => props.onUpdateBrush({ scatter: Number(e.currentTarget.value) })}
            class="w-14"
          />
          <span class="w-7 font-mono text-white">{props.brushSettings.scatter}%</span>
        </label>

        <button
          type="button"
          title="Open Brush Randomizer (Min / Normal / Max / Ultra presets, limiters & lock-outs)"
          class={`flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition ${
            props.brushSettings.randomizer.enabled
              ? props.brushSettings.randomizer.preset === 'ultra'
                ? 'border-fuchsia-400 bg-fuchsia-600/35 text-white'
                : 'border-[var(--accent-color)] bg-[var(--accent-color)]/30 text-white'
              : props.randomizerOpen
                ? 'border-white/40 bg-white/10 text-white'
                : 'border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-muted)] hover:border-white/30 hover:text-white'
          }`}
          onClick={props.onToggleRandomizerOpen}
        >
          <Shuffle size={11} />
          Random
          <span class="rounded bg-black/40 px-1 font-mono text-[9px] uppercase">
            {!props.brushSettings.randomizer.enabled
              ? 'Off'
              : props.brushSettings.randomizer.preset === 'custom'
                ? 'Custom'
                : props.brushSettings.randomizer.preset === 'off'
                  ? 'Off'
                  : RANDOMIZER_PRESETS[props.brushSettings.randomizer.preset].label}
          </span>
        </button>
      </Show>

      {/* FILL TOOL OPTIONS */}
      <Show when={props.tool === 'fill'}>
        <span class="font-semibold text-white uppercase">Fill Tool</span>

        <div class="flex items-center gap-1 rounded border border-[var(--border-color)] bg-[var(--bg-input)] p-0.5">
          <button
            class={`rounded px-2 py-0.5 text-[10px] ${
              props.fillSettings.scope === 'contiguous'
                ? 'bg-[var(--accent-color)] text-white'
                : 'text-[var(--text-muted)] hover:text-white'
            }`}
            onClick={() => props.onUpdateFill({ scope: 'contiguous' })}
          >
            Flood Fill
          </button>
          <button
            class={`rounded px-2 py-0.5 text-[10px] ${
              props.fillSettings.scope === 'layer'
                ? 'bg-[var(--accent-color)] text-white'
                : 'text-[var(--text-muted)] hover:text-white'
            }`}
            onClick={() => props.onUpdateFill({ scope: 'layer' })}
          >
            Entire Layer
          </button>
        </div>

        <Show when={props.fillSettings.scope === 'contiguous'}>
          <label class="flex items-center gap-1.5">
            <span class="text-[var(--text-muted)]">Tolerance</span>
            <input
              type="range"
              min="0"
              max="100"
              value={props.fillSettings.tolerance}
              onInput={(e) => props.onUpdateFill({ tolerance: Number(e.currentTarget.value) })}
              class="w-20"
            />
            <span class="w-10 font-mono text-white">
              {props.fillSettings.tolerance === 0 ? 'Exact' : `${props.fillSettings.tolerance}%`}
            </span>
          </label>

          <select
            value={props.fillSettings.metric}
            onChange={(e) => props.onUpdateFill({ metric: e.currentTarget.value as ColorMetric })}
            class="rounded border border-[var(--border-color)] bg-[var(--bg-input)] px-1.5 py-0.5 text-[11px] text-white outline-none"
          >
            <For each={COLOR_METRICS}>
              {(m) => <option value={m.value}>{m.label}</option>}
            </For>
          </select>

          <label class="flex cursor-pointer items-center gap-1 text-[var(--text-muted)] hover:text-white">
            <input
              type="checkbox"
              checked={props.fillSettings.sampleAllLayers}
              onChange={(e) =>
                props.onUpdateFill({ sampleAllLayers: e.currentTarget.checked })
              }
            />
            Sample All
          </label>
        </Show>

        <button
          class="ml-auto flex items-center gap-1 rounded bg-[var(--accent-color)] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[var(--accent-hover)]"
          onClick={props.onFillEntireLayerNow}
        >
          <PaintBucket size={12} />
          Fill Layer Now
        </button>
      </Show>

      {/* MAGIC WAND & SELECT BY COLOR */}
      <Show when={props.tool === 'magicWand' || props.tool === 'colorSelect'}>
        <span class="font-semibold text-white uppercase">
          {props.tool === 'magicWand' ? 'Magic Select' : 'Select By Color'}
        </span>

        <div class="flex items-center gap-0.5 rounded border border-[var(--border-color)] bg-[var(--bg-input)] p-0.5">
          <For each={SEL_OPS}>
            {(op) => (
              <button
                class={`rounded px-1.5 py-0.5 text-[10px] ${
                  props.selectionSettings.op === op.value
                    ? 'bg-[var(--accent-color)] text-white'
                    : 'text-[var(--text-muted)] hover:text-white'
                }`}
                onClick={() => props.onUpdateSelection({ op: op.value })}
              >
                {op.label}
              </button>
            )}
          </For>
        </div>

        <label class="flex items-center gap-1.5">
          <span class="text-[var(--text-muted)]">Color Range</span>
          <input
            type="range"
            min="0"
            max="100"
            value={props.selectionSettings.tolerance}
            onInput={(e) =>
              props.onUpdateSelection({ tolerance: Number(e.currentTarget.value) })
            }
            class="w-24"
          />
          <span class="w-12 font-mono text-white">
            {props.selectionSettings.tolerance === 0
              ? 'Exact'
              : `±${props.selectionSettings.tolerance}%`}
          </span>
        </label>

        <label class="flex items-center gap-1.5">
          <span class="text-[var(--text-muted)]">Math</span>
          <select
            value={props.selectionSettings.metric}
            onChange={(e) =>
              props.onUpdateSelection({ metric: e.currentTarget.value as ColorMetric })
            }
            class="rounded border border-[var(--border-color)] bg-[var(--bg-input)] px-1.5 py-0.5 text-[11px] text-white outline-none"
          >
            <For each={COLOR_METRICS}>
              {(m) => (
                <option value={m.value} title={m.desc}>
                  {m.label}
                </option>
              )}
            </For>
          </select>
        </label>

        <label class="flex cursor-pointer items-center gap-1 text-[var(--text-muted)] hover:text-white">
          <input
            type="checkbox"
            checked={props.selectionSettings.sampleAllLayers}
            onChange={(e) =>
              props.onUpdateSelection({ sampleAllLayers: e.currentTarget.checked })
            }
          />
          Sample All Layers
        </label>

        <Show when={props.tool === 'colorSelect'}>
          <button
            class="ml-auto flex items-center gap-1.5 rounded bg-[var(--accent-color)] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[var(--accent-hover)]"
            onClick={props.onSelectByForegroundColor}
          >
            <span
              class="h-3 w-3 rounded-[2px] border border-white/60"
              style={{ background: props.fgHex }}
            />
            Select Active Color
          </button>
        </Show>
      </Show>

      {/* MARQUEE */}
      <Show when={props.tool === 'marquee'}>
        <span class="font-semibold text-white uppercase">Rect Marquee</span>
        <div class="flex items-center gap-0.5 rounded border border-[var(--border-color)] bg-[var(--bg-input)] p-0.5">
          <For each={SEL_OPS}>
            {(op) => (
              <button
                class={`rounded px-1.5 py-0.5 text-[10px] ${
                  props.selectionSettings.op === op.value
                    ? 'bg-[var(--accent-color)] text-white'
                    : 'text-[var(--text-muted)] hover:text-white'
                }`}
                onClick={() => props.onUpdateSelection({ op: op.value })}
              >
                {op.label}
              </button>
            )}
          </For>
        </div>
        <span class="text-[var(--text-muted)]">
          Drag on canvas to select a rectangular region. Hold Shift to Add, Alt to Subtract.
        </span>
      </Show>

      {/* EYEDROPPER */}
      <Show when={props.tool === 'eyedropper'}>
        <span class="flex items-center gap-1 font-semibold text-white uppercase">
          <Pipette size={12} />
          Eyedropper
        </span>
        <label class="flex cursor-pointer items-center gap-1 text-[var(--text-muted)] hover:text-white">
          <input
            type="checkbox"
            checked={props.eyedropperSampleAll}
            onChange={(e) => props.onToggleEyedropperSampleAll(e.currentTarget.checked)}
          />
          Sample Merged Composite
        </label>
        <span class="text-[var(--text-muted)]">
          Click to pick Foreground color • Alt+Click to pick Background color
        </span>
      </Show>

      {/* PAN */}
      <Show when={props.tool === 'pan'}>
        <span class="font-semibold text-white uppercase">Hand / Pan</span>
        <span class="text-[var(--text-muted)]">
          Drag to pan viewport • Scroll wheel to zoom • Tip: Hold Space with any tool to pan
        </span>
      </Show>
    </div>
  )
}
