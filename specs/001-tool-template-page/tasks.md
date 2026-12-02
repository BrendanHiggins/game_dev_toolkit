# Tasks: Tool Template Page

**Input**: Design documents from `/specs/001-tool-template-page/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

## Phase 1: Setup (Shared Infrastructure)

- [x] T001 Create `src/routes/tools/template.tsx` containing the base layout and comments
- [x] T002 Add instructions to README or quickstart.md for using the template

---

## Phase 2: Foundational (Blocking Prerequisites)

- [x] T003 [P] Ensure `entry-client.tsx` imports all UI components referenced by the template
- [x] T004 [P] Update `src/types/lit-jsx.d.ts` to include any new Lit elements introduced by the template

---

## Phase 3: User Story 1 - Developer starts new tool (Priority: P1) 🎯 MVP

**Goal**: Provide a ready-made file that can be copied and modified to build a new tool.

**Independent Test**: Copy `template.tsx` to `src/routes/tools/foo/index.tsx`, rename component to `Foo`, run dev server, and verify placeholder renders.

### Implementation for User Story 1

- [x] T005 [US1] Copy `template.tsx` and rename component; ensure it compiles
- [x] T006 [US1] Add example signal/effect comments to the template if missing

---

## Phase 4: User Story 2 - Maintain existing tool with template (Priority: P2)

**Goal**: Enable maintainers to migrate an existing tool page to the new structure.

**Independent Test**: Replace `pixelit/index.tsx` contents with template skeleton and merge custom logic; verify it still works and styling remains identical.

### Implementation for User Story 2

- [ ] T007 [US2] Migrate `pixelit` or another sample tool, using the template as base
- [ ] T008 [US2] Document migration steps in quickstart.md

---

## Phase 5: User Story 3 - End user sees consistent UI (Priority: P3)

**Goal**: Visual uniformity across tools ensures a cohesive experience.

**Independent Test**: Capture screenshots of at least two tools created using the template and compare layout/spacing.

### Implementation for User Story 3

- [ ] T009 [US3] Add automated visual snapshot test (optional; may be manual) showing uniform header/toolbar

---

## Phase N: Polish & Cross-Cutting Concerns

- [ ] T010 [P] Add comments to template for migrating raw JS and using `src/lib` helpers
- [ ] T011 [P] Update any existing tools or documentation referencing the ad-hoc boilerplate

---

## Dependencies & Execution Order

- **Setup tasks** can run immediately.
- **Foundational tasks** must complete before user story work begins.
- After foundational tasks, user stories may proceed in priority order or in parallel.
- **Polish tasks** may run concurrently with or after user stories.
