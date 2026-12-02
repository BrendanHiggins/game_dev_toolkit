import { Show } from 'solid-js';

export interface WorkstationStatusBarProps {
  toolName: string;
  resolution?: string;
  zoom?: string;
  statusText?: string;
  isRendering?: boolean;
}

export function WorkstationStatusBar(props: WorkstationStatusBarProps) {
  return (
    <footer class="h-6 bg-[var(--bg-panel-header)] border-t border-[var(--border-color)] flex items-center justify-between px-3 text-[10px] font-mono select-none text-[var(--text-muted)] shrink-0">
      {/* Left: Tool status & ready indicator */}
      <div class="flex items-center gap-3">
        <div class="flex items-center gap-1.5">
          <span
            class={`w-2 h-2 rounded-full ${
              props.isRendering ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500'
            }`}
          />
          <span class="text-[var(--text-main)] font-semibold">
            {props.isRendering ? 'PROCESSING...' : props.statusText || 'READY'}
          </span>
        </div>
        <div class="h-3 w-px bg-[var(--border-color)]" />
        <span>TOOL: {props.toolName}</span>
      </div>

      {/* Right: Resolution, zoom, specs */}
      <div class="flex items-center gap-3">
        <Show when={props.resolution}>
          <span>RES: {props.resolution}</span>
          <div class="h-3 w-px bg-[#1c1d1f]" />
        </Show>
        <Show when={props.zoom}>
          <span>ZOOM: {props.zoom}</span>
          <div class="h-3 w-px bg-[#1c1d1f]" />
        </Show>
        <span class="text-[#c8d1dc]">GAME DEV GRAB BAG TOOLS v2.0</span>
      </div>
    </footer>
  );
}
