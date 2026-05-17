**METADATA FRAMEWORK**

Motor de Metadata Genérico para Modelado de Negocio

*Documento de Concepto y Diseño · v1.1*

Mayo 2026

*Confidencial — Documento interno*

# 1. Resumen ejecutivo

El Metadata Framework es un motor de configuración que permite representar cualquier modelo de datos de negocio como artefactos de metadata estructurados. Su propósito central es desacoplar la lógica y la estructura del negocio del ciclo de desarrollo de software tradicional, habilitando cambios rápidos, flexibles y personalizados sin necesidad de generar nuevas versiones de la aplicación.

El framework se compone de una tabla única en base de datos que almacena artefactos organizados en una jerarquía navegable por referencia de padre. Cada artefacto contiene un payload JSON en su campo Content que describe sus propiedades específicas. La versión 1.1 amplía el catálogo de artefactos para incorporar la capa de diseño de formularios (FormDefinition y FormField), manteniendo el mismo principio de extensibilidad sin alterar el esquema de la tabla.

| **Objetivo de la versión 1.1** Consolidar las firmas JSON de los cinco artefactos del metamodelo (rootProject, Entity, Attribute, FormDefinition, FormField) de forma que el sistema sea capaz de representar fielmente bases de datos relacionales existentes y los formularios que se construyen sobre ellas. Esta versión absorbe la definición de los artefactos de formulario que en el SRS v1.0 estaba duplicada, dejando al SRS la responsabilidad exclusiva de los requerimientos funcionales. |
| --- |

# 2. Contexto y motivación

## 2.1 Problema que resuelve

En el ciclo de desarrollo tradicional, cualquier ajuste al modelo de datos o a las reglas de negocio — por pequeño que sea — requiere un ciclo completo: análisis, desarrollo, pruebas, despliegue y nueva versión. Esto genera fricciones operativas y ralentiza la capacidad de adaptación del negocio.

El Metadata Framework propone una capa de configuración intermedia: en lugar de modificar código, el negocio modifica metadata. El sistema interpreta esa metadata en tiempo de ejecución y se comporta de acuerdo con ella.

## 2.2 Visión global del sistema

El sistema completo se estructura en tres capas independientes pero relacionadas:

| **Capa** | **Nombre** | **Propósito** | **Momento** |
| --- | --- | --- | --- |
| 1 | Metadata | Describe el modelo de datos del negocio | Siempre activa |
| 2 | Diseño | Define formularios drag & drop sobre la metadata | Tiempo de diseño |
| 3 | Ejecución | Almacena y opera datos contra las tablas físicas del negocio | Runtime |

Este documento cubre el metamodelo completo (Capa 1) y los artefactos que la Capa 2 persiste como configuración (FormDefinition, FormField). Los requerimientos funcionales de cómo se construyen y ejecutan los formularios se documentan en el SRS.

# 3. Alcance del documento

## 3.1 Incluido

- Definición de la tabla de base de datos que almacena todos los artefactos de metadata.

- Firmas JSON definitivas de los cinco artefactos: rootProject, Entity, Attribute, FormDefinition y FormField.

- Jerarquía de navegación entre artefactos mediante el campo parent.

- Catálogo de ObjectType con sus códigos numéricos.

- Representación de relaciones entre entidades como parte del Content de Entity.

- Separación entre propiedades de negocio y propiedades técnicas/físicas en Attribute.

- Reglas de validación cruzada entre FormDefinition, FormField, Entity y Attribute.

## 3.2 Fuera de alcance (iteraciones futuras)

- Artefactos de tipo Rule y Event (lógica de negocio y ciclo de vida).

- Capa de ejecución de datos del negocio (FormSubmission, FieldValue): el MVP escribe directamente en las tablas físicas del negocio.

- API de consulta y navegación de metadata (especificada en el SRS).

- Versionado y auditoría de cambios en artefactos.

# 4. Estructura de base de datos

## 4.1 Diseño de la tabla METADATA

Todos los artefactos del framework residen en una única tabla. Este diseño permite navegar la jerarquía completa con una sola fuente de datos, aplicar operaciones uniformes sobre cualquier tipo de artefacto, y extender el modelo con nuevos tipos sin alterar el esquema.

