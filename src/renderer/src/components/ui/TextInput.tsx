import { mergeProps } from 'solid-js';

export interface TextInputProps {
  label?: string;
  value: string;
  placeholder?: string;
  onChange?: (val: string) => void;
  disabled?: boolean;
}

export function TextInput(rawProps: TextInputProps) {
  const props = mergeProps({ placeholder: '', disabled: false }, rawProps);

  return (
    <div class={`flex flex-col gap-1 text-[12px] ${props.disabled ? 'opacity-40 pointer-events-none' : ''}`}>
      {props.label && (
        <span class="font-mono text-[11px] uppercase tracking-wider text-[#8b949e] font-semibold">
          {props.label}
        </span>
      )}
      <input
        type="text"
        placeholder={props.placeholder}
        value={props.value}
        onInput={(e) => props.onChange?.(e.currentTarget.value)}
        class="w-full h-7 px-2 text-[12px] bg-[#1e2022] text-[#f0f3f6] border border-[#1c1d1f] rounded-[3px] focus:outline-none focus:border-[#007acc] font-mono"
      />
    </div>
  );
}
