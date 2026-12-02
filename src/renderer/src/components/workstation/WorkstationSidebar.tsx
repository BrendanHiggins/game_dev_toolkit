import { For, Show, createSignal } from 'solid-js';

export interface ToolItem {
  id: string;
  name: string;
  category: string;
  description: string;
  tagline?: string;
  badge?: string;
}

export const TOOLS_LIST: ToolItem[] = [
  // 1. Image Tools
  {
    id: 'pixelit',
    name: 'Pixel It',
    category: 'Image Tools',
    description: 'Edge-aware sprite pixelation and palette quantization with adaptive median-cut & retro palettes (Game Boy, PICO-8, NES, ENDESGA 32, CGA, Legacy Quake II 256-col LUT), Floyd-Steinberg/Atkinson/Bayer dithering, structural outlines, and BCS gain.',
    badge: '2D',
  },
  {
    id: 'normalmap',
    name: 'Normal Map Gen',
    category: 'Image Tools',
    description: 'Sobel tangent-space normal map extractor. Calculates per-pixel surface height derivatives to generate normal maps with adjustable intensity, DirectX/OpenGL Y-inversion, and a live rotating 3D lit mesh preview.',
    badge: '3D Preview',
  },
  {
    id: 'atlasgenerator',
    name: 'Atlas Generator',
    category: 'Image Tools',
    description: 'Texture atlas and sprite sheet bin packer. Packs multiple textures into power-of-two atlases using MaxRects shelf bin packing with alpha border trimming, extrude pixel padding, and JSON/CSS coordinate export.',
    badge: 'Atlas',
  },
  {
    id: 'imageprocessor',
    name: 'Image Processor',
    category: 'Image Tools',
    description: 'Non-destructive image pipeline with spatial transforms (Flip H/V, Rotate 90°), signal modulation (Contrast, Brightness, Saturation, Invert, Grayscale, Multiply Tint, Binarization), convolution filters, and POT/aspect export with Undo.',
    badge: 'Pipeline',
  },
  {
    id: 'imageblend',
    name: 'Image Blend',
    category: 'Image Tools',
    description: 'Multi-layer image compositor with an optional Layer 0 solid color base, up to 3 stacked image layers with independent DCC blend modes and opacities, and an optional Luma/Alpha mask buffer.',
    badge: 'Compositor',
  },
  {
    id: 'overlayengine',
    name: 'Overlay Engine',
    category: 'Image Tools',
    description: '5-layer texture weathering and overlay compositor. Stack up to 4 transformed overlay layers (B–E) over a base image (A) with procedural noise generation, luma masking, color tint overrides, blend modes, rotation/scale, and layer randomization.',
    badge: '5-Layer',
  },
  {
    id: 'bulkalpha',
    name: 'Bulk Alpha Threshold',
    category: 'Image Tools',
    description: 'Batch luminance-to-alpha keyer for VFX cards, decals, and sprites. Strips black backgrounds below a luma threshold, modulates opacity across a Start/End brightness band, previews alpha masks, and batch exports PNGs.',
    badge: 'Alpha',
  },
  {
    id: 'tiletexture',
    name: 'Seamless Texture Tile',
    category: 'Image Tools',
    description: 'Seamless texture tile maker. Eliminates visible repeating seams using overlapping edge crossfading and mirror blending, featuring 2x2 / 4x4 repeat inspection and real-time 3D mesh preview.',
    badge: '3D Mesh',
  },
  {
    id: 'vramcrush',
    name: 'VRAM Crush',
    category: 'Image Tools',
    description: 'VRAM memory footprint texture optimizer. Reduces bit depths (RGB565 16-bit, RGBA4444, 8-bit, 4-bit) with ordered Bayer matrix dithering and calculates mipmap pyramid memory footprints.',
    badge: 'VRAM',
  },
  {
    id: 'channelpacker',
    name: 'Channel Packer',
    category: 'Image Tools',
    description: 'RGBA channel packer and unpacker for Unreal ORM, Unity Mask, and PBR textures. Route grayscale textures or channels into R/G/B/A slots with per-channel invert and fallback values, or unpack any RGBA image into 4 maps.',
    badge: 'ORM',
  },
  {
    id: 'spriteslicer',
    name: 'Sprite Slicer',
    category: 'Image Tools',
    description: 'Sprite sheet slicer and flipbook animator. Configure grid columns, rows, margin, and padding, preview animated playback with loop or ping-pong controls, export individual frames, or repack into a horizontal strip.',
    badge: 'Flipbook',
  },

  // 2. Procedural
  {
    id: 'gradientgenerator',
    name: 'Gradient Generator',
    category: 'Procedural',
    description: 'Linear and radial gradient synthesizer. Author multi-stop color and texture ramps with draggable stop handles, 8 compass directions or centered radials, opacity alpha stops, presets, and PNG export.',
    badge: 'Ramps',
  },
  {
    id: 'grungeengine',
    name: 'Grunge Overlays',
    category: 'Procedural',
    description: 'Procedural grunge overlay and surface imperfection generator. Synthesizes directional scratches, procedural noise wear, speckle dust, and organic grime patches for overlays and PBR roughness workflows.',
    badge: 'Overlays',
  },
  {
    id: 'noisegenerator',
    name: 'Noise Synthesizer',
    category: 'Procedural',
    description: 'Multi-layer procedural noise synthesizer. Generates complex procedural textures by blending Simplex, Voronoi/Cellular, and Musgrave fractal noise with octaves, persistence, lacunarity, and layer blend modes.',
    badge: 'Layers',
  },
  {
    id: 'splattergen',
    name: 'Splatter Generator',
    category: 'Procedural',
    description: 'Procedural blood, ink, and decal splatter generator. Seeded pseudorandom generator with chaos controls, droplet spread, radial symmetry axes, and organic hole-punching for grunge decals.',
    badge: 'PRNG',
  },

  // 3. Color Tools
  {
    id: 'lutripper',
    name: 'Color Match (LUT)',
    category: 'Color Tools',
    description: 'Color grade matcher & lookup table (LUT) extractor. Compares a raw Before image against a color-tweaked After image (or HALD chart) to capture the color look and export it as a reusable .cube or HALD LUT.',
    badge: 'LUT',
  },
  {
    id: 'lutstudio',
    name: 'Color Grading (LUT)',
    category: 'Color Tools',
    description: 'General color tweaks and interactive color grading studio. Adjust exposure, brightness, contrast, saturation, gamma, hue, split toning, and color balance with live preview, and export graded images or 3D LUTs (.cube / HALD).',
    badge: 'Color',
  },
  {
    id: 'paletteswapper',
    name: 'Palette Swapper',
    category: 'Color Tools',
    description: 'Pixel art color palette detector and swapper. Extracts dominant color clusters from sprites using perceptual color distances and remaps them to target color palettes for alternate character skins, team colors, or retro themes.',
    badge: 'Palette',
  },

  // 4. Audio Tools
  {
    id: 'audiolooper',
    name: 'Audio Looper',
    category: 'Audio Tools',
    description: 'Waveform loop point editor. Identifies zero-crossing sample points, applies equal-power sinusoidal crossfade blending across loop seams, and previews seamless audio looping in real time.',
    badge: 'Looper',
  },
  {
    id: 'oggtranscoder',
    name: 'OGG Transcoder',
    category: 'Audio Tools',
    description: 'Audio format transcoder and compressor. Resamples audio (11kHz to 48kHz), downmixes channels, and encodes compressed formats targeting mobile and desktop game memory budgets.',
    badge: 'Transcode',
  },
  {
    id: 'bitcrusher',
    name: 'Bit Crusher',
    category: 'Audio Tools',
    description: 'DSP bit depth and sample rate reduction effect. Emulates vintage 8-bit / 12-bit DAC hardware with downsampling (down to 500 Hz), 1-16 bit depth quantization, input drive distortion, and wet/dry mix auditioning.',
    badge: 'DSP',
  },
  {
    id: 'audiovariants',
    name: 'Audio Variants',
    category: 'Audio Tools',
    description: 'Procedural sound effect variation generator. Takes a single base audio sample and automatically synthesizes randomized pitch, playback rate, lowpass filter, and gain variation sets for footsteps, impacts, and hits.',
    badge: 'SFX',
  },
  {
    id: 'audiocleanup',
    name: 'Audio Cleanup',
    category: 'Audio Tools',
    description: 'Quick SFX cleanup workstation. Auto-trim leading and trailing silence, normalize peak loudness, remove DC offset, apply click-free Fade In/Out, reverse clips, and downmix stereo to mono.',
    badge: 'Trim/Norm',
  },
  {
    id: 'sfxsynth',
    name: 'SFX Synth',
    category: 'Audio Tools',
    description: 'Procedural retro and UI sound effect synthesizer. Shape waveform, pitch slide, vibrato, punch, and LP/HP filters with game presets (Click, Coin, Jump, Laser, Hit, Explosion, Power-Up, Whoosh) and WAV export.',
    badge: 'Synth',
  },
];

