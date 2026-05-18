# Handoff: Metadata Framework Tool (MFT)

> **Aviso post-MVP (v2):** este documento describe el prototipo original. La implementación viva diverge en estos puntos — siempre prevalece el código y la sección "Post-MVP changes" de `CLAUDE.md`:
>
> - **CRUD y List/Search se fusionaron en un único tipo de form.** No hay toggle CRUD/List en el toolbar.
> - **El Properties panel es fijo a la derecha** (280px, colapsable a strip 26px), **no** flotante absolute-bottom-right.
> - **El sidebar izquierdo es totalmente colapsable** a strip 26px.
> - **El botón "Inicio" vive en el menú de Módulos**, no en cada toolbar.
> - Los cambios de propiedades se aplican en vivo al canvas; navegaciones con cambios sin guardar muestran un `ConfirmModal` global.

## Overview

La **Metadata Framework Tool** es una herramienta interna web que materializa un framework de metadata en tres módulos:

1. **Schema Ingestion** — Conecta a una BD PostgreSQL, descubre su esquema e ingesta los artefactos de metadata (rootProject → Entity → Attribute) en una tabla `METADATA`.
2. **Form Designer** — Editor drag & drop para construir formularios CRUD y List/Search sobre las entidades descubiertas.
3. **Form Runtime** — Renderizado dinámico de formularios y ejecución de operaciones CRUD contra la tabla física.

---

## Sobre los archivos de diseño

Los archivos HTML incluidos en este bundle son **referencias de diseño en alta fidelidad** creadas como prototipos — no son código de producción a copiar directamente. La tarea es **recrear estas pantallas en el entorno de la aplicación real** usando el framework y librerías que el equipo elija (React + Tailwind / shadcn/ui es la combinación recomendada por cercanía al diseño). Los archivos HTML sirven como especificación visual y de comportamiento.

## Fidelidad

**Alta fidelidad (hi-fi):** Las pantallas incluidas tienen colores exactos, tipografía, espaciados e interacciones finales. El desarrollador debe recrear la UI pixel a pixel usando las librerías del codebase. Los wireframes (`Wireframes.html`) muestran variaciones exploradas — la versión final a implementar es `MFT App.html`.

---

## Design Tokens

### Tipografía
| Uso | Familia | Pesos |
|-----|---------|-------|
| UI general | `IBM Plex Sans` | 400, 500, 600 |
| Código / nombres de tabla / tipos | `IBM Plex Mono` | 400, 500 |

**Escala de fuentes:**
- `10px` — labels de sección (uppercase, letter-spacing: 0.08–0.1em)
- `11px` — headers de tabla (uppercase), badges, tags, metadata
- `12px` — texto secundario, breadcrumbs, hints
- `13px` — cuerpo de tabla, inputs, nav sidebar
- `14px` — sidebar logo, botones grandes
- `16px` — títulos de página
- `15px` — títulos de modal

### Colores — Tema Dark (default)

| Token | Valor | Uso |
|-------|-------|-----|
| `--bg-1` | `#0b0b0d` | Fondo base (canvas, área principal) |
| `--bg-2` | `#131316` | Sidebar, paneles, modales |
| `--bg-3` | `#1a1a1f` | Headers de panel, inputs, tabla alt |
| `--bg-4` | `#22222a` | Hover, estados seleccionados, badges neutros |
| `--border` | `#2a2a35` | Bordes generales |
| `--border-strong` | `#3c3c4a` | Bordes de énfasis, tree connector |
| `--t1` | `#e0e0ec` | Texto primario |
| `--t2` | `#8a8a9e` | Texto secundario, nav items inactivos |
| `--t3` | `#50505e` | Texto muted, placeholders, labels |
| `--accent` | `#4f8ef7` | Azul (intercambiable, ver Accents) |
| `--accent-hover` | `#6aa0ff` | Hover del accent |
| `--accent-dim` | `rgba(79,142,247,0.13)` | Fondos con accent (selected, tree checked) |
| `--success` | `#3dd68c` | Verde éxito |
| `--success-dim` | `rgba(61,214,140,0.13)` | Fondo badge success |
| `--warn` | `#f5a623` | Naranja advertencia |
| `--warn-dim` | `rgba(245,166,35,0.13)` | Fondo badge warn |
| `--err` | `#f06969` | Rojo error / danger |
| `--err-dim` | `rgba(240,105,105,0.13)` | Fondo badge error / botón danger |

