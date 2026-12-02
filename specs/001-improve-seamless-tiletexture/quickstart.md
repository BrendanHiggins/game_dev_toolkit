# Quickstart: Developing improved seamless tiletexture

1. **Checkout branch**: `git checkout 001-improve-seamless-tiletexture`.
2. **Install dependencies**: run `pnpm install` in the repo root (already done).
3. **Run dev server**: `pnpm run dev` and open `http://localhost:3000/tools/tiletexture`.
4. **Observe current behavior**: upload an image and generate tiles to understand
   the existing seams and blending controls.
5. **Algorithm helper**: create `src/lib/seamless.ts` and export
   `makeSeamless(canvas, {overlap, mirror})` according to research notes.
6. **Modify `TileTexture.process()`** to call `makeSeamless` after drawing the
   source image and before exporting the data URL. Preserve brightness/contrast
   filters and mirror toggle as described.
7. **Add unit tests** if desired: new helper is pure and can be tested by
   feeding a small canvas and inspecting resulting pixel values for repeatable
   edges.
8. **Verify preview**: existing CSS `previewStyle` should update when
   `dataUrl` changes; no changes needed unless a bug is found.
9. **Manual testing**:
   - Generate textures with various overlap values and verify 3×3 tiling has no
     seams.
   - Use the XY mirror checkbox and check the preview again.
   - Try 1×1 and very small canvases to confirm graceful behavior.
   - Export and import the PNG into an external editor to confirm tileability.
10. **Finish**: once tests and manual checks pass, commit changes and open a
    pull request for review.

