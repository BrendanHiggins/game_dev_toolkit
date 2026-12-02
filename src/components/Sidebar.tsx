import { makePersisted } from "@solid-primitives/storage";
import { CgClose, CgMenu } from "solid-icons/cg";
import { createSignal, Show } from "solid-js";
import SidebarSection from "./SidebarSection";

export default function Sidebar() {
  const [sidebar, setSidebar] = makePersisted(createSignal(true), {
    name: "sidebar-open",
  });

  const imageTools: { name: string; path: string }[] = [
    { name: "Pixelit", path: "/tools/pixelit" },
    { name: "Gradient Generator", path: "/tools/gradientgenerator" },
    { name: "Noise Generator", path: "/tools/noisegenerator" },
    { name: "Skybox Generator", path: "/tools/skyboxgen" },
    { name: "Splatter Generator", path: "/tools/splattergen" },
    { name: "Texture Tile", path: "/tools/tiletexture" },
  ];

  const audioTools: { name: string; path: string }[] = [
    // { name: "Tool 3", path: "/tool-3" },
    // { name: "Tool 4", path: "/tool-4" },
  ];

  return (
    <div class="flex flex-col border-r items-center">
      <button
        class="h-12 border-b w-full flex items-center justify-between gap-2 min-w-12 cursor-pointer px-4 hover:invert hover:border-black!"
        aria-label="Toggle menu"
        onClick={() => setSidebar(!sidebar())}
      >
        <Show
          when={sidebar()}
          fallback={
            <>
              <CgMenu size={16}></CgMenu>
            </>
          }
        >
          <CgClose size={16}></CgClose>
          <span class="text-[11px] uppercase">Game Dev Grab Bag Tools</span>
        </Show>
      </button>
      <Show when={sidebar()}>
        <SidebarSection title="Image" tools={imageTools}></SidebarSection>
        <SidebarSection title="Audio" tools={audioTools}></SidebarSection>
      </Show>
    </div>
  );
}
