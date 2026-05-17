**PROJECT VISION DOCUMENT**

Metadata Framework Tool

*Ingesta · Diseño · Ejecución sobre bases de datos relacionales*

Mayo 2026  ·  v2.0  ·  Confidencial — Documento interno

# **1. Resumen Ejecutivo**

Metadata Framework Tool es una herramienta técnica de uso interno que opera sobre bases de datos relacionales existentes mediante un flujo end-to-end de tres pasos: introspección automática del esquema, diseño visual de formularios sobre la metadata descubierta, y ejecución CRUD de esos formularios contra las tablas físicas originales.

La herramienta materializa operativamente el framework de metadata definido en el documento de concepto v1.0 (rootProject, Entity, Attribute), pero su entrega no es solo el motor: es la herramienta completa que permite descubrir, diseñar y ejecutar sobre cualquier base relacional.

| **Diferenciador clave** Los datos diligenciados en los formularios NO se almacenan en tablas genéricas de runtime. Persisten directamente en las tablas físicas originales del negocio (customers, orders, products, etc.), usando la metadata como mapa de mapeo. Esto elimina la duplicación de datos y mantiene la base de datos del negocio como única fuente de verdad. |
| --- |

# **2. Arquitectura Conceptual del Flujo**

La herramienta organiza tres módulos secuenciales que comparten la tabla METADATA como columna vertebral:

| **Paso** | **Módulo** | **Función** | **Input → Output** |
| --- | --- | --- | --- |
| **1** | **Schema Ingestion** | Reverse engineering del esquema de la BD relacional del negocio. | BD relacional → Tabla METADATA poblada |
| **2** | **Form Designer** | Editor drag & drop para construir formularios sobre la metadata existente. | METADATA → Formularios definidos |
| **3** | **Form Runtime** | Ejecución CRUD de los formularios contra las tablas físicas originales. | Formularios → Datos en BD del negocio |

| **Arquitectura agnóstica de motor SQL** El MVP soporta exclusivamente PostgreSQL, pero la capa de introspección y ejecución se diseña detrás de una interfaz abstracta (DatabaseAdapter) que permitirá incorporar Oracle, SQL Server y MySQL en iteraciones futuras sin reescribir los módulos de diseño ni de runtime. |
| --- |

# **3. Objetivos de Negocio**

- Disponer de una herramienta interna que convierta cualquier base de datos relacional en un sistema de formularios funcionales en horas, no en semanas.

- Eliminar el desarrollo manual de formularios CRUD para entidades de negocio, liberando capacidad del equipo para problemas de mayor valor.

- Operar sobre la base de datos existente del negocio sin migraciones de datos ni duplicación de información.

- Validar en producción interna el modelo de metadata definido en el framework conceptual v1.0.

- Construir las bases técnicas para soportar múltiples motores de BD (SQL Server, Oracle, MySQL) en iteraciones futuras.

# **4. Usuarios Objetivo**

Herramienta interna consumida exclusivamente por el equipo técnico:

| **Perfil** | **Uso de la herramienta** |
| --- | --- |
| Backend Developer | Configura conexiones a BDs, ejecuta ingesta, valida la metadata generada. Mantiene la lógica de los adapters de BD. |
| Frontend Developer | Consume el Form Designer para construir formularios. Extiende el catálogo de componentes UI disponibles. |
| Tech Lead / Arquitecto | Define qué BDs incorporar, supervisa el esquema generado, decide qué tablas exponer en formularios. |
| DBA / Data Engineer | Revisa el resultado del reverse engineering, ajusta metadata generada cuando el descubrimiento automático no captura la intención del negocio. |

# **5. Alcance del MVP**

El MVP entregable en dos meses cubre los tres módulos del flujo end-to-end:

## **5.1 Módulo 1 — Schema Ingestion**

- Configuración de conexión a base de datos PostgreSQL (host, puerto, credenciales, schema).

- Validación de conexión y permisos antes de proceder.

- Descubrimiento automático del esquema mediante information_schema y pg_catalog: lista de tablas, columnas, tipos, constraints, FKs.

- Exclusión por defecto de schemas del sistema: pg_catalog, information_schema, pg_toast, pg_temp_*.

- UI de previsualización: lista de tablas descubiertas con selección opcional para refinamiento granular antes de migrar.

- Mapeo automático de tipos PostgreSQL al dataType lógico del framework (varchar → string, int4 → integer, uuid → uuid, etc.).

- Detección automática de PKs, FKs y constraints (NOT NULL, UNIQUE) y traducción a propiedades del Attribute.

- Detección de relaciones entre tablas a partir de las FKs y generación de los objetos Relation correspondientes en el Content de cada Entity.