| **Columna** | **Tipo** | **Nullable** | **Descripción** |
| --- | --- | --- | --- |
| IdObject | UUID | NO | Identificador único global del artefacto. Generado en creación. |
| ObjectName | VARCHAR(255) | NO | Nombre técnico del artefacto en snake_case. Actúa como clave legible. |
| ObjectType | INTEGER | NO | Código numérico que identifica el tipo de artefacto. Ver catálogo §4.2. |
| ObjectTypeName | VARCHAR(100) | NO | Nombre descriptivo del tipo. Derivado de ObjectType. Redundante por legibilidad. |
| Content | JSON / JSONB | NO | Payload JSON con las propiedades específicas del artefacto. Ver §5. |
| parent | UUID | SÍ | IdObject del artefacto padre. NULL únicamente en rootProject. |

## 4.2 Catálogo de ObjectType

El campo ObjectType es un código numérico que discrimina el tipo de artefacto y determina el schema esperado en Content. La versión 1.1 incorpora los códigos 10 y 11 para los artefactos de la capa de diseño.

| **Código** | **ObjectTypeName** | **Descripción** | **parent esperado** |
| --- | --- | --- | --- |
| 1 | rootProject | Nodo raíz. Agrupa todos los artefactos de un proyecto. | NULL |
| 5 | Entity | Representa una tabla o entidad del modelo de datos. | rootProject (tipo 1) |
| 6 | attribute | Representa una columna o campo de una entidad. | Entity (tipo 5) |
| 10 | FormDefinition | Definición de un formulario asociado a una Entity. | Entity (tipo 5) |
| 11 | FormField | Campo individual dentro de un formulario. | FormDefinition (tipo 10) |

| **Nota de diseño** Los códigos numéricos no son secuenciales por diseño. Se reserva espacio entre valores para insertar nuevos tipos en posiciones lógicas del catálogo sin renumerar los existentes. Por ejemplo, tipos relacionados con lógica de negocio (Rule, Event) se ubicarán entre los valores existentes en iteraciones futuras (códigos 7, 8, 9). |
| --- |

# 5. Firmas JSON de artefactos (campo Content)

El campo Content almacena únicamente las propiedades propias de cada artefacto. Los campos de identidad (IdObject, ObjectName, ObjectType, parent) ya están en columnas de la tabla y no se repiten en el JSON.

## 5.1 rootProject (ObjectType: 1)

Nodo raíz del proyecto de metadata. Existe exactamente uno por proyecto. Su parent es NULL. Agrupa todas las entidades y los formularios asociados al proyecto.

### Firma JSON

{

  "description": "string  — Descripción del proyecto de negocio",

  "version":     "integer — Versión del esquema de metadata (inicia en 1)",

  "tags":        "array<string> — Etiquetas de clasificación opcionales"

}

### Ejemplo

{

  "description": "Plataforma de e-commerce B2C",

  "version": 1,

  "tags": ["core", "produccion"]

}

| **Campo** | **Tipo** | **Requerido** | **Descripción** |
| --- | --- | --- | --- |
| description | string | NO | Descripción legible del propósito del proyecto. |
| version | integer | SÍ | Versión del esquema. Permite evolución controlada. |
| tags | array<string> | NO | Etiquetas para clasificación y filtrado administrativo. |

## 5.2 Entity (ObjectType: 5)

Representa una entidad del modelo de datos — equivalente a una tabla en una base de datos relacional. Su parent es siempre un rootProject. Contiene referencias a sus atributos y declara sus relaciones con otras entidades.

### Firma JSON

{

  "name":        "string  — Nombre canónico de la entidad en PascalCase",

  "description": "string  — Descripción del concepto de negocio",

  "source":      "string  — Nombre de la tabla física en la base de datos de negocio",

  "attributes":  "array<UUID> — Lista de IdObject de atributos pertenecientes a esta entidad",

  "relations":   "array<Relation> — Vínculos con otras entidades (ver estructura abajo)"

}

### Estructura de Relation (elemento del array relations)

{

  "id":               "string  — Identificador libre de la relación (ej: rel_001)",

  "relatedEntity":    "UUID    — IdObject de la entidad destino de la relación",

  "cardinality":      "string  — Cardinalidad: 1:1 | 1:N | N:1 | N:N",

  "relatedAttribute": "UUID    — IdObject del atributo que implementa físicamente el vínculo"

}

