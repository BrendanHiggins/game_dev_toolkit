# Game Dev Grab Bag Tools (Desktop Edition)

High-performance desktop procedural texture, game audio, and game development asset workstation built with **Electron**, **TypeScript**, **SolidJS**, **Three.js**, **Web Audio DSP**, **Bun**, and **Tailwind CSS v4**.

Featuring a sleek CAD / DCC dark engineering workstation theme (inspired by Fusion 360, Unreal Engine, and Blender), native packable cross-platform desktop distribution, and interactive real-time 3D Three.js viewports.

---

## Highlights & Workstation Architecture

- **High-Density DCC / CAD Engineering UI**: Engineered with an ultra-compact, distraction-free CAD interface. Includes collapsible tool explorer sidebar, live menu bars, bottom telemetry status strip, and multiple selectable workstation themes (`CAD Slate`, `Cyberpunk Cyan`, `Matrix Green`, `OLED Contrast`).
- **Interactive 3D WebGL Viewports**: Embedded Three.js preview viewports for real-time asset validation, including orbitable 360° skybox panoramas and rotating 3D meshes (Cube, Sphere, Cylinder, Plane) with dynamic directional lighting and specular normal shading.
- **Client-Side Real-Time Web Audio DSP**: Integrated Web Audio API processing pipelines for seamless loop points, zero-crossing detection, multi-rate audio transcoding, real-time bitcrushing, and batch SFX variation generation.
- **Fast, Local, and Offline**: 100% client-side desktop processing with zero cloud dependencies, data collection, or network latencies. Pixel and texture algorithms run directly on typed buffers and canvas contexts.
- **Native OS Integration**: Native file system save dialogs (`file:save-image`), image imports (`file:open-image`), clipboard bitmap transfers (`clipboard:copy-image`), and window management via Electron IPC.
- **Cross-Platform Distribution**: Ready-to-package configurations for Windows (`.exe` NSIS installer & standalone portable), macOS, and Linux (`AppImage` & `.deb`).

---

## Tools Catalog

The suite is organized into 4 primary engineering categories:

### 1. Color Labs

| Tool | Category | Key Capabilities |
|---|---|---|
| **LUT Ripper** | Color Labs | Extract color lookup tables and grading transformations from before-and-after image pairs or graded HALD images into standard `.cube` and HALD 8/4 PNG formats. Also generates neutral identity HALDs for external grading in Photoshop/DaVinci. |
| **LUT Studio** | Color Labs | Interactive color grading studio to create, adjust, and export HALD / 3D LUTs (exposure, brightness, contrast, saturation, gamma, hue rotation, 3-way shadows/midtones/highlights split toning, and color balance) with real-time viewport preview. |
| **Palette Swapper** | Color Labs | Detect and extract dominant color palettes from sprites and pixel art, and dynamically remap them to target presets (Game Boy, PICO-8, NES, Team Red, Team Blue, Acid, Golden, Shadow) with export to `.gpl`, `.hex`, and `.json`. |

### 2. Audio Tools

| Tool | Category | Key Capabilities |
|---|---|---|
| **Audio Looper** | Audio Tools | Visual audio waveform loop point editor with zero-crossing detection, equal-power / linear seam crossfading, and seamless loop playback with export to 16-bit RIFF WAV. |
| **OGG Transcoder** | Audio Tools | Transcode audio sample rates (8kHz - 48kHz), downmix channels (mono / stereo), quantize bit depths (8-bit to 32-bit), and convert between WAV and OGG/Opus formats with real-time compression telemetry. |
| **Bit Crusher** | Audio Tools | Real-time DSP bitcrusher effect with sample rate decimation, bit depth reduction (1-16 bits), pre-gain drive saturation ($\tanh$ curve), wet/dry mix, clock jitter, and dual clean/crushed waveform oscilloscope. |
| **Audio Variants** | Audio Tools | SFX generator that takes a base sound effect (or procedural footstep, punch, coin, explosion) and synthesizes $N$ randomized pitch/frequency/gain/timing variations for game audio sound sets. |

### 3. Image Tools

| Tool | Category | Key Capabilities |
|---|---|---|
| **Pixelit Studio** | Image Tools | Downscale and quantize pixel art with Floyd-Steinberg error diffusion dithering, customizable palette bit-depths, and BCS (brightness, contrast, saturation) color grading. |
| **Normal Map Gen** | Image Tools | Convert heightmaps and diffuse textures into tangent-space normal maps via an optimized Sobel filter, with configurable intensity, channel inversion (DirectX / OpenGL formats), and live 3D lit mesh preview. |
| **Atlas Generator** | Image Tools | 2D bin-packing texture atlas and sprite sheet generator with transparent border trimming, 1px bleed extrusion, power-of-two constraints, and export to PNG, Pixi/Godot JSON, and CSS rules. |
| **Gradient Gen** | Image Tools | Author multi-stop linear (8 compass directions) and radial gradients with alpha transparency, color presets (Sunset, Cyberpunk, Ocean, Fire), and high-resolution export. |
| **Image Processor** | Image Tools | Modular multi-operation pipeline supporting power-of-two scaling, brightness/contrast, grayscale, color inversion, binarization thresholding, and 3x3 convolution kernels (blur, sharpen, edge detect, emboss). |
| **Image Blend** | Image Tools | Two-layer image compositor supporting game & DCC blend modes (Normal, Multiply, Screen, Overlay, Darken, Lighten, Color Dodge, Linear Burn, Difference, Add, Subtract) with opacity control. |
| **Bulk Alpha Threshold** | Image Tools | Clean alpha transparency for sprite batches with configurable alpha cutoff, opaque snapping, edge de-fringing (color bleed to eliminate halos), and un-premultiplication. |
| **Grunge Engine** | Image Tools | Procedural surface imperfection generator (directional scratches, dust speckles, grime noise, water stain rings) with PBR roughness map export and real-time 3D lit mesh preview. |
| **Seamless Tile** | Image Tools | Transform textures into seamlessly repeating game surfaces using overlapping edge blending and mirror tiling, with 2x2 and 4x4 tiling inspection and live 3D rotating mesh inspection. |
| **VRAM Crush** | Image Tools | Optimize GPU memory footprint by converting textures to 16-bit (RGB 565 / RGBA 4444), 8-bit (RGB 332), or 4-bit indexed formats with Bayer/Floyd dithering, complete mipmap chain inspection, and memory reduction telemetry. |