- Persistencia de los artefactos resultantes (rootProject, Entities, Attributes) en la tabla METADATA dentro de la misma base de datos.

- Reporte de ingesta: cantidad de entidades creadas, atributos, relaciones detectadas, advertencias (tablas sin PK, tipos no mapeados, etc.).

## **5.2 Módulo 2 — Form Designer**

- Selector de entidad base: el diseñador elige sobre qué Entity se construye el formulario.

- Catálogo de componentes UI: input de texto, número, fecha, checkbox, select (para FKs), textarea, date picker.

- Asociación automática de componentes UI según el dataType del Attribute: dataType=date genera date picker; dataType=boolean genera checkbox; isForeignKey=true genera select poblado desde la entidad relacionada.

- Lienzo drag & drop: permite arrastrar atributos al formulario y reordenarlos visualmente.

- Propiedades editables por campo: etiqueta visible, placeholder, required (heredado o override), validaciones adicionales.

- Definición del modo del formulario: Create, Edit, Delete, List/Search (define qué operación CRUD ejecuta).

- Vista previa del formulario antes de guardar.

- Persistencia de la definición del formulario como un nuevo tipo de artefacto en la tabla METADATA (FormDefinition, código 10 reservado en el catálogo ObjectType).

## **5.3 Módulo 3 — Form Runtime**

- Listado de formularios disponibles agrupados por proyecto/entidad.

- Renderizado dinámico del formulario a partir de su definición en metadata.

- Operación CREATE: el usuario diligencia el formulario y se ejecuta un INSERT en la tabla física original.

- Operación READ/LIST: vista paginada de registros de la tabla física, con búsqueda por campos clave (configurables en el diseñador).

- Operación UPDATE: selección de un registro existente, pre-poblado del formulario, ejecución de UPDATE por PK.

- Operación DELETE: confirmación explícita antes de ejecutar DELETE por PK, con validación de integridad referencial.

- Validación cliente y servidor: aplicación de constraints del Attribute (required, unique, minLength, max, pattern) antes de ejecutar SQL.

- Manejo de errores SQL: presentación legible de violaciones de constraints, FK rotas, valores duplicados.

- Logging de operaciones ejecutadas para trazabilidad de auditoría básica.

# **6. Fuera de Alcance del MVP**

| **Capacidad** | **Motivo del diferimiento** |
| --- | --- |
| Soporte para SQL Server, Oracle, MySQL | El MVP solo cubre PostgreSQL. La interfaz DatabaseAdapter se diseña agnóstica para habilitar otros motores en iteración 2. |
| Autenticación y control de acceso | Herramienta de uso interno en entorno controlado. Auth y RBAC quedan para una segunda fase. |
| Formularios con múltiples entidades (joins) | El MVP soporta un formulario = una entidad base. Formularios maestro-detalle quedan diferidos. |
| Reglas de negocio / Workflows | Los artefactos Rule y Event no se construyen aún. Solo validaciones derivadas de constraints de BD. |
| Versionado de metadata y formularios | Se reserva el campo version en rootProject; el control de versiones completo es post-MVP. |
| Exportación / importación de proyectos | Migración entre ambientes (dev → prod) se cubre en una segunda fase. |
| Componentes UI avanzados | Sin file uploads, sin rich-text editors, sin campos geográficos en el MVP. |
| Re-ingesta incremental del esquema | El MVP soporta una ingesta única por proyecto. Detección de cambios y sync queda para iteración futura. |

# **7. Stack Tecnológico Recomendado**

Stack priorizado por velocidad de entrega, soporte de JSONB y capacidad de abstraer múltiples motores SQL:

| **Capa** | **Tecnología** | **Justificación** |
| --- | --- | --- |
| Base de datos (metadata) | PostgreSQL 16+ | JSONB nativo con índices GIN, ideal para el campo Content y consultas jerárquicas. |
| Backend / API | Node.js + Fastify + TypeScript | Velocidad de desarrollo alta, tipado fuerte, ecosistema sólido para APIs REST internas. |
| DB Adapter (introspección + ejecución) | node-postgres (pg) + interface DatabaseAdapter propia | Adapter pattern desde el día uno: pg para PostgreSQL, futuros adapters para Oracle (oracledb), SQL Server (tedious), MySQL (mysql2). |
| Validación JSON Schema | AJV | Referencia para validación de schemas en Node. Cubre los 3 tipos de artefacto y FormDefinition. |
| Frontend / Designer + Runtime | React 18 + TypeScript + Vite | SPA única para diseñador y runtime, con build rápido. |
| Drag & drop | dnd-kit | Librería moderna, accesible y con buen soporte para reordenamiento de campos en el lienzo. |
| Estado | Zustand + React Query | Manejo simple de estado UI + cache y sincronización de queries al backend. |
| UI components | shadcn/ui + Tailwind CSS | Componentes accesibles, customizables, sin lock-in de design system. |
| Migraciones DB | node-postgres migrate o Flyway | Control de versiones del esquema de la herramienta (tabla METADATA, catálogo). |
| Testing | Vitest + Supertest + Playwright | Unit para schemas, integration para API, e2e para el flujo completo de diseño + ejecución. |
| Infraestructura | Docker + Docker Compose | Empaquetado reproducible. Despliegue en infraestructura interna existente. |