### Colores — Tema Light

| Token | Valor |
|-------|-------|
| `--bg-1` | `#f0f0f3` |
| `--bg-2` | `#fafafa` |
| `--bg-3` | `#f5f5f8` |
| `--bg-4` | `#ebebf0` |
| `--border` | `#e0e0e8` |
| `--border-strong` | `#c8c8d8` |
| `--t1` | `#18181e` |
| `--t2` | `#5a5a70` |
| `--t3` | `#9898a8` |
| `--accent` (light) | `#2563eb` |

### Paletas de acento (user-selectable)

| Nombre | `--accent` | `--accent-hover` |
|--------|-----------|-----------------|
| Blue (default) | `#4f8ef7` | `#6aa0ff` |
| Purple | `#a78bfa` | `#c0a8ff` |
| Green | `#34d399` | `#5de8b0` |
| Amber | `#f59e0b` | `#fbbf24` |

### Espaciado y radios
| Elemento | Valor |
|----------|-------|
| Border radius general (inputs, botones, badges) | `4px` |
| Border radius cards / panels flotantes | `6–8px` |
| Padding tabla rows | `8px 20px` |
| Altura mínima tabla row | `38px` |
| Padding sidebar items | `7px 16px` |
| Ancho sidebar | `230px` |
| Ancho panel atributos (Form Designer) | `240px` |
| Ancho panel metadata (Runtime) | `230px` |
| Ancho panel log de ingesta | `295px` |

---

## Componentes del sistema

### Sidebar (permanente)
- Ancho fijo: `230px`
- Background: `--bg-2`
- Border right: `1px solid --border`
- **Logo row**: icono 26×26px border-radius 6px con color accent, texto "MFT" + badge "Beta"
- **Sección Conexiones (cards, colapsable)**:
  - Header con label "CONEXIONES" + botón chevron (▾ / ▸) para colapsar/expandir la sección. Estado persistido en el store `useUI.sidebarConnectionsOpen`.
  - Lista de cards (una por conexión): border (accent si activa) sobre `--bg-3` (o `--accent-dim` si activa), dot indicator verde/gris + nombre (13px w500) + host:port/database mono 11px `--t3`.
  - Fila inferior de la card (acciones): badge `Activa` (si lo está) **o** botón link "Activar" (accent) + separador `·` + botón link "Eliminar" (danger). Eliminar siempre visible para acceso de un click; se confirma con un `confirm()` nativo antes de borrar.
  - Click en el nombre de la card abre el modal de edición (también ofrece eliminar desde su footer, para conservar consistencia).
  - Botón "+ Nueva conexión" al final: borde dashed, full-width.
  - Cuando la sección está colapsada solo se muestran el header + chevron; el resto del sidebar (Módulos, Configuración) sigue visible.
- **Sección Módulos**: 3 items (Schema Ingestion, Form Designer, Runtime). Item activo: `border-left: 2px solid --accent` + `background: --accent-dim` + color accent en texto e icono.
- **Footer**: Configuración (icono settings + texto), separado por `border-top`.

> **Nota arquitectónica:** las conexiones viven **solo** en el sidebar izquierdo. No existe un panel de conexiones a la derecha (eliminado el 2026-05-17 para evitar redundancia visual — dos paneles haciendo lo mismo confunden al usuario).

### Botones
| Variante | Background | Color | Border |
|----------|-----------|-------|--------|
| `primary` | `--accent` | `#fff` | none |
| `ghost` | `transparent` | `--t2` | `1px solid --border` |
| `subtle` | `--bg-4` | `--t1` | `1px solid --border` |
| `danger` | `--err-dim` | `--err` | `1px solid --err` (30% opacity) |

