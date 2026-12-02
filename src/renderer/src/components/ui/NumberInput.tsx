import { mergeProps } from 'solid-js';

export interface NumberInputProps {
  label?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange?: (val: number) => void;
  disabled?: boolean;
}

export function NumberInput(rawProps: NumberInputProps) {
  const props = mergeProps({ min: -Infinity, max: Infinity, step: 1, disabled: false }, rawProps);

  const clamp = (val: number) => Math.max(props.min, Math.min(props.max, val));

  const handleStep = (dir: number) => {
    props.onChange?.(clamp(props.value + dir * props.step));
  };

  return (
    <div class={`flex flex-col gap-1 text-[12px] ${props.disabled ? 'opacity-40 pointer-events-none' : ''}`}>
      {props.label && (
        <span class="font-mono text-[11px] uppercase tracking-wider text-[#8b949e] font-semibold">
          {props.label}
        </span>
      )}
      <div class="flex items-center h-7 bg-[#1e2022] border border-[#1c1d1f] rounded-[3px] overflow-hidden focus-within:border-[#007acc]">
        <input
          type="number"
          min={props.min}
          max={props.max}
          step={props.step}
          value={props.value}
          onInput={(e) => {
            const val = parseFloat(e.currentTarget.value);
            if (!isNaN(val)) props.onChange?.(clamp(val));
          }}
          class="w-full h-full px-2 text-[12px] bg-transparent text-[#f0f3f6] font-mono focus:outline-none appearance-none"
        />
        <div class="flex flex-col border-l border-[#1c1d1f] h-full w-5 shrink-0">
          <button
            type="button"
            onClick={() => handleStep(1)}
            class="flex-1 flex items-center justify-center hover:bg-white/10 active:bg-white/20 text-[#8b949e] hover:text-white"
          >
            ▲
          </button>
          <button
            type="button"
            onClick={() => handleStep(-1)}
            class="flex-1 flex items-center justify-center border-t border-[#1c1d1f] hover:bg-white/10 active:bg-white/20 text-[#8b949e] hover:text-white"
          >
            ▼
          </button>
        </div>
      </div>
    </div>
  );
}
