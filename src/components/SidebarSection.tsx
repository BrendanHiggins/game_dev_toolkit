import { makePersisted } from "@solid-primitives/storage";
import { A } from "@solidjs/router";
import { CgChevronDown } from "solid-icons/cg";
import { createSignal, Show } from "solid-js";

export default function Sidebar(props: { title: string; tools: { name: string; path: string }[] }) {
  const [sidebar, setSidebar] = makePersisted(createSignal(true));

  return (
    <div class="flex flex-col items-center justify-center w-48">
      <button
        class="flex font-bold uppercase text-xs py-4 border-b w-full text-center justify-between items-center outline-none cursor-pointer px-4 bg-white hover:invert gap-4"
        onClick={() => setSidebar(!sidebar())}
      >
        <span>{props.title}</span>
        <CgChevronDown class={`${sidebar() ? "" : "-rotate-90"}`}></CgChevronDown>
      </button>
      <Show when={sidebar()}>
        <div class="flex flex-col items-center justify-center w-full">
          {props.tools.map((tool) => (
            <A href={tool.path} class="sidebar-link" activeClass="active" end>
              {tool.name}
            </A>
          ))}
        </div>
        <div class="border-b h-px w-full block"></div>
      </Show>
    </div>
  );
}