# **8. Plan de Entrega — 8 Semanas**

| **Semanas** | **Hito** | **Entregables clave** |
| --- | --- | --- |
| **1 – 2** | **Fundación + Ingesta** | Tabla METADATA en PostgreSQL, JSON Schemas de los 3 artefactos, validación con AJV. DatabaseAdapter para PostgreSQL: descubrimiento de tablas, mapeo de tipos, detección de PKs y FKs, generación de artefactos. UI mínima de configuración de conexión y previsualización. |
| **3 – 4** | **Form Designer** | Editor drag & drop con dnd-kit, catálogo de componentes UI, asociación automática componente ↔ dataType, propiedades editables por campo, vista previa, persistencia de FormDefinition como nuevo artefacto. |
| **5 – 6** | **Form Runtime** | Renderizador dinámico de formularios, ejecución de las 4 operaciones CRUD vía DatabaseAdapter, validaciones client + server, listado paginado con búsqueda, manejo de errores SQL legibles, logging de operaciones. |
| **7** | **Integración end-to-end** | Pruebas del flujo completo Ingesta → Diseño → Ejecución sobre una BD de prueba real. Hardening de casos borde: tablas sin PK, FKs compuestas, nullability, tipos no mapeados. |
| **8** | **Estabilización y entrega** | Pruebas e2e con Playwright, documentación interna de uso, despliegue en ambiente de staging interno, demo a stakeholders técnicos. |

# **9. Riesgos y Mitigaciones**

| **Riesgo** | **Impacto** | **Mitigación** |
| --- | --- | --- |
| Tablas reales del negocio con esquemas no triviales (FKs compuestas, herencia, columnas generadas) que el reverse engineering no captura bien. | Alto | Test temprano contra BDs reales del negocio en semana 2. Mantener UI de refinamiento manual de la metadata generada como red de seguridad. |
| El acoplamiento del Form Runtime a SQL específico de PostgreSQL bloquea la portabilidad futura. | Alto | Construir DatabaseAdapter desde el día uno con interface formal. Code review enfocado en evitar SQL crudo en módulos superiores. |
| Curva de aprendizaje del drag & drop consume más tiempo del estimado. | Medio | Usar dnd-kit con ejemplos de la doc oficial. Limitar el lienzo del designer al MVP: una columna vertical, sin layouts complejos. |
| Errores SQL crípticos confunden al usuario interno en runtime. | Medio | Capa de traducción de errores PostgreSQL → mensajes legibles. Listado conocido de los errores más frecuentes (23505 unique violation, 23503 FK violation, etc.). |
| Scope creep hacia formularios multi-entidad o autenticación. | Medio | Backlog separado para fase 2. Freeze de alcance al iniciar cada par de semanas. |
| Performance de queries jerárquicas sobre METADATA con muchas entidades. | Bajo | Índice GIN sobre Content e índice B-tree sobre parent desde el inicio. Benchmark con 200+ entidades sintéticas. |

# **10. Criterios de Éxito del MVP**

- Una base de datos PostgreSQL real con al menos 20 tablas, FKs y constraints variadas se ingesta exitosamente generando los artefactos correspondientes en METADATA, sin intervención manual.

- Un desarrollador interno construye un formulario CRUD funcional sobre una entidad descubierta en menos de 5 minutos, sin escribir código.

- El formulario ejecutado en runtime persiste correctamente datos en la tabla física original, validando constraints en cliente y servidor.

- Las 4 operaciones CRUD (Create, Read/List, Update, Delete) funcionan sobre entidades con FKs, con UI de select poblada automáticamente desde entidades relacionadas.

- La capa DatabaseAdapter está aislada y documentada de tal forma que la incorporación de un segundo motor SQL (ej. MySQL) no requiere modificar los módulos de Designer ni Runtime.

- El flujo end-to-end (conectar BD → ingestar → diseñar → ejecutar CRUD) se completa en una demo de 15 minutos sobre una BD real del negocio.

*— Fin del documento —*

Confidencial · Mayo 2026 · Metadata Framework Tool

Metadata Framework Tool · Project Vision · Confidencial