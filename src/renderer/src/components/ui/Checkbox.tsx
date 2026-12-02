import { mergeProps } from 'solid-js';

export interface CheckboxProps {
  label: string;
  checked: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
}

export function Checkbox(rawProps: CheckboxProps) {
  const props = mergeProps({ disabled: false }, rawProps);

  return (
    <label class={`inline-flex items-center gap-2 text-[12px] select-none cursor-pointer ${props.disabled ? 'opacity-40 pointer-events-none' : ''}`}>
      <div class="relative flex items-center justify-center shrink-0">
        <input
          type="checkbox"
          checked={props.checked}
          onChange={(e) => props.onChange?.(e.currentTarget.checked)}
          class="peer sr-only"
        />
        <div class="w-4 h-4 rounded-[2px] bg-[#1e2022] border border-[#1c1d1f] peer-checked:bg-[#007acc] peer-checked:border-[#005f9e] transition-colors flex items-center justify-center">
          {props.checked && (
            <svg class="w-3 h-3 text-white stroke-current stroke-2 fill-none" viewBox="0 0 24 24">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          )}
        </div>
      </div>
      <span class="font-mono text-[11px] uppercase tracking-wide leading-snug text-[#d0d7de]">{props.label}</span>
    </label>
  );
}
