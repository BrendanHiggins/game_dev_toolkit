# copilot-instructions — tools.stuyk.com

Purpose: give AI coding agents the _exact_ knowledge needed to be productive in this repo
(architecture, conventions, build/test commands, and examples).

Quick start

- Install & run locally: `pnpm install` → `pnpm run dev` (uses `vinxi dev`).
- Build / run prod: `pnpm run build` → `pnpm run start` (uses `vinxi`).
- Format: `pnpm run format` (Prettier). Node >= 22 required.

Big picture (why/how)

- SolidStart app with SSR entry points (`src/entry-server.tsx`, `src/entry-client.tsx`).
- All heavy work and tools run client-side in the browser (privacy-first — no server persistence).
- UI is composed of small Lit custom elements (`src/components/ui/*`) used inside Solid JSX.
- Routing is file-based under `src/routes` via `FileRoutes`.
- `vinxi` + Vite/Tailwind configured in `app.config.ts`.

Key directories & files to read first

- `src/routes/` — page/tools routes (add new tools here).
- `src/components/ui/` — Lit UI primitives (custom elements).
- `src/types/lit-jsx.d.ts` — JSX typings for Lit elements (must be updated when adding UI elements).
- `src/lib/` — algorithmic code (e.g. `color.ts` used by `Pixelit`).
- `src/entry-client.tsx` — import/register client-only custom elements.

Important project-specific conventions

- Lit <> Solid interop:
  - Use `prop:` to pass object/array props to Lit elements and `on:` to listen to CustomEvents (see
    `src/types/lit-jsx.d.ts`).
  - Custom events should be `bubbles: true` and `composed: true` so Solid receives them.
  - Lit UI pattern: `createRenderRoot() { return this; }` (no Shadow DOM) and
    `static get properties()`.
- Route/tool convention: add a folder under `src/routes/tools/<name>/index.tsx` to expose a tool
  page.
- Signals & rendering:
  - Keep signals flat and explicit; use `createEffect` for side-effects (see `Pixelit` for pattern).
  - Long CPU work should yield to the browser (the pixel pipeline uses a `raf()` helper). Consider
    WebWorkers for heavy processing.
  - Stores vs Signals:
    - Use `createStore` for arrays/objects when you need fine-grained updates to nested properties
      without replacing the entire value. Example: gradient `stops` where updating a single stop's
      `pos` or `alpha` should not force a full array re-render. Use path setters:
      `setStops(index, 'pos', value)`.
    - Use `createSignal` for primitives or when you intend to replace the whole value (e.g. a single
      `mode` string, a canvas reference or simple counters).
    - Prefer stores when child components receive object/array props that will be mutated
      frequently. Prefer signals when the prop is small or you explicitly swap the whole object.
  - UI component reuse:
    - When converting or building tools, prefer composing existing UI components from
      `src/components/ui/*`. Using shared UI elements (e.g. `UiButton`, `UiSlider`, `UiColorPicker`,
      `UiImageCanvas`) keeps visual/behavioral consistency and reduces duplication.
    - Try to wire values via `prop:` or CustomEvents `on:` rather than recreating UI logic. Only add
      new UI components when a pattern doesn't already exist.
    - When you add a new Lit UI element, import it in `src/entry-client.tsx` and add its type to
      `src/types/lit-jsx.d.ts` so Solid JSX recognizes the element.
- Persisted state: use `@solid-primitives/storage` (see `ThemeContext.tsx` — `makePersisted`).
- Path alias: `~/*` maps to `src/*` (configured in `tsconfig.json`).

Canonical examples (copy/paste-ready)

- Lit -> Solid event (file upload):
  `<ui-upload-image on:file-upload={(e: CustomEvent) => handleUpload(e.detail)} />`
- Passing props into Lit element from Solid:
  `<ui-select prop:options={[{label: 'native', value: 'native'}]} prop:value={String(exportSize())} on:update={(e) => setExportSize(e.detail)} />`
- Register new UI component (also add to `lit-jsx.d.ts`):
  - import your element in `src/entry-client.tsx`
  - add the element type to `src/types/lit-jsx.d.ts`

How to add a new tool (minimal steps)

1. Create `src/routes/tools/<tool-name>/index.tsx` (use `Pixelit` as the pattern).
2. If you add a new Lit UI element: implement in `src/components/ui/`, import in
   `src/entry-client.tsx`, and update `src/types/lit-jsx.d.ts`.
3. Keep UI logic client-side; use `raf()` or WebWorker for long tasks.
4. Run `pnpm run dev` and verify in browser.

Build / dev / debug

- Dev server: `pnpm run dev` (hot-reload)
- Production build: `pnpm run build` → `pnpm run start`
- Format with Prettier: `pnpm run format`

Constraints & current gaps

- No test framework configured (adds should include tests only if requested).
- `src/components/ToolBlock.tsx` lists many planned tools but only `src/routes/tools/pixelit/` is
  implemented.
- Keep modifications client-side unless explicitly extending server behaviour.

Where to look for algorithmic logic

- `src/lib/color.ts` — color-space helpers and `applyBCS` used by `Pixelit`.
- `src/routes/tools/pixelit/index.tsx` — canonical implementation pattern for a tool (reactive
  signals → offscreen buffer → sampling/quantize → paint).

If anything above is unclear or missing, tell me which section(s) to expand or correct. Thanks.