### Ejemplo completo

{

  "name": "Customer",

  "description": "Cliente registrado en la plataforma",

  "source": "customer_data",

  "attributes": [

    "62154680-1a54-4a1e-beaa-3813996605f0",

    "9a3f1200-bc44-4d01-a7e2-000000000001"

  ],

  "relations": [

    {

      "id": "rel_001",

      "relatedEntity": "5703bc30-d448-4a74-b496-e306bad4afeb",

      "cardinality": "1:N",

      "relatedAttribute": "1bef0807-60bf-46f5-963f-151902422e17"

    }

  ]

}

| **Campo** | **Tipo** | **Requerido** | **Descripción** |
| --- | --- | --- | --- |
| name | string | SÍ | Nombre en PascalCase. Coincide con ObjectName en la tabla. |
| description | string | NO | Descripción del concepto de negocio que representa. |
| source | string | SÍ | Nombre exacto de la tabla física en la BD de negocio. |
| attributes | array<UUID> | NO | Referencias a atributos. Complementa la jerarquía parent. |
| relations[].id | string | SÍ | Identificador libre, único dentro del array de la entidad. |
| relations[].relatedEntity | UUID | SÍ | IdObject de la entidad destino en la tabla METADATA. |
| relations[].cardinality | string | SÍ | Valores permitidos: 1:1, 1:N, N:1, N:N. |
| relations[].relatedAttribute | UUID | NO | IdObject del atributo FK que implementa el vínculo. |

| **Diseño intencional: doble referencia de atributos** El array attributes en Entity es intencional y coexiste con la jerarquía parent de la tabla. La jerarquía parent permite reconstruir el grafo completo con una consulta genérica. El array attributes habilita escenarios de administración individual de atributos — por ejemplo, reasignar un atributo a otra entidad, clonar conjuntos de atributos, o validar integridad — sin recorrer toda la jerarquía. |
| --- |

## 5.3 Attribute (ObjectType: 6)

Representa un campo o columna de una entidad. Su parent es siempre una Entity. La firma separa en dos niveles las propiedades del campo: las propiedades de negocio en el nivel raíz, y las propiedades técnicas/físicas dentro del objeto metadata.

| **Separación negocio / técnico** Las propiedades de nivel raíz (name, description, dataType, required, unique, defaultValue, isBusinessKey) describen el campo desde la perspectiva del negocio. Las propiedades dentro de metadata (source, isPrimaryKey, isForeignKey, foreignKeyRef, constraints) describen el campo desde la perspectiva de la base de datos física. Esta separación permite evolucionar ambas capas de forma independiente. |
| --- |

### Firma JSON

{

  "name":          "string  — Nombre del atributo en snake_case",

  "description":   "string  — Descripción del campo desde la perspectiva del negocio",

  "dataType":      "string  — Tipo de dato lógico (ver catálogo §5.3.1)",

  "required":      "boolean — Si el campo es obligatorio",

  "unique":        "boolean — Si el valor debe ser único en la entidad",

  "defaultValue":  "any     — Valor por defecto. null si no aplica",

  "isBusinessKey": "boolean — Si el campo es llave de negocio (no necesariamente PK técnica)",

  "metadata": {

    "source":       "string  — Nombre exacto de la columna en la tabla física",

    "isPrimaryKey": "boolean — Si es llave primaria técnica",

    "isForeignKey": "boolean — Si es llave foránea",

    "foreignKeyRef":"string  — id de la Relation en la entidad padre que este campo implementa",

    "constraints":  "object  — Restricciones según dataType (ver §5.3.2)"

  }

}

### Ejemplo

{

  "name": "customer_id",

  "description": "Identificador del cliente asociado al pedido",

  "dataType": "uuid",

  "required": true,

  "unique": false,

  "defaultValue": null,

  "isBusinessKey": false,

  "metadata": {

    "source": "customer_id",

    "isPrimaryKey": false,

    "isForeignKey": true,

    "foreignKeyRef": "rel_001",

    "constraints": {}

  }

}

### 5.3.1 Catálogo de dataType

