<div align="center">
  <img src="./conway-life-glider.png" width="72" height="72" alt="Game Dev Toolkit" />
  <h1>Game Dev Toolkit</h1>
  <p>
    An offline desktop workstation for fast game dev asset work — combining 24 texture, color, and audio utilities with a built-in layered <strong>Texture Paint</strong> editor.
  </p>
</div>

---

## Why Use Game Dev Toolkit?

Game Dev Toolkit replaces juggling heavy image editors, audio suites, and one-off web utilities for everyday game development tweaks:

- **Toolbox + Texture Paint in One Window**: Flip between the modular **Toolbox** and the freehand **Texture Paint** editor from the top-left switcher without losing layers, brush packs, or canvas state.
- **Seamless `Send To ▾` Workflow**: Paint a texture in Texture Paint, send it straight to **Normal Map Gen**, **Pixel It**, **Seamless Texture Tile**, or **Color Grading (LUT)** — and send edited results right back as a layer.
- **Interactive 2D & 3D Inspection**: Zoom and pan pixel-accurate 2D viewports (even on tiny `16×16` or `64×64` sprites) and preview materials on real-time rotating 3D meshes (`Cube`, `Sphere`, `Cylinder`, `Plane`) with dynamic lighting.
- **Fast Drag, Drop, Paste & Export**: Drop images or Photoshop `.abr` brushes directly into the window, paste from your clipboard with `Ctrl+V`, copy results with `Ctrl+C`, and export PNG, WebP, JPEG, `.cube` LUTs, `.json` atlases, or `.wav` / audio clips.
- **100% Local & Offline**: Every filter, synthesizer, and DSP processor runs locally on your machine with zero accounts, cloud uploads, or telemetry.

---

## Workspaces & Tools

### Texture Paint

A lightweight layered raster & brush studio built for sketching sprites, painting masks, weathering textures, and cleaning up assets:

- **Up to 10 Layers**: Independent visibility, lock, opacity, blend modes, duplicate, merge down, reorder, and per-layer thumbnails.
- **Photoshop `.abr` Brush Support**: Import `.abr` brush libraries alongside built-in soft/hard/textured tips, complete with spacing, flow, angle, size/angle jitter, scatter, texture painting, and a Brush Randomizer.
- **Tools & Selections**: Brush, Eraser, Contiguous/Layer Flood Fill, Eyedropper, Magic Wand, Select By Color (`RGB` / `Delta E`), Rectangular Marquee with animated marching ants, and Hand/Pan.
- **Precision View Controls**: Scroll-to-cursor zoom up to `3200%`, optional Aseprite-style pixel grid at high zoom, and multi-step Undo/Redo.

---

### Toolbox

All 24 utilities are organized in a searchable sidebar with collapsible categories:

#### Image Tools
| Tool | What It Does |
|---|---|
| **Pixel It** | Downscale and quantize images into crisp pixel art using adaptive palettes or retro presets (`Game Boy`, `PICO-8`, `NES`, `ENDESGA 32`, `CGA`, `Legacy Quake II LUT`), Floyd-Steinberg / Atkinson / Bayer dithering, structural outlines, and brightness/contrast/saturation gain. |
| **Normal Map Gen** | Extract tangent-space normal maps from height or diffuse textures via Sobel gradients, with intensity tuning, DirectX/OpenGL Y-flip, and a live 3D lit mesh preview. |
| **Atlas Generator** | Pack sprites into power-of-two texture atlases using MaxRects shelf packing with alpha trimming, edge extrusion padding, and JSON/CSS coordinate export. |
| **Image Processor** | Non-destructive image adjustment pipeline with flips, 90° rotations, contrast/brightness/saturation, invert, grayscale, multiply tint, binarization, convolution filters, POT/aspect export, and Undo. |
| **Image Blend** | Multi-layer compositor with an optional solid color Layer 0, up to 3 image layers with individual blend modes and opacities, plus an optional Luma/Alpha mask layer. |
| **Overlay Engine** | Stack up to 4 transformed overlay layers (`B–E`) on top of a base texture (`A`) with procedural noise wear, luma masking, color tinting, blend modes, rotation/scale, and one-click layer randomization. |
| **Bulk Alpha Threshold** | Batch luminance-to-alpha keyer for VFX cards, decals, and sprites — strips dark backgrounds, shapes transparency across a brightness band, and batch exports clean PNGs. |
| **Seamless Texture Tile** | Remove tiling seams using edge crossfading and mirror blending, backed by `2×2` / `4×4` repeat views and a live 3D mesh preview. |
| **VRAM Crush** | Preview and quantize textures into compact memory formats (`RGB565`, `RGBA4444`, `8-bit`, `4-bit`) with Bayer dithering and mipmap pyramid VRAM size estimates. |
| **Channel Packer** | Pack grayscale maps into `R/G/B/A` channels for Unreal ORM or Unity Mask workflows with per-channel invert and fallbacks, or unpack an RGBA texture into 4 separate maps. |
| **Sprite Slicer** | Slice sprite sheets by grid columns, rows, margin, and padding, preview loop or ping-pong animations, export individual frames, or repack into a horizontal strip. |