**Tamaños:** sm (11px, py 3px px 8px) · md (13px, py 5px px 12px) · lg (14px, py 8px px 16px)
**Border radius:** 4px · Font-weight: 500

### Inputs / Selects
- Border: `1px solid --border`, border-radius: 4px
- Background: `--bg-3`
- Padding: `6px 10px`
- Label: 11px uppercase, color `--t3`, letter-spacing 0.07em
- Text value: 13px `--t1` · Placeholder: `--t3` opacity 50%
- Select: icono chevron derecho, color `--t3`

### Tabla
- Header row: background `--bg-3`, texto 11px uppercase `--t3`, letter-spacing 0.07em, font-weight 600
- Data rows: alternating bg (odd: transparent, even: `rgba(255,255,255,0.015)`)
- Border-bottom: `1px solid --border`
- Padding por row: `8px 20px`, min-height `38px`
- Acciones: aparecen en la celda derecha, alineadas a la derecha

### Badges
| Variante | Background | Color |
|----------|-----------|-------|
| `success` | `--success-dim` | `--success` |
| `warn` | `--warn-dim` | `--warn` |
| `error` | `--err-dim` | `--err` |
| `neutral` | `--bg-4` | `--t2` |
| `accent` | `--accent-dim` | `--accent` |

Font: 11px, font-weight 500, border-radius 3px, padding `2px 8px`

### Tags (monospace labels)
- Font: IBM Plex Mono 11px
- Background: `--bg-4` (neutral) o `--accent-dim` (accent=true)
- Border: `1px solid --border` / accent version con `--accent` 30% opacity
- Border-radius: 3px, padding `1px 6px`

### Modal / Overlay
- Backdrop: `rgba(0,0,0,0.65)` + `backdrop-filter: blur(3px)`
- Container: border-radius 8px, `border: 1px solid --border-strong`, background `--bg-2`
- Shadow: `0 32px 80px rgba(0,0,0,0.5)`
- Header: 14px 18px padding, background `--bg-3`, border-bottom, título 15px font-weight 600
- Body: padding 22px
- Botón X cierre: top-right del header

---

## Pantallas / Vistas

### 1. Home — Conexiones & Entidades

**Layout:** `Sidebar (230px, contiene la sección Conexiones) | Contenido principal`

**Barra superior (top bar):**
- Izquierda: dot verde (8px) + nombre de proyecto (16px w600) + tag schema + host mono 12px --t3
- Derecha: search bar (border, bg-3, icono search + placeholder) + btn "Re-ingestar" (ghost) + btn "+ Nueva conexión" (subtle)

**Tabla de entidades:**
Columnas: `Entidad (flex 2) | Tabla física (flex 2.5, mono) | Attrs (flex 0.6) | Forms (flex 0.6) | Acciones (flex 1.8)`
- Nombre entidad: 13px w500
- Tabla física: 12px mono --t2
- Forms: badge neutral con número, o "—" si 0
- Acciones: btn "Diseñar" (ghost sm, icono edit) + btn "Ejecutar" (primary sm, icono play). En el MVP, "Ejecutar" se renderiza siempre pero queda **deshabilitado** mientras `formCount === 0` (con tooltip "Crea un form primero"). Pasa a activo en Fase 6+ cuando existan FormDefinitions.

**Conexiones:** ya no hay panel derecho — las conexiones viven exclusivamente en la sección Conexiones del Sidebar (ver arriba).

**Status bar:**
- Border-top, bg `--bg-2`, padding `4px 20px`
- Izquierda: texto 11px --t3 con resumen (N entidades · M attrs · ...)
- Derecha: badge success "✓ Sincronizado"

**Modal conexión** (al click en conexión o "+ Nueva conexión"):
- Campos: Nombre proyecto, Host, Puerto, Base de datos, Schema, Usuario, Contraseña
- Btn "Probar conexión" + badge "✓ Conectado" (si editando)
- Footer: btn "Eliminar" (danger, izquierda) + "Cancelar" + "Guardar" (primary)
- En modo "Nueva": no aparece btn Eliminar, btn principal dice "Crear conexión"

