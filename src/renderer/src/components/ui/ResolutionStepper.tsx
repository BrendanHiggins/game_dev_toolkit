import { Show } from 'solid-js';

export const STANDARD_RESOLUTIONS = [8, 16, 32, 64, 128, 256, 512, 1024, 2048] as const;

export interface ResolutionStepperProps {
  label?: string;
  value: number | 'native';
  onChange: (val: number) => void;
  allowNative?: boolean;
  onSelectNative?: () => void;
  resolutions?: readonly number[];
  disabled?: boolean;
}

export function ResolutionStepper(props: ResolutionStepperProps) {
  const resolutions = () => props.resolutions ?? STANDARD_RESOLUTIONS;

  const isNative = () => props.value === 'native';

  const canDecrement = () => {
    const val = props.value;
    if (val === 'native') return true;
    const list = resolutions();
    return val > list[0];
  };

  const canIncrement = () => {
    const val = props.value;
    if (val === 'native') return true;
    const list = resolutions();
    return val < list[list.length - 1];
  };

  const handleDecrement = () => {
    const list = resolutions();
    const val = props.value;
    if (val === 'native') {
      props.onChange(list.includes(128) ? 128 : list[0]);
      return;
    }
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i] < val) {
        props.onChange(list[i]);
        return;
      }
    }
  };

  const handleIncrement = () => {
    const list = resolutions();
    const val = props.value;
    if (val === 'native') {
      props.onChange(list.includes(256) ? 256 : list[list.length - 1]);
      return;
    }
    for (let i = 0; i < list.length; i++) {
      if (list[i] > val) {
        props.onChange(list[i]);
        return;
      }
    }
  };

  const displayText = () => {
    const val = props.value;
    if (val === 'native') return 'NATIVE';
    return `${val} × ${val} px`;
  };

  return (
    <div class={`flex flex-col gap-1 text-[12px] ${props.disabled ? 'opacity-40 pointer-events-none' : ''}`}>
      <Show when={props.label}>
        <span class="font-mono text-[11px] uppercase tracking-wider text-[#8b949e] font-semibold">
          {props.label}
        </span>
      </Show>
      <div class="flex items-center gap-1">
        <button
          type="button"
          disabled={!canDecrement()}
          onClick={handleDecrement}
          class="w-7 h-7 shrink-0 flex items-center justify-center rounded-[3px] bg-[#383b40] hover:bg-[#444850] active:bg-[#2c2e33] text-[#f0f3f6] border border-[#1c1d1f] font-mono text-[13px] font-bold disabled:opacity-35 disabled:pointer-events-none cursor-pointer transition-colors"
          title="Decrease resolution"
        >
          -
        </button>

        <div class="flex-1 h-7 px-2 flex items-center justify-center bg-[#111111] border border-[#2c2c2c] rounded-[3px] font-mono text-[12px] font-semibold text-[#e2e8f0] select-none truncate">
          {displayText()}
        </div>

        <button
          type="button"
          disabled={!canIncrement()}
          onClick={handleIncrement}
          class="w-7 h-7 shrink-0 flex items-center justify-center rounded-[3px] bg-[#383b40] hover:bg-[#444850] active:bg-[#2c2e33] text-[#f0f3f6] border border-[#1c1d1f] font-mono text-[13px] font-bold disabled:opacity-35 disabled:pointer-events-none cursor-pointer transition-colors"
          title="Increase resolution"
        >
          +
        </button>

        <Show when={props.allowNative}>
          <button
            type="button"
            onClick={() => props.onSelectNative?.()}
            class={`h-7 px-2 shrink-0 rounded-[3px] font-mono text-[10px] font-semibold uppercase border transition-colors cursor-pointer ${
              isNative()
                ? 'bg-[var(--accent-color)] text-white border-[#005f9e]'
                : 'bg-[#1e2022] hover:bg-[#383b40] text-[#94a3b8] hover:text-white border-[#2c2c2c]'
            }`}
            title="Use source image native resolution"
          >
            NATIVE
          </button>
        </Show>
      </div>
    </div>
  );
}
