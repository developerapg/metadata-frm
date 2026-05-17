# Metadata Framework Tool (MFT)

Herramienta interna que ingesta el esquema de una base PostgreSQL existente, permite diseñar formularios sobre la metadata descubierta y ejecuta CRUD directamente contra las tablas físicas originales — sin duplicación de datos.

## Requisitos

- **Node.js 20+**
- **npm 10+**
- **PostgreSQL 14+** accesible para:
  - Almacenar la tabla `METADATA` (en el schema que indiques al ingestar).
  - Servir como BD de negocio sobre la que se diseñan formularios.

No se usa Docker. SQLite (vía `better-sqlite3`) almacena el estado interno de la app (conexiones cifradas, audit log).

## Estructura del repo

```
metadata-frm/
├── backend/      # Fastify + TypeScript (puerto 3000)
├── frontend/     # Vite + React 18 + Tailwind (puerto 5173)
└── docs/         # Vision, SRS, design guide
```

## Setup

```bash
# Backend
cd backend
cp .env.example .env
npm install
npm run dev

# Frontend (otra terminal)
cd frontend
npm install
npm run dev
```

- Backend: http://localhost:3000 (`GET /health` → `{ok:true}`).
- Frontend: http://localhost:5173.

### Variables de entorno

**Backend** (`backend/.env`):

| Variable | Default | Descripción |
| --- | --- | --- |
| `PORT` | `3000` | Puerto Fastify. |
| `SQLITE_PATH` | `./data/mft.sqlite` | Ruta del SQLite local. |
| `CONNECTION_SECRET_KEY` | _auto-generada_ | Clave hex de 32 bytes para cifrar contraseñas. Si no existe se crea y persiste en `.env`. En producción defínela explícitamente. |

**Frontend** (`frontend/.env`):

| Variable | Default | Descripción |
| --- | --- | --- |
| `VITE_API_BASE_URL` | _vacío (proxy en dev)_ | URL base del backend si no es `localhost:3000`. |

## Comandos por proyecto

```bash
# backend/
npm run dev       # tsx watch
npm run build     # tsc → dist/
npm run start     # node dist/server.js
npm test          # vitest run
npm run lint      # eslint

# frontend/
npm run dev       # vite
npm run build     # tsc -b && vite build
npm run preview   # vista del bundle
npm run lint      # eslint
```

## Flujo end-to-end

1. **Conectar** una BD Postgres desde el sidebar (Home → + Nueva conexión).
2. **Ingestar** el schema: descubre tablas, columnas, PKs y FKs; persiste `rootProject`/`Entity`/`Attribute` en la tabla `METADATA` de tu BD. Tablas sin PK se reportan en el log pero no bloquean.
3. **Diseñar** un formulario (CRUD o List/Search) arrastrando atributos al canvas. El `FormDefinition` se guarda como artefacto en `METADATA`.
4. **Ejecutar** el form: List/Search con filtros tipados por dataType, CRUD con FK auto-pobladas. Toda escritura va a la tabla física original.

## Arquitectura — invariantes

- Runtime escribe a las tablas físicas del negocio. No hay tablas genéricas `form_data`.
- Todo SQL específico de motor vive detrás de `DatabaseAdapter` ([backend/src/db/adapter.ts](backend/src/db/adapter.ts)). Designer y Runtime nunca importan `pg`.
- Un formulario = una entidad base (sin joins en MVP).
- Tablas sin PK se omiten en ingesta, se reportan en el log, no bloquean.
- Errores PostgreSQL (`SQLSTATE`) se traducen a mensajes legibles en español en [backend/src/errors/sql-translator.ts](backend/src/errors/sql-translator.ts) — FR-RT-10.

## Documentación

- [docs/business-specification/Metadata_Framework_Tool_ProjectVision_v2.0.md](docs/business-specification/Metadata_Framework_Tool_ProjectVision_v2.0.md) — alcance MVP, stack, riesgos.
- [docs/business-specification/SRS_Metadata_Framework_Tool_v1_1.md](docs/business-specification/SRS_Metadata_Framework_Tool_v1_1.md) — requisitos funcionales (FR-*).
- [docs/design-guide/README.md](docs/design-guide/README.md) — tokens, componentes, layouts por pantalla.
- [CLAUDE.md](CLAUDE.md) — guía para futuras sesiones de Claude Code.

## Idioma

Specs, UI y mensajes de error de cara al usuario en **español**. Identificadores de código en inglés.
