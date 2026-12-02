# Game Dev Grab Bag Tools

High-performance desktop procedural texture and game development asset workstation built with **Electron**, **TypeScript**, **SolidJS**, **Three.js**, **Bun**, and **Tailwind CSS v4**.

Featuring a sleek CAD / DCC dark engineering workstation theme (inspired by Fusion 360, Unreal Engine, Blender, and Slip-Sound), native cross-platform desktop distribution, and interactive real-time 3D Three.js viewports.

---

## Workspace Structure

The repository workspace contains:

- **[`stuyk.tools.v2-main/`](./stuyk.tools.v2-main/)**: The standalone **Game Dev Grab Bag Tools** desktop workstation application codebase (Electron + SolidJS + Three.js + Bun).

---

## Highlights & Workstation Architecture

- **High-Density DCC / CAD Engineering UI**: Ultra-compact, distraction-free CAD interface. Includes collapsible tool explorer sidebar, live menu bars, bottom telemetry status strip, and multiple selectable workstation themes (`CAD Slate`, `Cyberpunk Cyan`, `Matrix Green`, `OLED Contrast`).
- **Interactive 3D WebGL Viewports**: Embedded Three.js preview viewports for real-time asset validation, including orbitable 360° skybox panoramas and rotating 3D meshes (Cube, Sphere, Cylinder, Plane) with dynamic directional lighting and specular normal shading.
- **Fast, Local, and Offline**: 100% client-side desktop processing with zero cloud dependencies, data collection, or network latencies. Pixel and texture algorithms execute directly on typed buffers and canvas contexts.
- **Native OS Integration**: Native file system save dialogs (`file:save-image`), image imports (`file:open-image`), clipboard bitmap transfers (`clipboard:copy-image`), and window management via Electron IPC.
- **Cross-Platform Distribution**: Ready-to-package configurations for Windows (`.exe` NSIS installer & standalone portable), macOS, and Linux (`AppImage` & `.deb`).

---

## Tools Catalog

| Tool | Category | Key Capabilities |
|---|---|---|
| **Pixelit Studio** | Image & Sprite | Downscale and quantize pixel art with Floyd-Steinberg error diffusion dithering, customizable palette bit-depths, and BCS (brightness, contrast, saturation) color grading. |
| **Normal Map Gen** | Image & Sprite | Convert heightmaps and diffuse textures into tangent-space normal maps via an optimized Sobel filter, with configurable intensity, channel inversion (DirectX / OpenGL formats), and live 3D lit mesh preview. |
| **Seamless Tile** | Texture & Material | Transform textures into seamlessly repeating game surfaces using overlapping edge blending and mirror tiling, with 2x2 and 4x4 tiling inspection and live 3D rotating mesh inspection. |
| **Gradient Gen** | Texture & Material | Author multi-stop linear (8 compass directions) and radial gradients with alpha transparency, color presets (Sunset, Cyberpunk, Ocean, Fire), and high-resolution export. |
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
| **Styling & Theming** | Tailwind CSS v4 + DCC Tokens | Custom CSS variables for CAD workstation themes and high-density layouts |
| **Runtime & Tooling** | Bun / Vite 7 / TypeScript 5.9 | Blazing-fast development server, hot module replacement, and strict type safety |
| **Testing** | Vitest 4 + JSDOM | Comprehensive unit test suite covering math, color spaces, Sobel kernels, tiling, and PRNG algorithms |

---

## Quickstart & Desktop Packaging Commands

Navigate to the application directory:

```bash
cd stuyk.tools.v2-main
```

Then execute:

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

The test suite is located under `stuyk.tools.v2-main/tests/unit/` running on Vitest with JSDOM canvas mocks:
- `color.test.ts`: Palette quantization, RGB/hex transformations, and brightness/contrast/saturation computations.
- `normalMap.test.ts`: Sobel filter kernel calculations, DirectX/OpenGL green channel inversion, and vector normalization.
- `seamless.test.ts`: Linear and cosine edge blending math and mirror wrap bounds.
- `noise.test.ts`: Procedural Simplex, Voronoi, and Musgrave noise value ranges and determinism.
- `procedural.test.ts`: Procedural skybox fBm/Worley noise generation, Splatter PRNG distribution, radial symmetry transforms, and seed reproducibility.

---

## Keyboard Shortcuts

- `Ctrl + S` / `Cmd + S`: Export the active tool's canvas to PNG (prompts native save dialog)
- `Ctrl + C` / `Cmd + C`: Copy the active canvas bitmap directly to the system clipboard