| **Valor** | **Descripción** | **Constraints aplicables** |
| --- | --- | --- |
| string | Texto de longitud variable | minLength, maxLength, pattern |
| integer | Número entero | min, max |
| decimal | Número con decimales | min, max, precision |
| boolean | Verdadero / Falso | (ninguna) |
| date | Fecha sin hora (YYYY-MM-DD) | minDate, maxDate |
| datetime | Fecha con hora (ISO 8601) | minDate, maxDate |
| uuid | Identificador único universal | (ninguna) |
| json | Objeto o array JSON embebido | (ninguna) |

### 5.3.2 Estructura de constraints por dataType

El objeto constraints dentro de metadata varía según el dataType declarado. El motor valida que las claves presentes en constraints sean compatibles con el dataType del atributo.

// string

{ "minLength": 2, "maxLength": 255, "pattern": "^[a-zA-Z]+" }

 

// integer / decimal

{ "min": 0, "max": 999999, "precision": 2 }

 

// date / datetime

{ "minDate": "2020-01-01", "maxDate": "2099-12-31" }

 

// uuid / boolean / json

{}

## 5.4 FormDefinition (ObjectType: 10)

Representa un formulario completo asociado a una entidad. Su parent es siempre una Entity. Es el artefacto que la capa de diseño produce y que la capa de runtime interpreta para renderizar y operar contra las tablas físicas del negocio.

Existen dos modos de formulario:

- crud — opera Create / Edit / Delete sobre un registro identificado por PK.

- list_search — presenta un listado paginado con búsqueda configurable por campo.

### Firma JSON

{

  "name":         "string — nombre técnico en snake_case",

  "label":        "string — etiqueta visible en la UI",

  "description":  "string — descripción libre",

  "mode":         "string — 'crud' | 'list_search'",

  "entityRef":    "UUID   — IdObject de la Entity base (debe coincidir con parent)",

  "fields":       "array<UUID> — IdObject de los FormField hijos, en orden visual",

  "pagination": {                       // solo para mode='list_search'

    "pageSize":     "integer (default 25, rango 10..200)",

    "configurable": "boolean"

  },

  "actions": {                          // solo para mode='crud'

    "create": "boolean",

    "edit":   "boolean",

    "delete": "boolean"

  },

  "invalid":      "boolean — true si una re-ingesta dejó FormFields huérfanos"

}

### Campos de FormDefinition

| **Campo** | **Tipo** | **Requerido** | **Descripción** |
| --- | --- | --- | --- |
| name | string | SÍ | Nombre técnico único dentro del rootProject. |
| label | string | SÍ | Etiqueta visible. |
| description | string | NO | Descripción libre del propósito del formulario. |
| mode | string | SÍ | Valores permitidos: crud, list_search. |
| entityRef | UUID | SÍ | IdObject de la Entity base; debe coincidir con la columna parent. |
| fields | array<UUID> | SÍ | IdObject de los FormField hijos, en orden visual. |
| pagination.pageSize | integer | Condicional | Requerido cuando mode = list_search. |
| pagination.configurable | boolean | Condicional | Si el tamaño de página puede modificarse en runtime. |
| actions.create/edit/delete | boolean | Condicional | Requerido cuando mode = crud. Habilita/deshabilita acciones. |
| invalid | boolean | NO | Marca de integridad rota por re-ingesta. Default false. |

### Ejemplo — formulario CRUD

{

  "name": "customer_crud",

  "label": "Gestión de clientes",

  "description": "Alta, edición y baja de clientes",

  "mode": "crud",

  "entityRef": "62154680-1a54-4a1e-beaa-3813996605f0",

  "fields": [

    "a1111111-1111-1111-1111-111111111111",

    "a2222222-2222-2222-2222-222222222222"

  ],

  "actions": {

    "create": true,

    "edit": true,

    "delete": true

  },

  "invalid": false

}

### Ejemplo — formulario List/Search

{

  "name": "customer_list",

  "label": "Búsqueda de clientes",

  "mode": "list_search",

  "entityRef": "62154680-1a54-4a1e-beaa-3813996605f0",

  "fields": [

    "a1111111-1111-1111-1111-111111111111",

    "a2222222-2222-2222-2222-222222222222"

  ],

  "pagination": {

    "pageSize": 25,

    "configurable": true

  },

  "invalid": false

}

