import { Component, For, Show } from 'solid-js'
import { Lock, Shuffle, Unlock, X } from 'lucide-solid'
import { RANDOMIZER_PRESETS, applyRandomizerPreset } from '../lib/brushEngine'
import type { BrushRandomizer, RandomParamConfig, RandomPresetId } from '../lib/types'

type ParamKey = 'size' | 'opacity' | 'flow' | 'angle' | 'scatter'

const PARAM_DEFS: Array<{
  key: ParamKey
  label: string
  unit: string
  absMin: number
  absMax: number
}> = [
  { key: 'size', label: 'Size', unit: '%', absMin: 5, absMax: 250 },
  { key: 'opacity', label: 'Opacity', unit: '%', absMin: 1, absMax: 100 },
  { key: 'flow', label: 'Flow', unit: '%', absMin: 1, absMax: 100 },
  { key: 'angle', label: 'Angle', unit: '°', absMin: 0, absMax: 360 },
  { key: 'scatter', label: 'Scatter', unit: '%', absMin: 0, absMax: 200 }
]

const PRESET_LIST: Array<Exclude<RandomPresetId, 'custom'>> = [
  'off',
  'min',
  'normal',
  'max',
  'ultra'
]

interface BrushRandomizerPopoverProps {
  open: boolean
  randomizer: BrushRandomizer
  onChange: (next: BrushRandomizer) => void
  onClose: () => void
}

