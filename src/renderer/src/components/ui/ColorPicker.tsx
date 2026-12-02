import { mergeProps } from 'solid-js';

export interface ColorPickerProps {
  label?: string;
  value: string;
  onChange?: (hex: string) => void;
  disabled?: boolean;
}

export function ColorPicker(rawProps: ColorPickerProps) {
  const props = mergeProps({ disabled: false }, rawProps);

  return (
    <div class={`flex flex-col gap-1 text-[12px] ${props.disabled ? 'opacity-40 pointer-events-none' : ''}`}>
      {props.label && (
        <span class="font-mono text-[11px] uppercase tracking-wider text-[#8b949e] font-semibold">
          {props.label}
        </span>
      )}
      <div class="flex items-center gap-1.5 h-7 px-1.5 bg-[#1e2022] border border-[#1c1d1f] rounded-[3px] focus-within:border-[#007acc]">
        <div class="relative w-5 h-5 rounded-[2px] border border-[#1c1d1f] overflow-hidden shrink-0">
          <input
            type="color"
            value={props.value}
            onInput={(e) => props.onChange?.(e.currentTarget.value)}
            class="absolute -inset-2 w-10 h-10 cursor-pointer border-0"
          />
        </div>
        <input
          type="text"
          value={props.value.toUpperCase()}
          onInput={(e) => {
            const val = e.currentTarget.value;
            if (/^#[0-9A-Fa-f]{0,6}$/.test(val)) {
              props.onChange?.(val);
            }
          }}
          class="w-full text-[11px] font-mono bg-transparent text-[#f0f3f6] focus:outline-none uppercase"
          maxLength={7}
        />
      </div>
    </div>
  );
}