## 5.5 FormField (ObjectType: 11)

Representa un campo individual dentro de un formulario. Su parent es siempre un FormDefinition. Cada FormField apunta a un Attribute de la Entity base del FormDefinition padre.

### Firma JSON

{

  "name":           "string — nombre técnico del campo",

  "label":          "string — etiqueta visible",

  "placeholder":    "string — texto guía",

  "helpText":       "string — texto de ayuda",

  "attributeRef":   "UUID   — IdObject del Attribute origen",

  "component":      "string — id del componente UI del ComponentRegistry",

  "order":          "integer — posición visual",

  "required":       "boolean — override del Attribute",

  "readonly":       "boolean",

  "hidden":         "boolean",

  "defaultValue":   "any",

  "validations": {                       // todas opcionales según dataType

    "minLength": "integer",

    "maxLength": "integer",

    "pattern":   "string",

    "min":       "number",

    "max":       "number",

    "minDate":   "string (ISO 8601)",

    "maxDate":   "string (ISO 8601)"

  },

  "search": {                            // solo si el FormDefinition padre es list_search

    "enabled": "boolean",

    "mode":    "string — 'exact' | 'contains' | 'semantic'"

  },

  "foreignKeyDisplay": {                 // solo si el Attribute es FK

    "displayAttributeRef": "UUID — IdObject del Attribute descriptivo en la entidad relacionada"

  },

  "invalid":        "boolean — true si attributeRef fue eliminado o cambió incompatiblemente"

}

### Campos de FormField

| **Campo** | **Tipo** | **Requerido** | **Descripción** |
| --- | --- | --- | --- |
| name | string | SÍ | Nombre técnico del campo. |
| label | string | SÍ | Etiqueta visible al usuario. |
| placeholder | string | NO | Texto guía dentro del componente. |
| helpText | string | NO | Texto de ayuda mostrado bajo el campo. |
| attributeRef | UUID | SÍ | IdObject del Attribute origen. Debe pertenecer a la Entity base. |
| component | string | SÍ | ID de componente UI registrado en el ComponentRegistry. |
| order | integer | SÍ | Posición visual del campo en el lienzo. |
| required | boolean | NO | Override del valor required del Attribute. |
| readonly | boolean | NO | Si el campo no es editable. Default false. |
| hidden | boolean | NO | Si el campo no se renderiza. Default false. |
| defaultValue | any | NO | Valor por defecto al renderizar Create. |
| validations | object | NO | Validaciones adicionales compatibles con el dataType del Attribute. |
| search | object | Condicional | Solo aplica si el FormDefinition padre tiene mode = list_search. |
| foreignKeyDisplay | object | Condicional | Solo aplica si el Attribute referenciado tiene metadata.isForeignKey = true. |
| invalid | boolean | NO | true si attributeRef fue eliminado o cambió incompatiblemente. |

### Ejemplo

{

  "name": "customer_name_field",

  "label": "Nombre del cliente",

  "placeholder": "Ingrese el nombre completo",

  "attributeRef": "a1111111-1111-1111-1111-111111111111",

  "component": "TextInput",

  "order": 1,

  "required": true,

  "readonly": false,

  "hidden": false,

  "validations": {

    "minLength": 2,

    "maxLength": 100

  },

  "invalid": false

}

### Reglas de validación cruzada FormDefinition / FormField

- Todos los attributeRef de los FormField deben pertenecer a la Entity referenciada por entityRef del FormDefinition padre.

- El campo search.mode solo se aplica si el FormDefinition padre tiene mode='list_search'. Si está presente en un formulario crud, se ignora y se reporta una advertencia al guardar.

- El campo search.mode='contains' solo es válido cuando el Attribute referenciado tiene dataType='string'. En otro caso, el guardado debe fallar.

- El campo foreignKeyDisplay solo aplica si el Attribute referenciado tiene metadata.isForeignKey=true.

- El campo component debe existir en el ComponentRegistry de la capa de diseño; en caso contrario el guardado debe fallar.

