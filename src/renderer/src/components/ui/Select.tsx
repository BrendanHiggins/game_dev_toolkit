import { For, mergeProps } from 'solid-js';

export interface SelectOption {
  label: string;
  value: string | number;
}

export interface SelectProps {
  label?: string;
  value: string | number;
  options: SelectOption[];
  onChange?: (val: string) => void;
  disabled?: boolean;
}

export function Select(rawProps: SelectProps) {
  const props = mergeProps({ disabled: false }, rawProps);

  return (
    <div class={`flex flex-col gap-1 text-[12px] ${props.disabled ? 'opacity-40 pointer-events-none' : ''}`}>
      {props.label && (
        <span class="font-mono text-[11px] uppercase tracking-wider text-[#8b949e] font-semibold">
          {props.label}
        </span>
      )}
      <div class="relative">
        <select
          value={props.value}
          onChange={(e) => props.onChange?.(e.currentTarget.value)}
          class="w-full h-7 px-2 pr-7 text-[12px] bg-[#1e2022] text-[#f0f3f6] border border-[#1c1d1f] rounded-[3px] appearance-none focus:outline-none focus:border-[#007acc] cursor-pointer"
        >
          <For each={props.options}>
            {(opt) => <option value={opt.value} class="bg-[#26282b] text-[#f0f3f6]">{opt.label}</option>}
          </For>
        </select>
        <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-[#8b949e]">
          <svg class="h-3 w-3 fill-current" viewBox="0 0 20 20">
            <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
          </svg>
        </div>
      </div>
    </div>
  );
}
