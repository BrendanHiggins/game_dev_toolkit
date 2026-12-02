import { createSignal, For, Show } from 'solid-js';
import { IMAGE_HANDOFF_TARGETS } from '../../lib/assetHandoff';
import { ImageExportFormat } from '../../lib/imageExport';
import { WorkspaceSwitcher, type WorkspaceMode } from './WorkspaceSwitcher';
import appIcon from '../../assets/conway-life-glider.png';

export interface WorkstationMenuBarProps {
  workspaceMode?: WorkspaceMode;
  onSwitchMode?: (mode: WorkspaceMode) => void;
  activeToolName: string;
  activeToolId?: string;
  activeToolCategory?: string;
  activeToolDescription?: string;
  onSelectTool?: (toolId: string) => void;
  onExport?: () => void;
  onExportFormat?: (fmt: ImageExportFormat) => void;
  onSendToTool?: (toolId: string) => void;
  canSendImage?: boolean;
  onCopyCanvas: () => void;
  onOpenHelp: () => void;
  onOpenAbout: () => void;
}

export function WorkstationMenuBar(props: WorkstationMenuBarProps) {
  const [activeMenu, setActiveMenu] = createSignal<string | null>(null);
  const [showToolInfo, setShowToolInfo] = createSignal<boolean>(false);

  const toggleMenu = (menu: string) => {
    setActiveMenu(activeMenu() === menu ? null : menu);
  };

  const closeMenu = () => setActiveMenu(null);

  return (
    <header class="h-9 bg-[var(--bg-panel-header)] border-b border-[var(--border-color)] flex items-center justify-between px-3 select-none text-[12px] z-30 shrink-0">
      {/* Left: Branding & App Menus */}
      <div class="flex items-center gap-3">
        {/* App Logo, Title & Workspace Switcher */}
        <Show
          when={props.onSwitchMode}
          fallback={
            <div class="flex items-center gap-2 pr-2 border-r border-[var(--border-color)]">
              <img
                src={appIcon}
                alt="Game Dev Toolkit"
                class="w-4 h-4 rounded-[2px] object-contain"
              />
              <span class="font-mono text-[11px] font-bold tracking-wider text-[var(--text-main)] uppercase">
                GAME DEV TOOLKIT
              </span>
            </div>
          }
        >
          <WorkspaceSwitcher
            mode={props.workspaceMode ?? 'toolbox'}
            onChangeMode={(mode) => props.onSwitchMode?.(mode)}
          />
        </Show>

        {/* Menu Dropdowns */}
        <div class="flex items-center gap-0.5">
          {/* File Menu */}
          <div class="relative">
            <button
              type="button"
              onClick={() => toggleMenu('file')}
              class={`px-2 py-1 rounded-[2px] text-[11px] font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                activeMenu() === 'file' ? 'bg-[#383b40] text-white' : 'text-[#8b949e] hover:text-[#f0f3f6] hover:bg-white/5'
              }`}
            >
              FILE
            </button>
            <Show when={activeMenu() === 'file'}>
              <div
                class="absolute left-0 mt-1 w-52 bg-[#32353a] border border-[#1c1d1f] shadow-xl rounded-[3px] py-1 z-50 text-[11px] font-mono text-[#f0f3f6]"
                onMouseLeave={closeMenu}
              >
                <button
                  type="button"
                  onClick={() => {
                    closeMenu();
                    if (props.onExportFormat) props.onExportFormat('png');
                    else props.onExport?.();
                  }}
                  class="w-full text-left px-3 py-1.5 hover:bg-[#007acc] hover:text-white flex items-center justify-between cursor-pointer"
                >
                  <span>EXPORT PNG...</span>
                  <span class="text-[10px] text-[#8b949e]">CTRL+S</span>
                </button>
                <Show when={props.onExportFormat}>
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      props.onExportFormat?.('webp');
                    }}
                    class="w-full text-left px-3 py-1.5 hover:bg-[#007acc] hover:text-white flex items-center justify-between cursor-pointer"
                  >
                    <span>EXPORT WEBP...</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu();
                      props.onExportFormat?.('jpeg');
                    }}
                    class="w-full text-left px-3 py-1.5 hover:bg-[#007acc] hover:text-white flex items-center justify-between cursor-pointer"
                  >
                    <span>EXPORT JPEG...</span>
                  </button>
                </Show>
                <div class="my-1 border-t border-[#1c1d1f]" />
                <button
                  type="button"
                  onClick={() => {
                    closeMenu();
                    props.onCopyCanvas();
                  }}
                  class="w-full text-left px-3 py-1.5 hover:bg-[#007acc] hover:text-white flex items-center justify-between cursor-pointer"
                >
                  <span>COPY TO CLIPBOARD</span>
                  <span class="text-[10px] text-[#8b949e]">CTRL+C</span>
                </button>
              </div>
            </Show>
          </div>

          {/* Send To Tool Menu */}
          <Show when={props.onSendToTool}>
            <div class="relative">
              <button
                type="button"
                disabled={!props.canSendImage}
                onClick={() => toggleMenu('sendto')}
                class={`px-2 py-1 rounded-[2px] text-[11px] font-mono uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-35 disabled:pointer-events-none ${
                  activeMenu() === 'sendto' ? 'bg-[#383b40] text-white' : 'text-[#8b949e] hover:text-[#f0f3f6] hover:bg-white/5'
                }`}
                title="Send active canvas directly into another tool"
              >
                SEND TO ▾
              </button>
              <Show when={activeMenu() === 'sendto'}>
                <div
                  class="absolute left-0 mt-1 w-56 max-h-80 overflow-y-auto dcc-scroll bg-[#32353a] border border-[#1c1d1f] shadow-xl rounded-[3px] py-1 z-50 text-[11px] font-mono text-[#f0f3f6]"
                  onMouseLeave={closeMenu}
                >
                  <div class="px-3 py-1 text-[9px] uppercase tracking-wider text-[#8b949e] border-b border-[#1c1d1f] mb-1">
                    SEND ACTIVE CANVAS TO:
                  </div>
                  <For each={IMAGE_HANDOFF_TARGETS.filter((t) => t.id !== props.activeToolId)}>
                    {(target) => (
                      <button
                        type="button"
                        onClick={() => {
                          closeMenu();
                          props.onSendToTool?.(target.id);
                        }}
                        class="w-full text-left px-3 py-1.5 hover:bg-[#007acc] hover:text-white cursor-pointer flex items-center justify-between"
                      >
                        <span>{target.name}</span>
                        <span class="text-[9px] opacity-60">→</span>
                      </button>
                    )}
                  </For>
                </div>
              </Show>
            </div>
          </Show>

          {/* Help Menu */}
          <div class="relative">
            <button
              type="button"
              onClick={() => toggleMenu('help')}
              class={`px-2 py-1 rounded-[2px] text-[11px] font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                activeMenu() === 'help' ? 'bg-[#383b40] text-white' : 'text-[#8b949e] hover:text-[#f0f3f6] hover:bg-white/5'
              }`}
            >
              HELP
            </button>
            <Show when={activeMenu() === 'help'}>
              <div
                class="absolute left-0 mt-1 w-44 bg-[#32353a] border border-[#1c1d1f] shadow-xl rounded-[3px] py-1 z-50 text-[11px] font-mono text-[#f0f3f6]"
                onMouseLeave={closeMenu}
              >
                <button
                  type="button"
                  onClick={() => { closeMenu(); props.onOpenHelp(); }}
                  class="w-full text-left px-3 py-1.5 hover:bg-[#007acc] hover:text-white cursor-pointer"
                >
                  Documentation
                </button>
                <button
                  type="button"
                  onClick={() => { closeMenu(); props.onOpenAbout(); }}
                  class="w-full text-left px-3 py-1.5 hover:bg-[#007acc] hover:text-white cursor-pointer"
                >
                  About Game Dev Toolkit
                </button>
              </div>
            </Show>
          </div>
        </div>
      </div>

      {/* Center: Current Workspace Status */}
      <div class="flex items-center gap-1.5 relative">
        <span class="font-mono text-[11px] text-[#8b949e] uppercase font-semibold">ACTIVE TOOL:</span>
        <span class="font-mono text-[11px] text-[#007acc] font-bold uppercase bg-[#1e2022] px-2 py-0.5 rounded-[2px] border border-[#1c1d1f]">
          {props.activeToolName}
        </span>
        <div class="relative">
          <button
            type="button"
            onClick={() => setShowToolInfo(!showToolInfo())}
            class={`w-5 h-5 rounded-[2px] flex items-center justify-center font-mono text-[11px] font-bold transition-colors cursor-pointer border ${
              showToolInfo()
                ? 'bg-[#007acc] text-white border-[#005f9e]'
                : 'bg-[#1e2022] text-[#8b949e] border-[#1c1d1f] hover:text-white hover:border-[#007acc]'
            }`}
            title="What does this tool do?"
          >
            ?
          </button>
          <Show when={showToolInfo()}>
            <div
              class="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-80 bg-[#2b2d30] border border-[#1c1d1f] shadow-2xl rounded-[3px] p-3 z-50 text-[11px] font-mono text-[#f0f3f6]"
              onMouseLeave={() => setShowToolInfo(false)}
            >
              <div class="flex items-center justify-between border-b border-[#1c1d1f] pb-1.5 mb-2">
                <span class="font-bold text-[#007acc] uppercase tracking-wider">{props.activeToolName}</span>
                <Show when={props.activeToolCategory}>
                  <span class="text-[9px] uppercase bg-[#1e2022] px-1.5 py-0.5 rounded text-[#8b949e] border border-[#1c1d1f]">
                    {props.activeToolCategory}
                  </span>
                </Show>
              </div>
              <p class="text-[#cbd5e1] leading-relaxed text-[11px]">
                {props.activeToolDescription || 'Full procedural workstation tool for asset generation, editing, and preview.'}
              </p>
            </div>
          </Show>
        </div>
      </div>

      {/* Right spacer to keep Active Tool balanced */}
      <div class="w-28 shrink-0" />
    </header>
  );
}
