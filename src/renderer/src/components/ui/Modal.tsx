import { JSX, Show } from 'solid-js';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: JSX.Element;
  footer?: JSX.Element;
  maxWidth?: string;
}

export function Modal(props: ModalProps) {
  return (
    <Show when={props.open}>
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
        <div
          class={`w-full ${props.maxWidth || 'max-w-xl'} bg-[#32353a] border border-[#1c1d1f] shadow-2xl rounded-[4px] flex flex-col max-h-[85vh] overflow-hidden`}
        >
          {/* Modal Header */}
          <div class="flex items-center justify-between px-4 py-2.5 bg-[#26282b] border-b border-[#1c1d1f]">
            <h3 class="font-mono text-[12px] font-bold uppercase tracking-wider text-[#f0f3f6]">
              {props.title}
            </h3>
            <button
              type="button"
              onClick={props.onClose}
              class="w-6 h-6 flex items-center justify-center text-[#8b949e] hover:text-white hover:bg-white/10 rounded-[2px] transition-colors"
            >
              ✕
            </button>
          </div>

          {/* Modal Content */}
          <div class="p-4 overflow-y-auto dcc-scroll flex-1 min-h-0 text-[13px] text-[#f0f3f6]">
            {props.children}
          </div>

          {/* Modal Footer */}
          <Show when={props.footer}>
            <div class="flex items-center justify-end gap-2 px-4 py-3 bg-[#26282b] border-t border-[#1c1d1f]">
              {props.footer}
            </div>
          </Show>
        </div>
      </div>
    </Show>
  );
}
