import { JSX } from 'solid-js';

export interface BadgeProps {
  children: JSX.Element;
  variant?: 'default' | 'accent' | 'success' | 'warning';
}

export function Badge(props: BadgeProps) {
  const variantClass = () => {
    switch (props.variant) {
      case 'accent':
        return 'bg-[#007acc]/20 text-[#0088e0] border-[#007acc]/40';
      case 'success':
        return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40';
      case 'warning':
        return 'bg-amber-500/20 text-amber-400 border-amber-500/40';
      case 'default':
      default:
        return 'bg-[#1e2022] text-[#8b949e] border-[#1c1d1f]';
    }
  };

  return (
    <span
      class={`inline-flex items-center px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider rounded-[2px] border ${variantClass()}`}
    >
      {props.children}
    </span>
  );
}