---

### 2. Form Designer

**Layout:** `Sidebar | Panel atributos (240px, izq) | Canvas (flex 1) | Propiedades flotante (256px, absoluta)`

**Toolbar (sub-header):**
- Btn "← Inicio" (ghost sm)
- Divider vertical
- Select de entidad (170px)
- Toggle CRUD Form / List Search (botones adyacentes, activo con bg accent)
- Derecha: btn "Vista Previa" (ghost sm) + btn "Guardar" (primary sm)

**Panel izquierdo — Atributos:**
- Header: "ATRIBUTOS" uppercase + icono chevron para colapsar. Al colapsar: tira 26px con texto vertical
- Nodo raíz entity: chevron-down + nombre en negrita + tag "entity", bg `--bg-3`
- Items del tree:
  - Conector `├─` / `└─` en IBM Plex Mono, color `--border-strong`
  - Checkbox 13×13px: borde `--border-strong`, relleno `--accent` si inCanvas
  - Nombre atributo: 12px w500 (disponible) / w400 (en canvas)
  - Tipo: 11px mono `--t3`
  - Flag PK/FK: tag mono (FK con accent=true)
  - Si inCanvas: opacity 0.55, bg `--accent-dim`, cursor default
  - Si disponible: hover pointer, cursor pointer

**Canvas central:**
- Background: `--bg-1`
- Sub-header: texto muted + badge con nº de campos
- Campos: `FieldCard` con handle de arrastre (grip icon), nombre campo + tag de tipo, input preview
  - Campo activo (seleccionado): border `--accent` + box-shadow `0 0 0 3px --accent-dim`
- DragZone: borde dashed `--border-strong`, border-radius 6px, texto italic --t3

**Panel flotante — Propiedades:** (Fase 7)
- Posición: `absolute bottom: 16px right: 16px` dentro del canvas, width 256px, z-index 10
- Border: `1px solid --border-strong`, border-radius 8px, shadow `0 16px 48px rgba(0,0,0,0.4)`
- Header: título "Propiedades" + icono X (cierra el panel sin remover el campo)
- Contenido (en orden):
  1. Tags del campo activo (nombre + dataType + PK/FK si aplica)
  2. **Etiqueta** (override de label, defaultea a `attribute.name`)
  3. **Placeholder**
  4. **Texto de ayuda** (textarea 2 líneas)
  5. **Obligatorio** (checkbox; muestra "hereda: sí/no" cuando el override está vacío)
  6. **Validaciones** (solo si `dataType === 'string'`): Min longitud + Max longitud
  7. **xPath** (input mono, libre — reservado para navegación futura, sin efecto en MVP)
  8. Botón "Quitar del lienzo" (danger)
- Editar cualquier campo marca el store como `dirty`. Persistencia al click "Guardar".

**Toolbar Fase 7 (forms múltiples nombrados por entidad):**
- `← Inicio | divider | Select entidad | divider | Select form (+ Nuevo) | Input nombre form | Toggle CRUD/List | … | badge "Cambios sin guardar" si dirty | Eliminar (solo si formId existe) | Vista Previa | Guardar`
- Cambiar de form con el selector pide confirmación si hay `dirty`.
- "Guardar" deshabilitado mientras: nombre vacío, canvas vacío, no hay cambios, o la mutación está en flight.

**Vista Previa (modal, Fase 6):**
- Se abre desde el botón "Vista Previa" del toolbar (deshabilitado si el canvas está vacío).
- Renderiza los campos del canvas en grid de 2 columnas con sus inputs deshabilitados.
- Asociación `dataType → componente` (Vision §5.2): `string→input text`, `integer/decimal→input number`, `boolean→checkbox`, `date→date picker`, `datetime→datetime-local`, `uuid→input mono`, `json→textarea mono`. Esta misma asociación se reutiliza en el `FieldCard` del canvas.

---

### 3. Runtime — List / Search

**Layout:** `Sidebar | Contenido principal`

