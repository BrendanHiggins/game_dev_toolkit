import { For } from "solid-js";

export default function ToolBlock() {
  const cards = [
    {
      title: "Pixelit",
      description:
        "Pixelate and export images for pixel-art workflows with dithering and resize options.",
    },
    {
      title: "Splatter Gen",
      description:
        "Procedural splatter textures with seedable randomness and export sizing. Ideal for low-poly blood or ink splats.",
    },
    {
      title: "Texture Tile",
      description: "Seamless tile generation and PNG export for game-ready textures.",
    },
    {
      title: "Atlas Generator",
      description: "Stitch tiles into atlases and export manifests/PNG for engines.",
    },
    {
      title: "Normal Map",
      description: "Create normal maps from heightmaps or photos with alpha preservation.",
    },
    {
      title: "Grunge Engine",
      description: "Layered grunge effects for texture aging and detail compositing.",
    },
    {
      title: "Grunge Engine",
      description: "Layered grunge effects for texture aging and detail compositing.",
    },
    {
      title: "Image Blend",
      description: "Blend two images with masks and multiple blend modes for compositing tasks.",
    },
    {
      title: "Flora Generator",
      description: "Procedural foliage textures with adjustable seeds and spread controls.",
    },
    {
      title: "VRAM Crush",
      description:
        "Optimize textures for low-VRAM targets via downsampling, quantization, and dithering.",
    },
    {
      title: "Bulk Alpha Threshold",
      description:
        "Remove black pixels, and control dark gray transparency opacity. Great for glass!",
    },
    {
      title: "Image Processor",
      description: "Basic 1-click image operations such as flip and invert.",
    },
    {
      title: "Noise Generator",
      description: "Overlay and tint various noise patterns for procedural textures and effects.",
      descClass: "text-[11px]",
    },
    {
      title: "Space Skybox",
      description:
        "Generate procedural space skyboxes with customizable stars, nebulae, and planets.",
    },
    {
      title: "Gradient Generator",
      description: "Generate and customize gradient textures for UI and background elements.",
    },
    {
      title: "Palette Swapper",
      description: "Replace color palettes across images while preserving transparency and detail.",
    },
    {
      title: "LUT Studio & Ripper",
      description:
        "Author and extract LUTs with multi-engine exports and worker-backed processing.",
    },
    {
      title: "Audio Looper",
      description: "Create seamless loops, visualize waveforms, and export worker-backed renders.",
    },
    {
      title: "Audio Variants",
      description: "Batch-generate randomized variants of a source SFX with preview and export.",
    },
    {
      title: "Ogg Converter",
      description: "Convert audio to OGG using embedded encoder or native MediaRecorder path.",
    },
    {
      title: "Bitcrusher",
      description: "Creative lo-fi effects with AudioWorklet and fallbacks for broader support.",
    },
  ];

  return (
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 p-4">
      <For each={cards}>
        {(card) => (
          <div class="card">
            <span>{card.title}</span>
            <span>{card.description}</span>
          </div>
        )}
      </For>
    </div>
  );
}
