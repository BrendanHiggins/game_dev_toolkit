import { JSX, Show, createSignal } from 'solid-js';

export interface WorkstationPanelProps {
  title: string;
  badge?: string;
  collapsible?: boolean;
  children: JSX.Element;
  actions?: JSX.Element;
  class?: string;
}

export function WorkstationPanel(props: WorkstationPanelProps) {
  const [open, setOpen] = createSignal(true);

  return (
    <div class={`shrink-0 bg-[var(--bg-panel)] border border-[var(--border-color)] rounded-[var(--ui-radius)] overflow-hidden flex flex-col ${props.class || ''}`}>
      {/* Panel Header */}
      <div
        class="min-h-8 py-1.5 px-3 bg-[var(--bg-panel-header)] border-b border-[var(--border-color)] flex items-center justify-between gap-2 select-none cursor-pointer"
        onClick={() => props.collapsible !== false && setOpen(!open())}
      >
        <div class="flex items-center gap-2 min-w-0 flex-1">
          {props.collapsible !== false && (
            <span class="text-[10px] text-[var(--text-muted)] font-mono shrink-0 leading-none transition-transform duration-150">
              {open() ? '▼' : '▶'}
            </span>
          )}
          <span class="font-mono text-[11px] font-bold uppercase tracking-wide leading-snug text-[var(--text-main)] break-words">
            {props.title}
          </span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          {props.badge && (
            <span class="whitespace-nowrap text-[9px] font-mono uppercase bg-[var(--bg-input)] text-[var(--text-muted)] px-1.5 py-0.5 rounded-[2px] border border-[var(--border-color)]">
              {props.badge}
            </span>
          )}
          {props.actions && (
            <div class="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
              {props.actions}
            </div>
          )}
        </div>
      </div>

      {/* Panel Body */}
      <Show when={open()}>
        <div class="p-3 flex flex-col gap-3 text-[12px]">{props.children}</div>
      </Show>
    </div>
  );
}
