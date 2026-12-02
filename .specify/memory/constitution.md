<!--
Sync Impact Report
- Version change: none → 1.0.0 (initial adoption)
- Added principles:
  • I. Client‑Heavy Privacy‑First
  • II. Small, Composable UI Primitives
  • III. Solid/Lit Interop Patterns
  • IV. Simple Client‑Side Logic & Performance
  • V. Development Practices & Persistence
- Added sections: Technical Constraints; Development Workflow & Review; Governance details
- Removed placeholder tokens from template; no residual brackets remain
- Templates reviewed: plan-template.md ✅, spec-template.md ✅, tasks-template.md ✅ (no updates required)
- Follow-up TODOs: none
-->

# Solid Tools Constitution
<!-- A lightweight collection of browser‑based utilities built with SolidStart and Lit -->

## Core Principles

### I. Client‑Heavy Privacy‑First
All user interfaces and computations run entirely in the browser; the server exists only to deliver static assets and perform SSR entry points. No user data is collected or persisted on a backend, and analytics or telemetry are prohibited. This principle keeps tools fast, private, and deployable to any static host.

### II. Small, Composable UI Primitives
Interfaces are composed from reusable Lit custom elements located under `src/components/ui`. New tools should reuse existing components whenever possible; when new elements are required they must be registered in `src/entry-client.tsx` and added to `src/types/lit-jsx.d.ts`. Components avoid Shadow DOM (`createRenderRoot() { return this; }`) and remain lightweight.

### III. Solid/Lit Interop Patterns
Code must follow established interop conventions: use `prop:` to pass objects/arrays to Lit elements, `on:` to listen for CustomEvents, and ensure events are `bubbles: true` and `composed: true`. Signals and stores should be chosen deliberately (`createSignal` for primitives, `createStore` for nested data) with updates performed via path setters to minimise re‑renders.

### IV. Simple Client‑Side Logic & Performance
Keep application logic straightforward and lean. Heavy computations must yield to the browser using `raf()` helpers or be offloaded to WebWorkers; algorithmic code belongs in `src/lib` and should be documented. Adhere to KISS and YAGNI—don't introduce complexity without a clear user need—and optimize for responsiveness.

### V. Development Practices & Persistence
Development uses pnpm with Node ≥ 22; formatting is enforced with `pnpm run format` (Prettier). State that should survive reloads must use `@solid-primitives/storage` via `makePersisted`. Documentation for new tools (including examples in README or route-level quickstarts) is mandatory. Tests are welcomed but optional; when added they should accompany the feature.

## Technical Constraints
- All logic executes client‑side; no server‑side persistence or computation beyond static asset delivery.
- Keep dependencies minimal and up‑to‑date; prefer direct browser APIs when practical.
- Tool routes reside under `src/routes/tools/*` and must register UI components appropriately.
- Node 22+ with pnpm is the supported development environment; builds must succeed with `pnpm run build`.

## Development Workflow & Review
- Follow the patterns documented in `copilot-instructions.md` when adding or modifying tools.
- Code reviews MUST verify adherence to the core principles above; deviations require explicit justification in the PR description.
- Commits should be scoped by feature (e.g. `tools: add gradientgenerator`) and run `pnpm run format` before pushing.
- The dev server is `pnpm run dev`; production build is `pnpm run build` then `pnpm run start`.
- New UI components must be imported in `src/entry-client.tsx` and typed in `lit-jsx.d.ts`.
- Although tests are not currently configured globally, if a change introduces any non‑trivial algorithm or state management it should include a corresponding test file and instructions for running it.

## Governance
The constitution is the authoritative source for architecture and workflow decisions. Any PR that adds architecture, pattern, or policy must either conform to these principles or include a proposed amendment to this document explaining the rationale and impact. Amendments require approval from at least one project maintainer and must update the version number according to semantic versioning rules:
- **MAJOR** bump for incompatible or removed principles.
- **MINOR** bump for added principles or new sections.
- **PATCH** bump for clarifications, typos, or non‑semantic wording changes.

All PRs and code reviews should reference this file; CI will flag obvious violations. Documentation updates accompanying amendments are strongly encouraged.

**Version**: 1.0.0 | **Ratified**: 2026-02-23 | **Last Amended**: 2026-02-23
