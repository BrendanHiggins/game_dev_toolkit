import type { Component } from 'solid-js';
import { Wrench, Paintbrush } from 'lucide-solid';
import appIcon from '../../assets/conway-life-glider.png';

export type WorkspaceMode = 'toolbox' | 'paint';

export interface WorkspaceSwitcherProps {
  mode: WorkspaceMode;
  onChangeMode: (mode: WorkspaceMode) => void;
}

export const WorkspaceSwitcher: Component<WorkspaceSwitcherProps> = (props) => {
  return (
    <div class="flex items-center gap-2 pr-2 border-r border-[var(--border-color)] shrink-0">
      <div class="flex items-center gap-1.5">
        <img
          src={appIcon}
          alt="Game Dev Toolkit"
          class="w-4 h-4 rounded-[2px] object-contain"
        />
        <span class="font-mono text-[11px] font-bold tracking-wider text-[var(--text-main)] uppercase whitespace-nowrap">
          GAME DEV TOOLKIT
        </span>
      </div>

      <div
        class="flex items-center bg-[#1b1c1f] border border-[var(--border-color)] rounded-[2px] p-[2px]"
        role="tablist"
        aria-label="Workspace Switcher"
      >
        <button
          type="button"
          role="tab"
          aria-selected={props.mode === 'toolbox'}
          onClick={() => props.onChangeMode('toolbox')}
          title="Switch to Toolbox (modular asset & audio utilities)"
          class={`flex items-center gap-1 px-2 py-[2px] text-[10px] font-mono font-semibold uppercase tracking-wide rounded-[1px] transition-colors whitespace-nowrap ${
            props.mode === 'toolbox'
              ? 'bg-[var(--accent-color)] text-white'
              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
          }`}
        >
          <Wrench size={10} />
          <span>Toolbox</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={props.mode === 'paint'}
          onClick={() => props.onChangeMode('paint')}
          title="Switch to Texture Paint (layered freehand raster & brush editor)"
          class={`flex items-center gap-1 px-2 py-[2px] text-[10px] font-mono font-semibold uppercase tracking-wide rounded-[1px] transition-colors whitespace-nowrap ${
            props.mode === 'paint'
              ? 'bg-[var(--accent-color)] text-white'
              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
          }`}
        >
          <Paintbrush size={10} />
          <span>Texture Paint</span>
        </button>
      </div>
    </div>
  );
};