| Implementación de estas reglas: los requerimientos funcionales que materializan estas validaciones cruzadas en el Form Designer se especifican en el SRS v1.1, §2.2 (Módulo 2 — Form Designer). |
| --- |

# 6. Jerarquía y navegación

## 6.1 Árbol de metadata

La jerarquía se construye exclusivamente a través del campo parent. Un árbol de metadata completo para un dominio de negocio tiene la siguiente forma:

rootProject  (parent: NULL)

  ├── Entity: Customer  (parent: rootProject.IdObject)

  │     ├── Attribute: customer_id    (parent: Customer.IdObject)

  │     ├── Attribute: customer_name  (parent: Customer.IdObject)

  │     ├── Attribute: email          (parent: Customer.IdObject)

  │     ├── FormDefinition: customer_crud  (parent: Customer.IdObject)

  │     │     ├── FormField: name_field    (parent: customer_crud.IdObject)

  │     │     └── FormField: email_field   (parent: customer_crud.IdObject)

  │     └── FormDefinition: customer_list  (parent: Customer.IdObject)

  │           ├── FormField: name_search   (parent: customer_list.IdObject)

  │           └── FormField: email_search  (parent: customer_list.IdObject)

  ├── Entity: Order  (parent: rootProject.IdObject)

  │     ├── Attribute: order_id       (parent: Order.IdObject)

  │     ├── Attribute: customer_id    (parent: Order.IdObject)  ← FK

  │     └── Attribute: total          (parent: Order.IdObject)

  └── Entity: Product  (parent: rootProject.IdObject)

        ├── Attribute: product_id     (parent: Product.IdObject)

        └── Attribute: price          (parent: Product.IdObject)

## 6.2 Navegación de relaciones

Las relaciones entre entidades se declaran dentro del Content de la Entity origen. Para navegar de una entidad a sus entidades relacionadas:

- Leer el Content de la Entity origen.

- Extraer el array relations.

- Para cada elemento, usar relatedEntity (UUID) para hacer lookup en la tabla METADATA.

- Opcionalmente, usar relatedAttribute (UUID) para identificar el campo FK que implementa el vínculo.

| **Trazabilidad completa del vínculo** El campo relatedAttribute en una Relation apunta al IdObject de un Attribute dentro de la Entity origen que actúa como llave foránea. Ese Attribute tiene isForeignKey: true y foreignKeyRef igual al id libre de la Relation. Esta doble referencia (Relation → Attribute y Attribute → Relation) permite reconstruir el esquema físico completo desde la metadata. |
| --- |

## 6.3 Navegación de formularios

Los formularios asociados a una Entity son hijos directos de ella en la jerarquía parent. Para listar todos los formularios de una Entity basta con consultar la tabla METADATA filtrando por parent = Entity.IdObject y ObjectType IN (10). Para reconstruir un formulario completo:

- Leer el FormDefinition desde METADATA.

- Para cada UUID en el array fields, leer el FormField correspondiente.

- Para cada FormField, resolver el Attribute referenciado en attributeRef para obtener dataType, constraints y metadata.source.

- Si el Attribute es FK, resolver la Relation en la Entity para identificar la entidad destino y poblar los componentes Select en runtime.

# 7. Ejemplo completo — dominio e-commerce

A continuación se muestra cómo quedarían registradas las filas en la tabla METADATA para representar un dominio básico de e-commerce con tres entidades (Customer, Order, Product) y dos formularios sobre la entidad Customer.

## 7.1 Filas en la tabla METADATA

| **ObjectName** | **ObjectType** | **parent** |
| --- | --- | --- |
| ecommerce_project | 1 (rootProject) | NULL |
| Customer | 5 (Entity) | ecommerce_project.IdObject |
| customer_id | 6 (attribute) | Customer.IdObject |
| customer_name | 6 (attribute) | Customer.IdObject |
| customer_crud | 10 (FormDefinition) | Customer.IdObject |
| name_field | 11 (FormField) | customer_crud.IdObject |
| Order | 5 (Entity) | ecommerce_project.IdObject |
| order_id | 6 (attribute) | Order.IdObject |
| fk_customer | 6 (attribute) | Order.IdObject |
| total | 6 (attribute) | Order.IdObject |

## 7.2 Content del rootProject