### 4. Procedural & World

| Tool | Category | Key Capabilities |
|---|---|---|
| **Skybox Gen** | Procedural & World | Procedurally synthesize equirectangular space skyboxes and atmospheric panoramas with zenith/horizon gradients, starfields, multi-octave fBm nebulae, water ripples, and an interactive 360° Three.js orbit viewer. |
| **Noise Synthesizer** | Procedural & World | Multi-layer procedural texture generator combining Simplex, Musgrave fractal, Cellular, and Voronoi noise with layer blending modes (Multiply, Screen, Overlay, Lighter). |
| **Splatter Gen** | Procedural & World | Seedable pseudo-random procedural blood, ink, and decal splatter generator with chaos tuning, droplet spread controls, radial symmetry axes, and organic hole punching. |

---

## Architecture & Technology Stack

| Layer | Technology | Details |
|---|---|---|
| **Runtime & Shell** | Electron 39 | Native desktop windowing, OS IPC, context isolation, and hardware acceleration |
| **Packaging** | Electron-Builder 26 + Electron-Vite 5 | Multi-platform compilation and packaging for Windows, macOS, and Linux |
| **Frontend Framework** | SolidJS 1.9 | Ultra-lightweight reactive signals architecture with zero Virtual DOM overhead |
| **3D Rendering** | Three.js 0.185 | WebGL shaders, OrbitControls, panoramic skybox spheres, and lit normal-mapped primitives |
| **Audio Processing** | Web Audio API / DSP | AudioContext, OfflineAudioContext, ScriptProcessor DSP nodes, and RIFF WAV encoding |
| **Styling & Theming** | Tailwind CSS v4 + DCC Tokens | Custom CSS variables for CAD workstation themes and high-density layouts |
| **Runtime & Tooling** | Bun / Vite 7 / TypeScript 5.9 | Blazing-fast development server, hot module replacement, and strict type safety |
| **Testing** | Vitest 4 + JSDOM | Comprehensive unit test suite covering math, color spaces, DSP, kernels, and packing algorithms |

---

## Development & Desktop Packaging Commands

```bash
# Install dependencies
bun install
# or
npm install

# Run in development mode (hot-reloading Electron app)
bun run dev
# or
npm run dev

# Run typechecks across main, preload, and renderer processes
npm run typecheck

# Run unit test suite (Vitest + JSDOM)
npm run test

# Run tests in watch mode
npm run test:watch

# Build production bundle
npm run build

# Package unpacked desktop application (dist/win-unpacked)
npm run build:unpack

# Package Windows installer and standalone portable executable
npm run build:win

# Package macOS application
npm run build:mac

# Package Linux AppImage and Debian package
npm run build:linux
```

---

## Quality Assurance & Testing

The project includes unit tests located under `tests/unit/` running on Vitest with JSDOM mocks:
- `lut.test.ts`: 3D LUT construction, trilinear interpolation, color grading parameters, and before-after pair extraction.
- `palette.test.ts`: Dominant palette clustering, Euclidean distance, palette remapping, and GPL/HEX/JSON export.
- `audioLooper.test.ts`: Waveform zero-crossing detection, equal-power seam crossfading, and RIFF WAV encoding.
- `audioTranscode.test.ts`: Linear audio resampling, channel downmix/upmix, and bitrate/size telemetry.
- `bitCrusher.test.ts`: Discrete bit depth reduction, sample-and-hold downsampling, and drive saturation.
- `audioVariants.test.ts`: Deterministic PRNG variation generation, pitch shifting, and procedural SFX synthesis.
- `atlas.test.ts`: 2D bin packing, transparent border trimming, and JSON/CSS coordinate export.
- `imageProcessor.test.ts`: Pipeline execution, threshold binarization, and 3x3 convolution filtering.
- `imageBlend.test.ts`: 10 DCC blend modes, opacity blending, and two-layer canvas compositing.
- `alphaThreshold.test.ts`: Alpha threshold cutoff, edge de-fringing with neighbor color bleed, and inversion.
- `grunge.test.ts`: Procedural surface scratches, dust, grime, and glossiness map inversion.
- `vramCrush.test.ts`: VRAM footprint calculations, bit depth quantization, and mipmap pyramid chain generation.
- `color.test.ts`: Palette quantization, RGB/hex transformations, and brightness/contrast/saturation computations.
- `normalMap.test.ts`: Sobel filter kernel calculations, DirectX/OpenGL green channel inversion, and vector normalization.
- `seamless.test.ts`: Linear and cosine edge blending math and mirror wrap bounds.
- `noise.test.ts`: Procedural Simplex, Voronoi, and Musgrave noise value ranges and determinism.
- `procedural.test.ts`: Procedural skybox fBm/Worley noise generation, Splatter PRNG distribution, radial symmetry transforms, and seed reproducibility.

---

## Keyboard Shortcuts

- `Ctrl + S` / `Cmd + S`: Export the active tool's canvas to PNG (prompts native save dialog)
- `Ctrl + C` / `Cmd + C`: Copy the active canvas bitmap directly to the system clipboard
