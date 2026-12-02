# Research Notes: seamless texture algorithm

## Unknowns & Questions

- What algorithm provides visually better seamless results than the existing
  "offset‑and‑blend quadrant" technique?
- Can the solution be implemented efficiently in plain JS/Canvas with no extra
  dependencies?
- How to handle pathological input (high‑frequency detail, hard edges)?
- What preview strategy is simplest and least code?

## Investigation

1. **Common tutorials** — many guides suggest the "offset by half and blur the
   seams" method. This is essentially what the old tool does, but clarity on
   weighting and blending kernel matters.  Some authors propose tiling a 3×3
   grid and then blurring only the inner seams.

2. **Edge‑averaging with smoothstep weights** — rather than copying quadrants
   then blending separately, compute for each pixel a weighted average of its
   value and the corresponding pixel on the opposite edge, using a cosine or
   linear ramp based on distance to the edge.  Doing both axes in one pass
   avoids artifacts where horizontal and vertical blends interfere.

3. **Frequency‑domain periodic enforcement** — make the image periodic by
   transforming to Fourier space and zeroing out non‑periodic components.  This
   produces mathematically perfect tiling but is expensive and overkill for a
   browser tool.

4. **Poisson blending / image quilting** — advanced techniques exist (e.g.,
   seamless cloning) but require iterative solvers and are too heavy for our
   constraints.

5. **Mirror tiling fallback** — the existing mirror symmetry option is still
   useful; the new algorithm should remain compatible with it.

6. **Preview implementation** — reuse the existing CSS‑background repeat trick
   rather than drawing multiple canvases. That code already works and simply
   uses the generated data URL; it satisfies the requirement with no changes.

## Decision

Implement a new helper `makeSeamless(canvas: HTMLCanvasElement, settings)` in
`src/lib/seamless.ts` that performs the following steps:

1. Read image data from the source canvas.
2. For every pixel compute a blend between it and its wrapped neighbor on the
   opposite edge.  The weight is determined by distance to the nearest border
   and an "overlap" parameter (same as current `blend` slider).  Use a
   smoothstep (cosine) ramp to avoid hard transitions.
3. Perform the horizontal and vertical blending in a single pass so the
   diagonal corners also match without extra artifacts.
4. Optionally apply the mirror symmetry after the seamless pass (mirror before
   or after should be explored; mirror before is simpler).

Rationale: this method is still very cheap (one canvas read/write per pixel),
produces more predictable results than the quadrant technique, and can be
controlled by the existing overlap slider.  It also naturally extends to tiny
(1×1) canvases and respects the mirror flag.  No new dependencies are required.

The tiled preview requirement is already satisfied by existing CSS code
(`previewStyle`); no research needed beyond verifying that the preview is
updated when `dataUrl` changes.

Alternatives considered but rejected:

- Fourier-based approach: too complex and heavy for JS.
- External libraries (e.g., glfx.js) would bloat the bundle.
- Poisson/image quilting: overkill and nondeterministic for large images.

## Research Conclusion

Proceed with a custom pixel‑space blending algorithm as described.  This
algorithm will replace the contents of `process()` in `index.tsx` and will be
factored into a helper for clarity and testing.  The existing preview logic can
remain unchanged.  Mirror symmetry continues to be a separate toggle applied
after the seamless conversion.