{

  "description": "Plataforma de e-commerce B2C",

  "version": 1,

  "tags": ["core", "produccion"]

}

## 7.3 Content de Entity: Customer

{

  "name": "Customer",

  "description": "Cliente registrado en la plataforma",

  "source": "customers",

  "attributes": ["<uuid_customer_id>", "<uuid_customer_name>"],

  "relations": [

    {

      "id": "rel_cust_order",

      "relatedEntity": "<uuid_Order_entity>",

      "cardinality": "1:N",

      "relatedAttribute": "<uuid_fk_customer>"

    }

  ]

}

## 7.4 Content de Attribute: fk_customer (en Order)

{

  "name": "fk_customer",

  "description": "Referencia al cliente que realizó el pedido",

  "dataType": "uuid",

  "required": true,

  "unique": false,

  "defaultValue": null,

  "isBusinessKey": false,

  "metadata": {

    "source": "customer_id",

    "isPrimaryKey": false,

    "isForeignKey": true,

    "foreignKeyRef": "rel_cust_order",

    "constraints": {}

  }

}

## 7.5 Content de FormDefinition: customer_crud

{

  "name": "customer_crud",

  "label": "Gestión de clientes",

  "mode": "crud",

  "entityRef": "<uuid_Customer_entity>",

  "fields": ["<uuid_name_field>"],

  "actions": { "create": true, "edit": true, "delete": true },

  "invalid": false

}

## 7.6 Content de FormField: name_field

{

  "name": "name_field",

  "label": "Nombre del cliente",

  "attributeRef": "<uuid_customer_name>",

  "component": "TextInput",

  "order": 1,

  "required": true,

  "readonly": false,

  "hidden": false,

  "invalid": false

}

# 8. Decisiones de diseño

| **Decisión** | **Alternativa considerada** | **Justificación** |
| --- | --- | --- |
| Tabla única para todos los tipos de artefacto | Tabla separada por tipo (entities, attributes, forms…) | Simplifica el schema, permite operaciones uniformes y hace la jerarquía navegable con una sola fuente. |
| parent como único mecanismo de jerarquía | Foreign keys explícitas por tipo | Genérico por diseño: no asume los tipos que existirán en el futuro. Extensible sin migración. |
| attributes como array en Content de Entity | Solo confiar en parent para reconstruir hijos | Habilita administración individual de atributos sin recorrer la jerarquía. Redundancia intencional. |
| Relaciones dentro de Content de Entity | Relaciones como filas separadas en la tabla | Las relaciones son propiedades de la entidad, no entidades independientes. Simplifica el modelo en el alcance actual. |
| Separación negocio/técnico en Attribute | Propiedades planas en un solo nivel | Permite evolucionar el mapeo físico sin afectar la descripción de negocio y viceversa. |
| id libre en Relation | UUID generado igual que IdObject | Las relaciones no son artefactos independientes en esta iteración. Un id libre dentro del array es suficiente para la trazabilidad con isForeignKey. |
| FormDefinition y FormField como artefactos en la misma tabla METADATA | Tablas separadas (form_definitions, form_fields) | Mantiene el principio de tabla única. Permite que los formularios participen del mismo grafo y se naveguen con las mismas consultas que las entidades. |
| FormField referencia Attribute por UUID, no copia sus propiedades | Duplicar dataType y constraints en el FormField | El Attribute es la fuente de verdad del tipo y las constraints. El FormField solo aporta propiedades de presentación y overrides limitados. |

# 9. Consideraciones para el agente técnico

Esta sección resume los puntos de atención relevantes para quien genere los lineamientos técnicos y documentos del ciclo de vida de desarrollo a partir de este documento.

## 9.1 Modelo de datos

- La columna Content debe ser de tipo JSONB en PostgreSQL o JSON en motores que lo soporten, con índices GIN para consultas sobre propiedades internas del JSON.

- El campo parent debe tener un índice de base de datos para soportar consultas jerárquicas eficientes (ej: todos los hijos de una Entity).

- Considerar una restricción CHECK sobre ObjectType para limitar valores al catálogo definido.

- El campo ObjectTypeName puede derivarse de ObjectType mediante una tabla de referencia o un enum, evitando inconsistencias.

## 9.2 Integridad referencial