**Topbar:**
- Izquierda: btn "← Inicio" (ghost sm) + divider + select Entidad (170px) + select Form (180px) + (cuando hay datos) tag tabla física + contador "N registros"
- El select de Form auto-selecciona el primer form de tipo `list` si existe; si la entidad solo tiene CRUD, se toma cualquiera y se aplica el fallback de columnas (PK + primeros 5 atributos).

**Barra de filtros (sub-header):**
- Select "Campo" (poblado con las columnas del form) (150px)
- Select "Condición" (operadores compatibles con el dataType: `=`, `<>`, `<`, `<=`, `>`, `>=`, `LIKE`, `ILIKE`, `IS NULL`, `IS NOT NULL`. IN aparece en API pero la UI usa filtro único en MVP) (120px)
- Input "Valor" (200px) — solo cuando el operador lo requiere; `IS NULL`/`IS NOT NULL` lo ocultan. Enter dispara la búsqueda.
- btn "Buscar" (primary, icono search) + btn "Limpiar" (ghost). Error SQL legible inline (rojo) al lado.
- En Fase 8 no hay botón "+ Nuevo Registro" — llega en Fase 9 (CRUD Create/Edit/Delete).

**Tabla:**
- Las columnas vienen del `FormDefinition` activo (`fields[]` en orden, con `label` override si lo hay). Si la entity solo tiene un form CRUD, se aplica fallback: PK + primeros 5 atributos.
- Header de columna incluye badge `PK`/`FK` cuando aplica.
- Render por dataType:
  - `boolean` → badge `Sí` (success) / `No` (neutral)
  - `json` → mono truncado a 200px
  - `uuid` / PK / FK → mono truncado a 260px
  - `datetime` → mono 11px
  - resto → texto truncado a 300px
  - `null` → "—" italic muted
- Acciones por fila: llegan en Fase 9 (edit / trash).

**Paginación (footer):**
- Izquierda: "Mostrando A–B de N registros" 12px --t3
- Derecha: btn "← Anterior" + indicador `N / Total` + btn "Siguiente →". Page size fijo en 25 (rango 10–200 en backend).

**Errores SQL:** todos los códigos `SQLSTATE` se traducen a mensajes legibles en español en `backend/src/errors/sql-translator.ts` (FR-RT-10) y llegan al cliente como `400` con el mensaje listo para mostrar. Designer y Runtime nunca ven códigos crudos — invariante arquitectónica.

---

### 4. Runtime — CRUD Edit (Fase 9)

**Acceso desde el listado:**
- Columna "Acciones" por fila con `Editar` (ghost sm, icono edit) y `Eliminar` (danger sm, icono trash). En Fase 9 ambos abren la misma sub-vista de edición (Eliminar usa el modal de confirmación dentro del edit).
- Botón `+ Nuevo Registro` (primary sm) en la topbar del List/Search cuando hay un form activo.

**Layout:** `Sidebar | Formulario (flex 1) | Panel metadata (260px)`

**Header:**
- `← Volver al listado` (ghost sm) + divider 1px + Título ("Editar registro" / "Nuevo registro") + tag entidad + badge accent mono con la PK (solo en edit) + `Eliminar` (danger sm, abre modal de confirmación) en la derecha.

**Formulario:**
- Grid de 2 columnas, gap 16px. JSON y strings con `maxLength > 200` ocupan ancho completo.
- Cada campo:
  - Label uppercase 11px + asterisco rojo si `required` + badges PK/FK + tag mono con dataType.
  - Input según dataType: text, number (integer/decimal), date picker, datetime-local, checkbox (boolean), select para FK, textarea para json o strings largos.
  - Help text 11px `--t3` debajo (si el FormDefinition lo definió).
- FK: `<select>` poblado vía `GET /api/runtime/{formId}/fk-options/{attributeId}` con convención automática de label (`name | title | label | display_name | email | code | username`). Si el valor actual no está entre las primeras 50 opciones, se preserva con etiqueta "(actual)".
- PK en modo edit: read-only (input deshabilitado).
- Errores SQL llegan en español inline al pie del formulario.

