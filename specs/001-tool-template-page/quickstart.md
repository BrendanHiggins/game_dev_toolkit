# Quickstart: Using the Tool Template Page

The template enables developers to add or migrate tools with consistent UI and minimal boilerplate.

## Create a new tool

1. In the workspace root run the development server:
   ```bash
   pnpm run dev
   ```
2. Copy the template file `src/routes/tools/template.tsx` into a new folder, e.g.: 
   ```bash
   cp src/routes/tools/template.tsx src/routes/tools/mynewtool/index.tsx
   ```
3. Update the copied file:
   - Change the component name to `MyNewTool`.
   - Import any new `ui-` components you need and register them in `src/entry-client.tsx`.
   - Replace placeholder signals/stores with your own state and logic.
   - Port any existing JavaScript, converting to Solid `createSignal`/`createEffect` as necessary.
   - Remove or replace the `<div class="placeholder">` block with your UI.
4. Refresh the browser at `http://localhost:3000/tools/mynewtool` to see your new page.

## Migrate an existing tool

1. Open the existing tool's `index.tsx` file (e.g. `pixelit`).
2. Replace its contents with the template or merge manually: keep custom state and effect code, but borrow the layout, imports, and comments from the template.
3. Verify that any raw JS is ported to Solid patterns and that any helper functions are placed in `src/lib/` if reusable.
4. Run `pnpm run dev` and check that the tool still works and matches the look of other tools.

## Template location and purpose

The canonical template lives at `src/routes/tools/template.tsx`. It compiles on its own and renders a simple placeholder box; this ensures the file stays valid even when copied verbatim.  Use it as the starting point for all new tools and as a reference when modernising old ones.