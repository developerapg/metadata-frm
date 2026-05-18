# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository status

The MVP is implemented (see `frontend/` and `backend/`). Post-MVP iteration in progress — see "Post-MVP changes" below for divergences from the original spec.

When in doubt, the running code is the source of truth; the docs lag behind specific UX changes documented here.

## The product: Metadata Framework Tool (MFT)

An internal web tool that runs a three-module pipeline over an existing PostgreSQL database:

1. **Schema Ingestion** — Introspect the target DB via `information_schema` / `pg_catalog`, map PG types to a logical `dataType`, detect PKs/FKs/constraints, and persist artifacts (`rootProject` → `Entity` → `Attribute`) into a `METADATA` table inside the same database.
2. **Form Designer** — Drag-and-drop editor that builds `FormDefinition` artifacts over discovered entities. Form definitions are persisted in `METADATA` (ObjectType code `10`). A single `FormDefinition` unifies listado + CRUD; the runtime decides per-action availability based on the fields (PK present ⇒ edit/delete enabled).
3. **Form Runtime** — Dynamically renders forms from their `FormDefinition` and executes CRUD **directly against the original business tables** — not against generic runtime tables. The metadata is a mapping layer; the business DB remains the single source of truth.

### Architectural invariants (do not break these)

- **No data duplication at runtime.** Runtime writes go to the physical tables discovered during ingestion. There are no generic "form_data" tables.
- **DB-engine agnosticism via `DatabaseAdapter`.** All SQL introspection and execution must go through a `DatabaseAdapter` interface. The MVP only ships the PostgreSQL adapter, but Designer and Runtime modules must contain **no PG-specific SQL** — that is a hard architectural rule (Risk §9 in the Vision doc). Adding MySQL/Oracle/SQL Server later must require zero changes outside the adapter layer.
- **One form = one base entity in the MVP.** Master-detail / multi-entity forms are explicitly out of scope.
- **Unified form model.** A `FormDefinition` is a single artifact with no `mode` discriminator. The legacy `mode: 'crud' | 'list'` field is preserved in the JSON schema as optional for backwards compatibility with v1 data but is not exposed in the UI and no longer branches behavior. Runtime always derives list columns from `form.fields` (falling back to PK + first 5 attributes only if the form has no fields).
- **Re-ingesta selectiva (FR-SI-14 v2).** La ingesta puede recibir un subconjunto de tablas. Solo las entidades cuyas tablas estén en ese subconjunto se borran y se recrean; las demás se preservan con sus atributos, relaciones y formularios. Las relaciones de entidades preservadas hacia entidades re-ingestadas se reparan automáticamente apuntando a los nuevos UUIDs (FR-SI-15 v2). El bloqueo por formularios pre-existentes opera **solo sobre las entidades a re-ingestar**, y el error 409 devuelve la lista de entidades afectadas para que la UI pueda guiarse al borrado.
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
- **The left Sidebar is fully collapsible** into a 26px vertical strip; module icons remain accessible as tooltips. The "Inicio" entry lives inside the Módulos list (no separate header button in module toolbars).
- **Form Designer side panels are fixed and collapsible** — both the attributes tree (left) and the Properties panel (right) collapse into 26px vertical strips with rotated labels. The Properties panel is **fixed, not floating**: 280px wide on the right side, always visible while expanded. When no field is selected it shows a placeholder; the X button deselects the current field without closing the panel.
- **Live edit:** changes in the Properties panel commit to the canvas immediately on `onChange` (no Enter/Save-per-field). Field cards in the canvas render the override `label`, `placeholder`, `helpText`, and `required` so the diseñador sees changes instantly.
- **Canvas width responsivo:** the canvas uses `max-w-2xl` cuando ambos side panels están abiertos y `max-w-3xl` cuando alguno (o ambos) están colapsados. Always centered with `mx-auto`.
- **Schema Ingestion log streams in real time** — use SSE or WebSocket, not a synchronous request/response (ingestion is a long-running op).
- **Drag-and-drop:** the canvas uses `@dnd-kit/core` for reordering. The attribute tree supports **click-to-add in addition to drag** — clicking an available attribute appends it to the canvas; attributes already on the canvas show at 0.55 opacity and are non-interactive in the tree.
- **Dirty guard.** Cualquier navegación que descarte cambios sin guardar del Designer (cambio de módulo, entidad, formulario o conexión activa) pasa por `useDirtyGuard` → `ConfirmModal` global. Never use native `confirm()`.
- **Loading states.** Cargas largas como `formDetailQuery` muestran `<Skeleton/>` placeholders en el canvas, no textos "Cargando…".
- **Gestión masiva de formularios.** El dropdown de selección de form incluye la opción `— Gestionar formularios… —` que abre `ManageFormsModal` (multi-select + eliminar en lote). Si el form actualmente abierto está entre los borrados, el Designer descarta el draft.

