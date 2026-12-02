import { For, JSX } from 'solid-js';

export interface TabItem {
  id: string;
  label: string;
  icon?: JSX.Element;
}

export interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
}

export function Tabs(props: TabsProps) {
  return (
    <div class="flex items-center border-b border-[#1c1d1f] bg-[#26282b] select-none">
      <For each={props.tabs}>
        {(tab) => {
          const isActive = () => props.activeTab === tab.id;
          return (
            <button
              type="button"
              onClick={() => props.onChange(tab.id)}
              class={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono uppercase tracking-wider font-semibold border-b-2 transition-all cursor-pointer ${
                isActive()
                  ? 'border-[#007acc] text-[#f0f3f6] bg-[#32353a]'
                  : 'border-transparent text-[#8b949e] hover:text-[#f0f3f6] hover:bg-white/5'
              }`}
            >
              {tab.icon && <span class="shrink-0">{tab.icon}</span>}
              <span>{tab.label}</span>
            </button>
          );
        }}
      </For>
    </div>
  );
}