export const BrushRandomizerPopover: Component<BrushRandomizerPopoverProps> = (props) => {
  const updateParam = (key: ParamKey, patch: Partial<RandomParamConfig>) => {
    const cur = props.randomizer
    const updatedParam: RandomParamConfig = { ...cur[key], ...patch }
    props.onChange({
      ...cur,
      preset: 'custom',
      [key]: updatedParam
    })
  }

  return (
    <Show when={props.open}>
      <div class="fixed top-[76px] left-14 z-40 w-[370px] overflow-hidden rounded border border-[var(--border-color)] bg-[var(--bg-panel)] shadow-2xl">
        {/* Header */}
        <div class="flex items-center justify-between border-b border-[var(--border-color)] bg-[var(--bg-panel-header)] px-3 py-1.5">
          <div class="flex items-center gap-2">
            <Shuffle size={13} class="text-[var(--accent-color)]" />
            <span class="text-[11px] font-semibold tracking-wide text-white uppercase">
              Brush Randomizer
            </span>
            <label class="ml-1 flex cursor-pointer items-center gap-1 text-[10px] text-[var(--text-muted)] hover:text-white">
              <input
                type="checkbox"
                checked={props.randomizer.enabled}
                onChange={(e) =>
                  props.onChange({
                    ...props.randomizer,
                    enabled: e.currentTarget.checked,
                    preset:
                      e.currentTarget.checked && props.randomizer.preset === 'off'
                        ? 'normal'
                        : !e.currentTarget.checked
                          ? 'off'
                          : props.randomizer.preset
                  })
                }
              />
              Active
            </label>
          </div>
          <button
            class="rounded p-0.5 text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
            onClick={props.onClose}
          >
            <X size={13} />
          </button>
        </div>

        <div class="flex flex-col gap-2.5 p-3">
          {/* Presets */}
          <div>
            <div class="mb-1 text-[10px] font-medium text-[var(--text-muted)] uppercase">
              Randomization Presets
            </div>
            <div class="grid grid-cols-5 gap-1">
              <For each={PRESET_LIST}>
                {(pid) => {
                  const active = () =>
                    pid === 'off'
                      ? !props.randomizer.enabled
                      : props.randomizer.enabled && props.randomizer.preset === pid
                  const label = pid === 'off' ? 'Off' : RANDOMIZER_PRESETS[pid].label
                  const title = pid === 'off' ? 'Disable randomization' : RANDOMIZER_PRESETS[pid].desc
                  return (
                    <button
                      type="button"
                      title={title}
                      class={`rounded border py-1 text-[11px] font-medium transition ${
                        active()
                          ? pid === 'ultra'
                            ? 'border-fuchsia-400 bg-fuchsia-600/35 text-white'
                            : 'border-[var(--accent-color)] bg-[var(--accent-color)] text-white'
                          : 'border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-muted)] hover:border-white/30 hover:text-white'
                      }`}
                      onClick={() => props.onChange(applyRandomizerPreset(props.randomizer, pid))}
                    >
                      {label}
                    </button>
                  )
                }}
              </For>
            </div>
          </div>

          {/* Trigger Mode */}
          <div class="flex items-center justify-between gap-2 rounded border border-[var(--border-color)] bg-[#181818] px-2 py-1.5">
            <span class="text-[10px] font-medium text-[var(--text-muted)] uppercase">
              Trigger
            </span>
            <div class="flex items-center gap-1">
              <button
                type="button"
                title="Re-roll randomized values on every click AND every dab while dragging"
                class={`rounded px-2 py-0.5 text-[10px] font-medium transition ${
                  props.randomizer.trigger === 'dab'
                    ? 'bg-[var(--accent-color)] text-white'
                    : 'text-[var(--text-muted)] hover:bg-white/10 hover:text-white'
                }`}
                onClick={() => props.onChange({ ...props.randomizer, trigger: 'dab' })}
              >
                Every Dab (Click + Drag)
              </button>
              <button
                type="button"
                title="Roll once per click / stroke, hold steady while dragging"
                class={`rounded px-2 py-0.5 text-[10px] font-medium transition ${
                  props.randomizer.trigger === 'stroke'
                    ? 'bg-[var(--accent-color)] text-white'
                    : 'text-[var(--text-muted)] hover:bg-white/10 hover:text-white'
                }`}
                onClick={() => props.onChange({ ...props.randomizer, trigger: 'stroke' })}
              >
                Every Click (Per Stroke)
              </button>
            </div>
          </div>

          {/* Per-parameter Limiters & Lock-outs */}
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between text-[10px] font-medium text-[var(--text-muted)] uppercase">
              <span>Parameter Limiters</span>
              <span class="text-[9px] font-normal normal-case">
                Lock = hold fixed &amp; ignore presets
              </span>
            </div>

            <For each={PARAM_DEFS}>
              {(def) => {
                const cfg = () => props.randomizer[def.key]
                const inactive = () => !props.randomizer.enabled || !cfg().enabled || cfg().locked
                const leftPct = () =>
                  Math.max(
                    0,
                    Math.min(
                      100,
                      ((Math.min(cfg().min, cfg().max) - def.absMin) / (def.absMax - def.absMin)) *
                        100
                    )
                  )
                const widthPct = () =>
                  Math.max(
                    2,
                    Math.min(
                      100 - leftPct(),
                      (Math.abs(cfg().max - cfg().min) / (def.absMax - def.absMin)) * 100
                    )
                  )

                return (
                  <div
                    class={`flex flex-col gap-1 rounded border px-2 py-1.5 transition ${
                      cfg().locked
                        ? 'border-amber-500/40 bg-amber-500/5'
                        : 'border-[var(--border-color)] bg-[#191919]'
                    }`}
                  >
                    <div class="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={cfg().enabled}
                        disabled={cfg().locked}
                        onChange={(e) =>
                          updateParam(def.key, { enabled: e.currentTarget.checked })
                        }
                        title={`Randomize ${def.label}`}
                      />

                      <span
                        class={`w-12 text-[11px] font-medium ${
                          inactive() ? 'text-[var(--text-muted)]' : 'text-white'
                        }`}
                      >
                        {def.label}
                      </span>

                      <div class="flex flex-1 items-center gap-1.5">
                        <span class="text-[9px] text-[var(--text-muted)]">Min</span>
                        <input
                          type="number"
                          min={def.absMin}
                          max={def.absMax}
                          disabled={cfg().locked}
                          value={cfg().min}
                          onInput={(e) => {
                            const val = Math.max(
                              def.absMin,
                              Math.min(def.absMax, Number(e.currentTarget.value))
                            )
                            updateParam(def.key, { min: val })
                          }}
                          class="w-12 rounded border border-[var(--border-color)] bg-[var(--bg-input)] px-1 py-0.5 text-right font-mono text-[10px] text-white outline-none focus:border-[var(--accent-color)] disabled:opacity-40"
                        />

                        <span class="text-[9px] text-[var(--text-muted)]">Max</span>
                        <input
                          type="number"
                          min={def.absMin}
                          max={def.absMax}
                          disabled={cfg().locked}
                          value={cfg().max}
                          onInput={(e) => {
                            const val = Math.max(
                              def.absMin,
                              Math.min(def.absMax, Number(e.currentTarget.value))
                            )
                            updateParam(def.key, { max: val })
                          }}
                          class="w-12 rounded border border-[var(--border-color)] bg-[var(--bg-input)] px-1 py-0.5 text-right font-mono text-[10px] text-white outline-none focus:border-[var(--accent-color)] disabled:opacity-40"
                        />
                        <span class="w-3 font-mono text-[9px] text-[var(--text-muted)]">
                          {def.unit}
                        </span>
                      </div>

                      <button
                        type="button"
                        title={
                          cfg().locked
                            ? `Unlock ${def.label} (allow randomization & presets)`
                            : `Lock out ${def.label} (keep fixed at base value)`
                        }
                        class={`rounded p-1 transition ${
                          cfg().locked
                            ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                            : 'text-[var(--text-muted)] hover:bg-white/10 hover:text-white'
                        }`}
                        onClick={() => updateParam(def.key, { locked: !cfg().locked })}
                      >
                        {cfg().locked ? <Lock size={11} /> : <Unlock size={11} />}
                      </button>
                    </div>

                    {/* Visual Min-Max Range Bar */}
                    <div class="relative h-1 w-full overflow-hidden rounded-full bg-black/50">
                      <div
                        class={`absolute top-0 h-full rounded-full transition-all ${
                          inactive() ? 'bg-white/15' : 'bg-[var(--accent-color)]'
                        }`}
                        style={{
                          left: `${leftPct()}%`,
                          width: `${widthPct()}%`
                        }}
                      />
                    </div>
                  </div>
                )
              }}
            </For>
          </div>
        </div>
      </div>
    </Show>
  )
}