Full token tables, component variants (button sizes, badge variants, table row specs, modal chrome), and per-screen layouts are in `docs/design-guide/README.md` — consult it directly rather than guessing.

## Reference documents

- `docs/business-specification/Metadata_Framework_Tool_ProjectVision_v2.0.md` — **primary spec.** MVP scope, out-of-scope list, stack, 8-week plan, risks, success criteria.
- `docs/business-specification/SRS_Metadata_Framework_Tool_v1_1.docx` — detailed functional requirements (FR-* identifiers referenced elsewhere, e.g. FR-RT-10 for SQL error handling).
- `docs/business-specification/metadata_framework_v1_1.docx` — the underlying metadata framework concept (rootProject / Entity / Attribute artifact model, ObjectType catalog).
- `docs/design-guide/README.md` — design tokens, component system, screen-by-screen layout specs, interaction behavior, suggested `AppState` shape.
- `docs/design-guide/MFT App.html`, `Wireframes.html`, `mft-ui.jsx` — hi-fi mockup, wireframe explorations, and prototype component reference.

## Working language

Specs, UI copy, user-facing error messages, and commit/PR descriptions are in **Spanish**. Code identifiers and comments default to English unless they mirror a domain term already established in Spanish (e.g. `Conexiones`, `Entidad` in UI strings).

## Post-MVP changes (v2)

Divergencias respecto a las specs originales (`docs/business-specification/*`, `docs/design-guide/*`). Estas notas tienen precedencia sobre los .docx/HTML hasta que se reediten:

- **Re-ingesta selectiva (FR-SI-14/15 v2).** Antes wipe & reload total del rootProject; ahora solo se borran las entidades cuyas tablas estén en `selectedTables`. Las demás se preservan. El bloqueo por formularios pasa de "cualquier form en el proyecto" a "form en alguna de las entidades a re-ingestar". Las `Entity.Content.relations[]` de entidades preservadas se re-mapean automáticamente a los nuevos UUIDs tras la re-ingesta.
- **Fusión CRUD/List.** Eliminado el discriminador `mode` del UI. Un solo tipo de form. El campo persiste como opcional en el JSON schema por compatibilidad con datos v1 (los forms viejos siguen cargando sin error). Backend runtime: `resolveListColumns` usa siempre `form.fields`.
- **Panel de Propiedades fijo a la derecha** (antes: flotante absolute bottom-right según design-guide). Colapsable a strip 26px simétrico al de Atributos.
- **Sidebar izquierdo colapsable** completo a tira de 26px.
- **Botón "Inicio" movido al menú de Módulos.** Removido de los toolbars de cada módulo.
- **Live edit en el canvas** desde el panel de propiedades.
- **Dirty guard global** via `useDirtyGuard` + `ConfirmModal`; reemplaza los `confirm()` nativos.
- **Skeleton de carga** al cambiar de formulario en el Designer.
- **`ManageFormsModal`** para borrado masivo de forms por entidad.

Las referencias en `docs/design-guide/MFT App.html`, `Wireframes.html` y `mft-ui.jsx` son el prototipo original y **no** reflejan estos cambios — no las edites; trátalas como artefactos históricos.