export interface WorkstationSidebarProps {
  activeToolId: string;
  onSelectTool: (id: string) => void;
}

export function WorkstationSidebar(props: WorkstationSidebarProps) {
  const [collapsed, setCollapsed] = createSignal(false);
  const [collapsedCategories, setCollapsedCategories] = createSignal<Record<string, boolean>>({});

  const toggleCategory = (cat: string) => {
    setCollapsedCategories((prev) => ({
      ...prev,
      [cat]: !prev[cat],
    }));
  };

  const [searchQuery, setSearchQuery] = createSignal('');

  const isCategoryCollapsed = (cat: string) => !!collapsedCategories()[cat];

  const categories = () => {
    const q = searchQuery().trim().toLowerCase();
    const map = new Map<string, ToolItem[]>();
    for (const tool of TOOLS_LIST) {
      if (!map.has(tool.category)) {
        map.set(tool.category, []);
      }
      if (!q) {
        map.get(tool.category)!.push(tool);
      } else {
        const matches =
          tool.name.toLowerCase().includes(q) ||
          tool.id.toLowerCase().includes(q) ||
          tool.description.toLowerCase().includes(q) ||
          (tool.tagline && tool.tagline.toLowerCase().includes(q)) ||
          (tool.badge && tool.badge.toLowerCase().includes(q)) ||
          tool.category.toLowerCase().includes(q);
        if (matches) {
          map.get(tool.category)!.push(tool);
        }
      }
    }
    if (q) {
      return Array.from(map.entries()).filter(([_, tools]) => tools.length > 0);
    }
    return Array.from(map.entries());
  };

  return (
    <aside
      class={`bg-[var(--bg-panel-header)] border-r border-[var(--border-color)] flex flex-col shrink-0 transition-all select-none ${
        collapsed() ? 'w-12' : 'w-68'
      }`}
    >
      {/* Sidebar Header */}
      <div class="h-9 px-3 flex items-center justify-between border-b border-[var(--border-color)] text-[11px] font-mono text-[var(--text-muted)]">
        <Show when={!collapsed()}>
          <span class="font-bold tracking-wider uppercase">TOOLBOX</span>
        </Show>
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed())}
          class="w-6 h-6 flex items-center justify-center hover:bg-white/10 rounded-[2px] text-[var(--text-main)] transition-colors cursor-pointer"
          title={collapsed() ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed() ? '▶' : '◀'}
        </button>
      </div>

      {/* Search Bar */}
      <Show when={!collapsed()}>
        <div class="px-2 py-1.5 border-b border-[var(--border-color)] bg-[var(--bg-panel-header)]">
          <div class="relative flex items-center">
            <span class="absolute left-2 text-[10px] text-[var(--text-muted)] pointer-events-none select-none">
              🔍
            </span>
            <input
              type="text"
              value={searchQuery()}
              onInput={(e) => setSearchQuery(e.currentTarget.value)}
              placeholder="Search Tools..."
              class="w-full h-6 pl-6 pr-6 bg-[var(--bg-input)] border border-[var(--border-color)] rounded-[3px] text-[11px] font-mono text-[var(--text-main)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-color)] transition-colors"
            />
            <Show when={searchQuery().length > 0}>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                class="absolute right-1.5 w-4 h-4 flex items-center justify-center text-[10px] text-[var(--text-muted)] hover:text-white rounded-[2px] transition-colors cursor-pointer"
                title="Clear search"
              >
                ✕
              </button>
            </Show>
          </div>
        </div>
      </Show>

      {/* Categories & Tools */}
      <div class="flex-1 min-h-0 overflow-y-auto dcc-scroll py-2">
        <Show when={categories().length === 0}>
          <div class="px-3 py-6 text-center text-[11px] font-mono text-[var(--text-muted)]">
            No tools matching "{searchQuery()}"
            <div class="mt-2">
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                class="text-[var(--accent-color)] hover:underline cursor-pointer text-[10px]"
              >
                Clear search
              </button>
            </div>
          </div>
        </Show>
        <For each={categories()}>
          {([categoryName, tools]) => {
            const isCollapsed = () => {
              if (searchQuery().trim().length > 0) return false;
              return isCategoryCollapsed(categoryName);
            };
            const containsActiveTool = () => tools.some((t) => t.id === props.activeToolId);

            return (
              <div class="mb-2">
                <Show when={!collapsed()}>
                  <button
                    type="button"
                    onClick={() => toggleCategory(categoryName)}
                    class="w-full px-2.5 py-1.5 flex items-center justify-between text-left bg-[#1a1b1e] hover:bg-[#222428] border-y border-[#141517] transition-colors cursor-pointer group select-none"
                    title={isCollapsed() ? `Expand ${categoryName}` : `Collapse ${categoryName}`}
                  >
                    <div class="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#94a3b8] group-hover:text-white font-bold">
                      <span class="text-[8px] transition-transform duration-150 inline-block w-2.5 text-[#64748b]">
                        {isCollapsed() ? '▶' : '▼'}
                      </span>
                      <span>{categoryName}</span>
                      {containsActiveTool() && isCollapsed() && (
                        <span class="w-1.5 h-1.5 rounded-full bg-[var(--accent-color)]" title="Active tool inside" />
                      )}
                    </div>
                    <span class="font-mono text-[9px] px-1 py-0.5 rounded-[2px] bg-black/40 text-[#64748b] group-hover:text-[#94a3b8]">
                      {tools.length}
                    </span>
                  </button>
                </Show>
                <Show when={collapsed() || !isCollapsed()}>
                  <div class="flex flex-col gap-0.5 px-1 py-1">
                    <For each={tools}>
                      {(t) => {
                        const isActive = () => props.activeToolId === t.id;
                        return (
                          <button
                            type="button"
                            onClick={() => props.onSelectTool(t.id)}
                            class={`w-full text-left rounded-[2px] transition-colors flex items-center gap-2 cursor-pointer h-7 ${
                              collapsed() ? 'p-1.5 justify-center' : 'px-2.5'
                            } ${
                              isActive()
                                ? 'bg-[var(--accent-color)] text-white font-semibold shadow-sm'
                                : 'text-[#e2e8f0] hover:bg-white/10 hover:text-white'
                            }`}
                            title={t.description || t.name}
                          >
                            <span class={`w-1.5 h-1.5 rounded-full shrink-0 ${isActive() ? 'bg-white' : 'bg-[#64748b]'}`} />
                            <Show when={!collapsed()}>
                              <div class="flex-1 min-w-0 flex items-center justify-between gap-1.5">
                                <span class="font-mono text-[11px] truncate tracking-wide">{t.name}</span>
                                {t.badge && (
                                  <span
                                    class={`text-[8px] font-mono uppercase px-1 rounded-[2px] shrink-0 ${
                                      isActive()
                                        ? 'bg-white/25 text-white'
                                        : 'bg-[#18191b] text-[#94a3b8]'
                                    }`}
                                  >
                                    {t.badge}
                                  </span>
                                )}
                              </div>
                            </Show>
                          </button>
                        );
                      }}
                    </For>
                  </div>
                </Show>
              </div>
            );
          }}
        </For>
      </div>
    </aside>
  );
}