- El campo parent es una auto-referencia en la misma tabla. Debe existir una FK a la misma tabla con ON DELETE RESTRICT.

- Las referencias en Content (attributes[], relatedEntity, relatedAttribute, foreignKeyRef, entityRef, attributeRef) son referencias lógicas, no FK de base de datos. La integridad debe validarse en la capa de aplicación.

- Al eliminar una Entity, el sistema debe verificar que no exista ninguna Relation en otra Entity que la referencie en relatedEntity, ni ningún FormDefinition cuyo parent sea esa Entity.

- Al eliminar un Attribute, el sistema debe verificar que no exista ningún FormField que lo referencie en attributeRef.

## 9.3 Extensibilidad

- El catálogo de ObjectType debe ser administrable. Se recomienda una tabla de referencia separada (MetadataObjectTypes) en lugar de un enum hardcodeado.

- El schema de Content por tipo debe validarse mediante JSON Schema. Cada ObjectType debe tener un JSON Schema asociado que el sistema valide antes de persistir.

- Los tipos futuros (Rule, Event) solo requieren agregar nuevos códigos al catálogo y sus JSON Schemas correspondientes, sin alterar la tabla METADATA.

## 9.4 API de navegación

| La especificación detallada de los endpoints REST de navegación y operación se documenta en el SRS v1.1, §5.2 (API REST mínima). Este documento define únicamente los recursos lógicos que dichos endpoints exponen. |
| --- |

# 10. Glosario

| **Término** | **Definición** |
| --- | --- |
| Artefacto | Cada fila en la tabla METADATA. Puede ser un rootProject, Entity, Attribute, FormDefinition o FormField. |
| rootProject | Nodo raíz que agrupa todos los artefactos de un proyecto de metadata. Único por proyecto. |
| Entity | Artefacto que representa una tabla o entidad del modelo de datos de negocio. |
| Attribute | Artefacto que representa una columna o campo de una Entity. |
| FormDefinition | Artefacto que representa un formulario completo asociado a una Entity. |
| FormField | Artefacto que representa un campo individual dentro de un FormDefinition. |
| Content | Campo JSON de la tabla METADATA que almacena las propiedades específicas de cada artefacto. |
| parent | Columna UUID que apunta al IdObject del artefacto padre, construyendo la jerarquía. |
| ObjectType | Código numérico que identifica el tipo de artefacto y determina el schema esperado en Content. |
| source | Nombre de la tabla o columna física en la base de datos de negocio que el artefacto representa. |
| isBusinessKey | Indicador de que un atributo es llave de negocio. No necesariamente coincide con la PK técnica. |
| isForeignKey | Indicador de que un atributo implementa físicamente una relación entre entidades. |
| foreignKeyRef | id libre de la Relation en la Entity padre que el atributo FK implementa. |
| relatedAttribute | UUID del Attribute FK que soporta físicamente una Relation entre entidades. |
| cardinality | Expresa la multiplicidad de una relación: 1:1, 1:N, N:1, N:N. |
| dataType | Tipo de dato lógico de un Attribute: string, integer, decimal, boolean, date, datetime, uuid, json. |
| entityRef | UUID de la Entity base referenciada por un FormDefinition. |
| attributeRef | UUID del Attribute referenciado por un FormField. |
| ComponentRegistry | Catálogo de componentes UI disponibles para asociar a FormFields. Definido por la capa de diseño. |
| Metamodelo | Conjunto de primitivas (Entity, Attribute, Relation, FormDefinition, FormField) que permiten describir cualquier dominio de negocio y los formularios que se construyen sobre él. |

# 11. Historial de versiones

| **Versión** | **Fecha** | **Descripción** |
| --- | --- | --- |
| 1.0 | Mayo 2026 | Versión inicial. Define rootProject, Entity y Attribute con sus firmas JSON definitivas. |
| 1.1 | Mayo 2026 | Incorpora FormDefinition (ObjectType 10) y FormField (ObjectType 11) como parte del metamodelo, absorbiendo la definición que en el SRS v1.0 estaba duplicada. Agrega §5.4, §5.5 y §6.3. Establece que el SRS referencia este documento como única fuente de verdad para las firmas JSON. |

*— Fin del documento —*