**Panel metadata derecho (260px, `--bg-2`, border-left):**
- Form (nombre + badge mode), Tabla física (mono), PK (JSON pretty-printed cuando edit), N campos.

**Footer:**
- `Cancelar` (ghost) + `✓ Guardar cambios` o `✓ Crear` (primary). Disabled mientras la mutación está en flight.

**Modal Eliminar:**
- Título "Eliminar registro". Body con nombre de tabla y PK monospace. Botones `Cancelar` (ghost) + `Eliminar definitivamente` (danger). No-undo.

**Audit log (Fase 9):** cada operación `insert`/`update`/`delete` (éxito o error) se persiste en `operation_log` en SQLite local del MFT con `{ts, connection_id, form_id, entity_id, physical_table, operation, pk_json, success, error_message}`. El audit nunca rompe la operación del negocio: errores de escritura se silencian. La UI del visor no está en MVP — consultar vía `sqlite3` directo o esperar una fase posterior.

---

### 5. Schema Ingestion

**Layout:** `Sidebar | Tablas (flex 1) | Log (295px, colapsable)`

**Topbar:**
- Izquierda: botón "← Inicio" (ghost sm) + separador vertical de 1px + dot verde + nombre conexión + tag schema + host mono.
- Derecha: btn "Probar" (ghost sm) + btn "Descubrir tablas" (subtle sm). Cuando hay test ejecutado se muestra un badge `✓ OK` / `✗ Error`.

> El botón "← Inicio" es el camino canónico de regreso al dashboard del proyecto (Home). La sección Conexiones del Sidebar permite cambiar de conexión sin pasar por Inicio, pero no es un breadcrumb explícito — por eso el botón vive en la topbar de cada módulo del flujo (Ingestion en Fase 4-5, y se replicará en Form Designer Fase 6 y Runtime Fase 8-9).

**Panel conexión (izquierdo):**
- Campos: Host, Puerto + BD, Schema, Usuario, Contraseña
- Btn "Probar" + badge "✓ OK"
- Footer fijo: btn "▶ Ejecutar Ingesta" (primary, ancho 100%)

**Panel tablas (centro):**
- Header: "TABLAS DESCUBIERTAS (N)" + checkbox "Todas"
- Tabla: checkbox | nombre tabla (mono) | nº columnas | badge PK | badge estado
  - PK presente: badge success "✓ PK"
  - Sin PK: badge error "—"
  - Estado OK: badge neutral · Sin PK: badge warn

**Panel log (derecho, colapsable):**
- Ancho expandido: 295px. Estado persistido en `useUI.ingestionLogOpen`.
- Header: chevron de colapso (►) + label "LOG DE INGESTA" uppercase + (a la derecha) badge estado ("En progreso…" / "✓ Completado") + botón "Limpiar" (ghost sm, icono trash) visible cuando hay logs y el job no está corriendo.
- Líneas de log en IBM Plex Mono 11px:
  - `✓` verde: operaciones exitosas
  - `⚠` amber: advertencias (tabla omitida, columna omitida)
- Footer: resumen ("✓ N entidades" / "⚠ N omitidas") + btn "Ir a Form Designer →" (primary)
- **Colapsado:** se reduce a una tira vertical de 26px con texto rotado "LOG DE INGESTA" + chevron ◄ para expandir. Mientras el job está corriendo se muestra un dot warn al pie de la tira para que el usuario sepa que hay actividad sin tener que expandirla.

---

## Interacciones & Comportamiento