#### Procedural
| Tool | What It Does |
|---|---|
| **Gradient Generator** | Design multi-stop linear (8 directions) and radial color/alpha ramps with draggable handles and built-in presets. |
| **Grunge Overlays** | Generate directional scratches, noise wear, speckle dust, and organic grime overlays for weathering textures and roughness maps. |
| **Noise Synthesizer** | Blend multi-layer Simplex, Voronoi/Cellular, and Musgrave fractal noise with octave, persistence, lacunarity, and blend-mode controls. |
| **Splatter Generator** | Create seedable blood, ink, and decal splatters with chaos tuning, droplet spread, radial symmetry, and organic cutouts. |

#### Color Tools
| Tool | What It Does |
|---|---|
| **Color Grading (LUT)** | Adjust exposure, brightness, contrast, saturation, gamma, hue, split toning, and color balance with live preview, and export graded images or `.cube` / HALD LUTs. |
| **Color Match (LUT)** | Compare an ungraded Before image against an edited After image (or HALD chart) to extract and export a reusable `.cube` or HALD LUT. |
| **Palette Swapper** | Extract dominant color clusters from sprites using perceptual color distance and remap them to alternate palettes for skins, team colors, or retro themes. |

#### Audio Tools
| Tool | What It Does |
|---|---|
| **Audio Looper** | Find clean zero-crossing loop points, apply equal-power crossfades across loop seams, and audition seamless loops live. |
| **Audio Cleanup** | Auto-trim leading/trailing silence, normalize peak levels, remove DC offset, add click-free Fade In/Out, reverse clips, and downmix stereo to mono. |
| **SFX Synth** | Synthesize retro and UI sound effects with oscillator shapes, pitch slides, vibrato, punch, LP/HP filters, game presets (`Click`, `Coin`, `Jump`, `Laser`, `Hit`, `Explosion`, `Power-Up`, `Whoosh`), and WAV export. |
| **Audio Variants** | Generate randomized pitch, playback rate, lowpass filter, and gain variations from a single sound for footsteps, impacts, and UI feedback. |
| **Bit Crusher** | Emulate vintage DAC hardware with sample-rate downsampling (down to `500 Hz`), `1–16` bit depth quantization, drive distortion, and wet/dry mix. |
| **OGG Transcoder** | Resample audio (`11 kHz` to `48 kHz`), downmix channels, and transcode compact game-ready audio files. |

---

## Keyboard Shortcuts

### Toolbox
| Shortcut | Action |
|---|---|
| `Ctrl+S` / `Cmd+S` | Export active canvas to PNG |
| `Ctrl+C` / `Cmd+C` | Copy active canvas to clipboard |
| `Ctrl+V` / `Cmd+V` | Paste clipboard image into active tool |
| `Drag & Drop` | Load dropped image file into active tool |
| `Scroll` / `+` / `-` | Zoom 2D viewport |
| `Drag` | Pan 2D viewport |
| `0` or `Double-Click` | Fit canvas to viewport |
| `1` | Reset zoom to `100%` |

### Texture Paint
| Shortcut | Action |
|---|---|
| `B` / `E` / `G` / `I` | Brush / Eraser / Flood Fill / Eyedropper |
| `W` / `C` / `M` / `H` | Magic Wand / Select By Color / Rect Marquee / Hand Pan |
| `[` / `]` | Decrease / Increase brush size |
| `X` / `D` | Swap Foreground & Background / Reset to Black & White |
| `Space` (hold) | Temporary Hand Pan |
| `Ctrl+Z` / `Ctrl+Y` | Undo / Redo (also `Ctrl+Shift+Z`) |
| `Ctrl+A` / `Ctrl+D` | Select All / Deselect |
| `Delete` / `Backspace` | Clear active selection or layer |
| `Ctrl+S` / `Ctrl+V` | Export PNG / Paste clipboard image as new layer |

---

## Building & Running from Source

Requires [Bun](https://bun.sh/) (or Node.js + npm):

```bash
# Install dependencies
bun install

# Launch the app in development mode
bun run dev

# Build production bundles
bun run build

# Package desktop installers / binaries
bun run build:win      # Windows NSIS setup & portable .exe
bun run build:mac      # macOS bundle
bun run build:linux    # Linux AppImage & .deb

# Run unit tests & typechecks
bun run test
bun run typecheck
```

---

## Credits & License

- Application icon (`conway-life-glider.png`) by [Delapouite](https://delapouite.com/) under [CC BY 3.0](http://creativecommons.org/licenses/by/3.0/).
- Bundled textures (Tiny Texture Pack 1, 2 & 3) by [Screaming Brain Studios](https://screamingbrainstudios.itch.io/).