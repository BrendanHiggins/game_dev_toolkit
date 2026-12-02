# Feature Specification: Tool Template Page

**Feature Branch**: `001-tool-template-page`  
**Created**: 2026-02-23  
**Status**: Draft  
**Input**: User description: "A template page for all tools to use. This should match the entire aesthetic that the rest of the tools provide. This should be a re-usable template to rebuild tools with or migrate code bases to as a base for new tools / existing tools."

## User Scenarios & Testing *(mandatory)*

<!--
  IMPORTANT: User stories should be PRIORITIZED as user journeys ordered by importance.
  Each user story/journey must be INDEPENDENTLY TESTABLE - meaning if you implement just ONE of them,
  you should still have a viable MVP (Minimum Viable Product) that delivers value.
  
  Assign priorities (P1, P2, P3, etc.) to each story, where P1 is the most critical.
  Think of each story as a standalone slice of functionality that can be:
  - Developed independently
  - Tested independently
  - Deployed independently
  - Demonstrated to users independently
-->

### User Story 1 - Developer starts new tool (Priority: P1)

A developer wants to add a new tool to the project. They begin by copying a standard page template that includes the correct imports, layout, and UI component hooks so the new tool immediately aligns with existing aesthetics and behaviour.

**Why this priority**: This is the core use case; providing a template significantly reduces onboarding friction and prevents inconsistent pages from being added.

**Independent Test**: A reviewer can create a dummy tool using only the template and verify that it renders correctly and follows the aesthetic of other tools.

**Acceptance Scenarios**:

1. **Given** an empty `src/routes/tools/` folder, **When** the developer creates a new folder and pastes the template into `index.tsx`, **Then** the page builds and shows the standard header, layout and any placeholder content without manual adjustments.
2. **Given** the template file exists, **When** the developer modifies component placeholders for a specific tool, **Then** the resulting page still compiles and retains the common UI structure.

---

### User Story 2 - Maintain existing tool with template (Priority: P2)

A maintainer is migrating an existing tool page to follow the new template. They replace the current page contents with the template structure, adapt specific code, and ensure visual consistency across the site.

**Why this priority**: Ensures that legacy tools can be brought into compliance, maintaining uniform look and making future updates easier.

**Independent Test**: Using any existing tool folder, apply the template and confirm that the page continues to work and visually matches other pages.

**Acceptance Scenarios**:

1. **Given** an existing tool folder (e.g. `pixelit`), **When** the maintainer swaps its `index.tsx` with the template and re‑adds custom logic, **Then** the page builds and visually aligns with other tools.

---

### User Story 3 - End user sees consistent UI (Priority: P3)

A person browsing the collection of tools expects a cohesive design language. Even though this story is indirectly satisfied (no additional code is required), the template must produce consistent visuals so that users perceive a unified brand.

**Why this priority**: User satisfaction depends on consistency; having a template makes this achievable across all tools.

**Independent Test**: Compare screenshots of multiple tools generated from the template to confirm uniform layout and styling.

**Acceptance Scenarios**:

1. **Given** two or more tools created from the template, **When** a user navigates between them, **Then** the header, sidebar, and overall spacing appear the same.

---

[Add more user stories as needed, each with an assigned priority]

### Edge Cases

- What happens when a tool requires a radically different layout (e.g. fullscreen canvas)?  The template should be easy to override or extend without forcing the developer to copy unrelated boilerplate.
- How does system handle imports of new UI components?  The template must include guidance comments rather than hard coding every possible element.
- When migrating an existing tool with raw JavaScript, the developer will likely need to rewrite logic for SolidJS; the template should explicitly note where to integrate such code and encourage checking `src/lib` for reusable utilities. New libraries should only be added if the migrated codebase is substantial and the logic will be reused.

## Requirements *(mandatory)*

<!--
  ACTION REQUIRED: The content in this section represents placeholders.
  Fill them out with the right functional requirements.
-->

### Functional Requirements

- **FR-001**: Repository MUST include a reusable page template file (`src/routes/tools/template.tsx`) that developers copy into a new folder when adding tools. The guideline should explicitly state that developers duplicate the file rather than import it, ensuring each tool is self‑contained.
- **FR-002**: The template MUST import and render the common layout components used by existing tools (e.g. `ToolBlock`, `UiToolHeader`).
- **FR-003**: The template MUST include comments or placeholders indicating where to register new Lit UI components if needed.
- **FR-004**: Using the template SHOULD require only structural edits: UI layout is already provided, so developers primarily plug in their own signals, stores, canvas code, and replace placeholder components. Full migrations may still involve major UI overhaul, but boilerplate should not need rewriting.
- **FR-005**: The template MUST compile successfully as-is and render a harmless placeholder if no additional code is added.
- **FR-006**: Documentation/comments in the template SHOULD remind developers to port any raw JavaScript logic to Solid (e.g. using signals/effects) and to consult `src/lib` for reusable utilities; new libraries should only be created when logic is large and likely reusable across tools.
- **FR-007**: The template SHOULD demonstrate use of existing reusable UI components (`ui-slider`, `ui-checkbox`, `ui-select`, `ui-button`, `ui-upload-image`, etc.) and encourage developers to prefer them over native inputs to maintain visual consistency.
- **FR-008**: When migrating an existing tool, the template or associated documentation SHOULD reference a worked example (such as the TileTexture migration) showcasing how old DOM-manipulating scripts and standalone HTML are transformed into a component using signals and `<ui-*>` elements.

### Key Entities *(include if feature involves data)*

- **Template Page**: A TypeScript/JSX file under `src/routes/tools/` that defines the structure, imports, and placeholders for new tools.  It has no runtime data of its own.
- **Library Helpers**: Optional shared functions under `src/lib/` (e.g. color.ts, noise.ts) that tools can import; the template should reference these and encourage reuse when migrating existing JavaScript logic.



### Key Entities *(include if feature involves data)*

- **[Entity 1]**: [What it represents, key attributes without implementation]
- **[Entity 2]**: [What it represents, relationships to other entities]

## Success Criteria *(mandatory)*

<!--
  ACTION REQUIRED: Define measurable success criteria.
  These must be technology-agnostic and measurable.
-->

### Measurable Outcomes

- **SC-001**: A developer can scaffold a new tool page by copying the template and see a working placeholder page within 1 minute.
- **SC-002**: At least 90 % of newly added tools in the next quarter use the template as evidenced by repository history (file contents match or derive from template).
- **SC-003**: Review feedback indicates no visual inconsistencies between at least 5 different tools created after the template was introduced.
- **SC-004**: The time required to create or migrate a tool page drops by 50 % compared to manual setup without a template, measured via developer self‑reports or time tracking.
