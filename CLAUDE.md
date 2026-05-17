# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository status

This repository currently contains **only specifications and design references** — no source code, build system, package manager, or tests exist yet. The MVP is planned as an 8-week build (see `docs/business-specification/Metadata_Framework_Tool_ProjectVision_v2.0.md` §8).

When asked to implement features, treat the docs as the source of truth and create the application scaffolding from scratch using the stack defined below. Do not invent build/test commands — there are none until the project is bootstrapped.

## The product: Metadata Framework Tool (MFT)

An internal web tool that runs a three-module pipeline over an existing PostgreSQL database:

1. **Schema Ingestion** — Introspect the target DB via `information_schema` / `pg_catalog`, map PG types to a logical `dataType`, detect PKs/FKs/constraints, and persist artifacts (`rootProject` → `Entity` → `Attribute`) into a `METADATA` table inside the same database.
2. **Form Designer** — Drag-and-drop editor that builds `FormDefinition` artifacts (CRUD or List/Search) over discovered entities. Form definitions are also persisted in `METADATA` (ObjectType code `10`).
3. **Form Runtime** — Dynamically renders forms from their `FormDefinition` and executes CRUD **directly against the original business tables** — not against generic runtime tables. The metadata is a mapping layer; the business DB remains the single source of truth.

### Architectural invariants (do not break these)

- **No data duplication at runtime.** Runtime writes go to the physical tables discovered during ingestion. There are no generic "form_data" tables.
- **DB-engine agnosticism via `DatabaseAdapter`.** All SQL introspection and execution must go through a `DatabaseAdapter` interface. The MVP only ships the PostgreSQL adapter, but Designer and Runtime modules must contain **no PG-specific SQL** — that is a hard architectural rule (Risk §9 in the Vision doc). Adding MySQL/Oracle/SQL Server later must require zero changes outside the adapter layer.
- **One form = one base entity in the MVP.** Master-detail / multi-entity forms are explicitly out of scope.
- **Tables without a PK are skipped during ingestion**, reported in the log, and never block the flow.
- **SQL error translation.** PostgreSQL `SQLSTATE` codes (e.g. `23505`, `23503`) must be translated to readable Spanish messages at the API boundary, not surfaced raw (FR-RT-10 in the SRS).

### Recommended stack (from Vision §7)

- **DB:** PostgreSQL 16+ (JSONB + GIN index on `Content`, B-tree on `parent`)
- **Backend:** Node.js + Fastify + TypeScript; `pg` (node-postgres) behind the `DatabaseAdapter` interface; AJV for JSON Schema validation of the three artifact types + `FormDefinition`
- **Frontend:** React 18 + TypeScript + Vite, Tailwind CSS + shadcn/ui, Zustand + React Query, **`@dnd-kit/core`** for the Designer canvas
- **Testing:** Vitest (unit), Supertest (API), Playwright (e2e)
- **Packaging:** Docker + Docker Compose

## UI implementation notes

The hi-fi design lives in `docs/design-guide/` (`MFT App.html` is the authoritative mockup; `Wireframes.html` shows explored variants; `mft-ui.jsx` is the prototype component reference). Key rules when building the UI:

- **Design tokens are CSS custom properties on `:root`.** Dark theme is default; light mode toggles via a `.theme-light` class or `data-theme` attribute on `<body>`. The four accent palettes (Blue/Purple/Green/Amber) are user-selectable and swap `--accent` / `--accent-hover` at runtime — do not hardcode accent colors in components.
- **Fonts:** `IBM Plex Sans` for UI, `IBM Plex Mono` for code, table/column names, IDs, and type tags.
- **Form Designer panels are collapsible** into a 26px vertical strip with rotated label — both the attributes tree (left) and connections panel (right).
- **The Properties panel in the Designer is floating** (`position: absolute`, bottom-right of canvas, 256px wide), not a fixed sidebar. It appears on field selection and closes via its X (without removing the field).
- **Schema Ingestion log streams in real time** — use SSE or WebSocket, not a synchronous request/response (ingestion is a long-running op).
- **Drag-and-drop:** the canvas uses `@dnd-kit/core` for reordering. The attribute tree supports **click-to-add in addition to drag** — clicking an available attribute appends it to the canvas; attributes already on the canvas show at 0.55 opacity and are non-interactive in the tree.

Full token tables, component variants (button sizes, badge variants, table row specs, modal chrome), and per-screen layouts are in `docs/design-guide/README.md` — consult it directly rather than guessing.

## Reference documents

- `docs/business-specification/Metadata_Framework_Tool_ProjectVision_v2.0.md` — **primary spec.** MVP scope, out-of-scope list, stack, 8-week plan, risks, success criteria.
- `docs/business-specification/SRS_Metadata_Framework_Tool_v1_1.docx` — detailed functional requirements (FR-* identifiers referenced elsewhere, e.g. FR-RT-10 for SQL error handling).
- `docs/business-specification/metadata_framework_v1_1.docx` — the underlying metadata framework concept (rootProject / Entity / Attribute artifact model, ObjectType catalog).
- `docs/design-guide/README.md` — design tokens, component system, screen-by-screen layout specs, interaction behavior, suggested `AppState` shape.
- `docs/design-guide/MFT App.html`, `Wireframes.html`, `mft-ui.jsx` — hi-fi mockup, wireframe explorations, and prototype component reference.

## Working language

Specs, UI copy, user-facing error messages, and commit/PR descriptions are in **Spanish**. Code identifiers and comments default to English unless they mirror a domain term already established in Spanish (e.g. `Conexiones`, `Entidad` in UI strings).
