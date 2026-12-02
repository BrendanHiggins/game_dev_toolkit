# Implementation Tasks: Better seamless algorithm for tiletexture

This document breaks down the feature plan into actionable, testable tasks.
Each user story phase is independently executable.

## Phase 1 – Setup

- [x] T001 Install project dependencies and start dev server (root workspace)
- [x] T002 Verify existing `tiletexture` page works in development environment

## Phase 2 – Foundational

- [x] T003 [P] Create new helper file `src/lib/seamless.ts` with exported
      `makeSeamless(canvas: HTMLCanvasElement, settings: {overlap:number, mirror:boolean}): void`
- [x] T004 [P] Add basic unit test scaffolding (if not already present) to
      support testing `makeSeamless` under `tests/unit/seamless.test.ts`

## Phase 3 – User Story 1: Generate truly seamless textures (P1)

- [x] T005 [US1] Implement pixel-wise blending algorithm in
      `src/lib/seamless.ts` following research notes (smoothstep weights,
      horizontal+vertical pass, respect overlap setting).
- [x] T006 [US1] Write unit tests for `makeSeamless` covering:
      - small canvases (1×1, 2×2)
      - overlap 0, 25, 50 values
      - verify that tiling 3×3 the output has identical adjacent edges.
- [x] T007 [US1] Update `TileTexture.process()` in
      `src/routes/tools/tiletexture/index.tsx` to call `makeSeamless` with
      current `blend()` and `mirrorMode()` values before exporting dataUrl.
- [x] T008 [US1] Ensure `process()` yields to the browser (e.g. using
      `requestAnimationFrame` or a small timeout) for large canvas sizes.
- [x] T009 [US1] Implement non-blocking warning UI when settings make seamlessness
      impossible (edge case detection in `makeSeamless` or caller).

## Phase 4 – User Story 2: Preview tiling before export (P2)

- [x] T010 [US2] Confirm `previewStyle` continues to generate a tiled CSS
      background from `dataUrl` and updates when output changes.
- [x] T011 [US2] Add an automated test (or manual check) that verifies the
      preview displays a repeated pattern when an image is loaded and generated.

## Phase 5 – User Story 3: Preserve existing tool workflow (P3)

- [ ] T012 [US3] Run regression manual tests: import, adjust brightness/contrast,
      change export size, mirror toggle, copy/export – ensure behavior matches
      previous version.
- [ ] T013 [US3] Add regression tests if possible exercising the same flows.
- [ ] T014 [US3] Test edge case of very small canvas (1×1) and confirm algorithm
      returns a valid solid-color tile without errors.

## Final Phase – Polish & cross-cutting

- [ ] T015 [P] Run `pnpm run format` and ensure formatting passes.
- [ ] T016 [P] Update documentation comment block in `index.tsx` to mention new
      algorithm and preview behavior.
- [ ] T017 [P] Review performance with a profiler; optimize if 512×512 generation
      takes >1s.
- [ ] T018 [P] Prepare a pull request with changelog entry describing the
      improved seamless algorithm and new preview feature.

---

**Dependencies**

- Phase 3 tasks depend on Phase 2 file scaffolding (`T003`, `T004`).
- Phase 4 can run in parallel once `T007` sets `dataUrl` correctly.
- Phase 5 is mostly verification and can overlap other phases.

**Parallel Execution Notes**

Tasks marked `[P]` only touch separate files or are independent and may be
worked on concurrently by different developers or in any order.

**MVP Scope**

An MVP would be completing Phase 3 only (US1) since it directly fixes seams and
provides value even without the tiled preview or regression checks.

