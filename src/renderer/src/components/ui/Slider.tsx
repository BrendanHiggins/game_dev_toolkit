import { mergeProps } from 'solid-js';

export interface SliderProps {
  label?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  onChange?: (val: number) => void;
  disabled?: boolean;
}

export function Slider(rawProps: SliderProps) {
  const props = mergeProps({ min: 0, max: 100, step: 1, unit: '', disabled: false }, rawProps);

  const percentage = () => {
    const range = props.max - props.min;
    if (range <= 0) return 0;
    return Math.max(0, Math.min(100, ((props.value - props.min) / range) * 100));
  };

  return (
    <div class={`flex flex-col gap-1 text-[12px] select-none ${props.disabled ? 'opacity-40 pointer-events-none' : ''}`}>
      <div class="flex items-center justify-between gap-2 font-mono text-[11px] text-[#8b949e]">
        {props.label && <span class="uppercase tracking-wide font-semibold text-[#c8d1dc] min-w-0 leading-snug">{props.label}</span>}
        <span class="text-[#f0f3f6] font-medium bg-[#1e2022] px-1.5 py-0.5 rounded-[2px] border border-[#1c1d1f] shrink-0 whitespace-nowrap">
          {props.value}{props.unit}
        </span>
      </div>
      <div class="relative flex items-center h-5">
        <input
          type="range"
          min={props.min}
          max={props.max}
          step={props.step}
          value={props.value}
          onInput={(e) => props.onChange?.(parseFloat(e.currentTarget.value))}
          class="w-full h-1.5 bg-[#1e2022] rounded-full appearance-none cursor-pointer accent-[#007acc] focus:outline-none border border-[#1c1d1f]"
        />
      </div>
    </div>
  );
}