| Interacción | Comportamiento |
|-------------|----------------|
| Click en nombre de conexión (card del Sidebar) | Abre modal de edición con datos pre-cargados |
| Click en "Activar" / "Eliminar" (card del Sidebar) | Activa la conexión / elimina con confirm previo |
| Click en "Nueva conexión" | Abre modal vacío. Sin btn Eliminar. |
| Click en "← Inicio" (topbar de módulo) | Vuelve a Home (dashboard del proyecto activo) |
| Click "Diseñar" en Home | Navega al Form Designer con la entidad pre-seleccionada |
| Click "Ejecutar" en Home | Navega a Runtime List de esa entidad |
| Click en atributo (tree) | Agrega al canvas si no está ya. Sin efecto si inCanvas |
| Drag & drop en canvas | Reordena campos. Librería sugerida: `@dnd-kit/core` |
| Click campo en canvas | Activa propiedades flotantes (borde accent + shadow) |
| Click X en props flotante | Cierra el panel (no quita el campo) |
| Click "Quitar del lienzo" | Elimina campo del canvas, lo marca como disponible en tree |
| Click "← Colapsar" en panel | Panel se reduce a tira 26px con texto vertical. Click en tira lo expande |
| Toggle CRUD / List Search | Cambia tipo de formulario activo |
| Delete en Runtime | Modal de confirmación antes de ejecutar |
| Probar conexión | Validación async, muestra badge success/error |

### Animaciones sugeridas
- Modal open/close: `opacity` + `scale` (0.95→1), duración 150ms, easing `ease-out`
- Panel collapse: transición de `width` 200ms ease-in-out
- Hover en rows/items: transición background 80ms
- Badge/toast de error SQL: fade-in desde abajo, auto-dismiss 4s

---

## Estado global

```typescript
interface AppState {
  // Conexiones
  connections: Connection[];
  activeConnection: string | null;   // nombre de la conexión activa

  // Proyecto activo
  activeProject: RootProject | null; // entidades e ingesta
  entities: Entity[];

  // Form Designer
  selectedEntity: string | null;
  formType: 'crud' | 'list';
  canvasFields: FormField[];         // campos en el canvas (ordenados)
  selectedField: string | null;      // field activo (muestra propiedades)

  // Runtime
  runtimeEntity: string | null;
  runtimeForm: FormDefinition | null;
  runtimeFilters: Filter[];
  runtimePage: number;

  // UI
  modals: { conn: boolean; delete: boolean; };
  panels: { attrTree: boolean; sidebarConnections: boolean; ingestionLog: boolean; };
}
```

---

## Archivos de referencia

| Archivo | Descripción |
|---------|-------------|
| `MFT App.html` | **Mockup hi-fi principal** — 6 pantallas en canvas interactivo. Dark/Light + 4 acentos intercambiables. |
| `Wireframes.html` | Wireframes exploratorios — 11 pantallas en boceto. Muestra las variaciones de layout exploradas. |
| `mft-ui.jsx` | Sistema de componentes del prototipo — útil como referencia de props y estructura de cada componente. |

---

## Notas para el desarrollador

1. **Stack recomendado:** React + Tailwind CSS + shadcn/ui. Los tokens de color están pensados como CSS custom properties — migrar directo a variables CSS o un tema de Tailwind.
2. **Drag & drop:** Usar `@dnd-kit/core` para el canvas del Form Designer. El tree de atributos usa click-to-add además de drag.
3. **El panel de propiedades es flotante** (position absolute), no un panel fijo. Aparece al seleccionar un campo y se cierra con X.
4. **Todos los paneles son colapsables** — el tree de atributos del Designer, la sección Conexiones del Sidebar (chevron horizontal, no se reduce a tira porque la propia sidebar la contiene) y el panel de log en Schema Ingestion (sí se reduce a tira vertical 26px). Al colapsar muestran un label rotado y un icono para expandir.
5. **Los colores de acento son intercambiables por el usuario** — implementar como CSS custom properties en `:root` que se actualizan en tiempo real.
6. **Modo dark/light** — implementar con clase `.theme-light` en `<body>` o con `data-theme` attribute.
7. **Validaciones CRUD** — client-side antes de POST/PUT (required, maxLength, pattern) + re-validación server-side, respuesta 422 con mensaje legible.
8. **Errores SQL** — interceptar SQLSTATE de PostgreSQL y mostrar mensajes en español (ver FR-RT-10 en el SRS original).
9. **Ingesta es una operación larga** — mostrar log en tiempo real via SSE o WebSocket, no esperar respuesta síncrona.
10. **Tablas sin PK se omiten** — reportar en el log, no bloquear el flujo.
