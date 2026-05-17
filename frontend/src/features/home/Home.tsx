import { useState } from 'react';
import { useConnections } from '../../api/connections';
import { useProjectEntities } from '../../api/projects';
import { Btn } from '../../components/Btn';
import { Badge, Dot, Tag } from '../../components/Badge';
import { Table, type TableColumn } from '../../components/Table';
import type { ProjectEntity } from '../../types/project';

interface HomeProps {
  onGoToIngestion: () => void;
  onDesignEntity: (entityId: string) => void;
  onRunEntity: (entityId: string) => void;
  onNewConnection: () => void;
}

export function Home({ onGoToIngestion, onDesignEntity, onRunEntity, onNewConnection }: HomeProps) {
  const { data: connections = [], isLoading } = useConnections();
  const [search, setSearch] = useState('');

  const active = connections.find((c) => c.isActive);
  const entitiesQuery = useProjectEntities(active?.id);

  const allEntities: ProjectEntity[] = entitiesQuery.data?.entities ?? [];
  const filteredEntities = search.trim()
    ? allEntities.filter((e) => {
        const q = search.trim().toLowerCase();
        return e.name.toLowerCase().includes(q) || e.physicalTable.toLowerCase().includes(q);
      })
    : allEntities;

  const columns: TableColumn<ProjectEntity>[] = [
    {
      key: 'name',
      header: 'Entidad',
      cell: (e) => <span className="text-t1 font-medium">{e.name}</span>,
    },
    {
      key: 'source',
      header: 'Tabla física',
      cell: (e) => <Tag>{e.physicalTable}</Tag>,
    },
    {
      key: 'attrs',
      header: 'Attrs',
      width: '80px',
      align: 'right',
      cell: (e) => <span className="font-mono text-[12px] text-t2">{e.attributeCount}</span>,
    },
    {
      key: 'forms',
      header: 'Forms',
      width: '80px',
      align: 'right',
      cell: (e) => <span className="font-mono text-[12px] text-t3">{e.formCount}</span>,
    },
    {
      key: 'actions',
      header: 'Acciones',
      width: '200px',
      align: 'right',
      cell: (e) => (
        <div className="flex items-center justify-end gap-2">
          <Btn label="Diseñar" variant="ghost" size="sm" onClick={() => onDesignEntity(e.id)} />
          <Btn
            label="Ejecutar"
            variant="primary"
            size="sm"
            disabled={e.formCount === 0}
            title={e.formCount === 0 ? 'Crea un formulario primero en Form Designer' : 'Ejecutar List/Search'}
            onClick={() => onRunEntity(e.id)}
          />
        </div>
      ),
    },
  ];

  const ingested = entitiesQuery.data?.ingested ?? false;

  return (
    <main className="flex-1 flex flex-col min-w-0">
      {/* Topbar */}
      <div className="flex items-center gap-3 px-5 py-3 border-b border-border">
        <Dot active={!!active} />
        {active ? (
          <>
            <span className="text-[16px] font-semibold text-t1">{active.name}</span>
            <Tag>{active.schema}</Tag>
            <span className="font-mono text-[12px] text-t3 truncate">
              {active.host}:{active.port}/{active.database}
            </span>
          </>
        ) : (
          <span className="text-[16px] font-semibold text-t1">Sin conexión activa</span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {active && ingested && (
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar entidad…"
              className="h-[28px] px-2 text-[12px] bg-bg2 border border-border rounded-[4px] text-t1 placeholder:text-t3 focus:outline-none focus:border-accent"
            />
          )}
          {active && (
            <Btn
              label={ingested ? 'Re-ingestar' : 'Ingestar'}
              variant="ghost"
              size="md"
              onClick={onGoToIngestion}
            />
          )}
          <Btn label="+ Nueva conexión" variant="subtle" size="md" onClick={onNewConnection} />
        </div>
      </div>

      {/* Content area */}
      <div className="flex-1 overflow-auto">
        {isLoading ? (
          <div className="flex-1 flex items-center justify-center p-8 text-t3">Cargando…</div>
        ) : connections.length === 0 ? (
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="flex flex-col items-center gap-4 max-w-md text-center">
              <Badge variant="neutral">Empieza aquí</Badge>
              <h2 className="text-[16px] font-semibold text-t1">
                Crea tu primera conexión a una base de datos
              </h2>
              <p className="text-[13px] text-t2">
                MFT trabaja sobre tus tablas existentes. Configura una conexión a Postgres para
                comenzar el flujo de ingesta, diseño y ejecución.
              </p>
              <Btn label="+ Nueva conexión" variant="primary" size="lg" onClick={onNewConnection} />
            </div>
          </div>
        ) : !active ? (
          <div className="flex-1 flex items-center justify-center p-8 text-center text-t2">
            <div className="flex flex-col items-center gap-3">
              <p>Selecciona una conexión activa para continuar.</p>
              <p className="text-[12px] text-t3">
                Click en una conexión del sidebar · "Activar" para ponerla activa.
              </p>
            </div>
          </div>
        ) : entitiesQuery.isLoading ? (
          <div className="flex-1 flex items-center justify-center p-8 text-t3">
            Cargando entidades…
          </div>
        ) : !ingested ? (
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="flex flex-col items-center gap-4 max-w-md text-center">
              <Badge variant="warn">Sin ingesta</Badge>
              <h2 className="text-[16px] font-semibold text-t1">
                Aún no has descubierto el schema
              </h2>
              <p className="text-[13px] text-t2">
                Ejecuta una ingesta para descubrir tablas, columnas y relaciones de la conexión
                activa.
              </p>
              <Btn label="Ir a Schema Ingestion →" variant="primary" size="lg" onClick={onGoToIngestion} />
            </div>
          </div>
        ) : (
          <Table
            columns={columns}
            rows={filteredEntities}
            rowKey={(e) => e.id}
            empty={
              search
                ? `Sin resultados para "${search}"`
                : 'El proyecto no tiene entidades. Ejecuta una ingesta.'
            }
          />
        )}
      </div>

      {/* Status bar */}
      <div className="flex items-center justify-between px-5 py-1 border-t border-border bg-bg2 text-[11px] text-t3">
        <span>
          {connections.length} conexión(es)
          {ingested && (
            <>
              {' · '}
              {allEntities.length} entidad(es)
              {' · '}
              {allEntities.reduce((a, e) => a + e.attributeCount, 0)} atributos
            </>
          )}
        </span>
        {ingested && <Badge variant="success">✓ Sincronizado</Badge>}
      </div>
    </main>
  );
}
