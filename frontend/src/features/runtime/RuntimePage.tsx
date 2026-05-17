import { useCallback, useState } from 'react';
import { useConnections } from '../../api/connections';
import { Badge } from '../../components/Badge';
import { Btn } from '../../components/Btn';
import { RuntimeListPage } from './RuntimeListPage';
import { RuntimeEditPage } from './RuntimeEditPage';

interface Props {
  initialEntityId?: string | null;
  onGoToHome: () => void;
}

type Mode =
  | { kind: 'list' }
  | { kind: 'new'; formId: string }
  | { kind: 'edit'; formId: string; pk: Record<string, unknown> };

/**
 * Orquesta List ↔ Edit dentro del módulo Runtime sin router externo.
 * Mantiene la selección (entityId/formId) en el padre para que sobreviva al
 * desmontaje del List durante las transiciones a new/edit.
 */
export function RuntimePage({ initialEntityId, onGoToHome }: Props) {
  const { data: connections = [] } = useConnections();
  const active = connections.find((c) => c.isActive);

  const [mode, setMode] = useState<Mode>({ kind: 'list' });
  const [selection, setSelection] = useState<{ entityId: string | null; formId: string | null }>({
    entityId: initialEntityId ?? null,
    formId: null,
  });

  const handleSelectionChange = useCallback(
    (sel: { entityId: string | null; formId: string | null }) => {
      setSelection((prev) =>
        prev.entityId === sel.entityId && prev.formId === sel.formId ? prev : sel,
      );
    },
    [],
  );

  if (!active) {
    return (
      <main className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 max-w-md text-center">
          <Badge variant="warn">Sin conexión activa</Badge>
          <Btn label="← Volver a Inicio" variant="primary" onClick={onGoToHome} />
        </div>
      </main>
    );
  }

  if (mode.kind === 'edit' || mode.kind === 'new') {
    return (
      <RuntimeEditPage
        connectionId={active.id}
        formId={mode.formId}
        pk={mode.kind === 'edit' ? mode.pk : null}
        onBackToList={() => setMode({ kind: 'list' })}
      />
    );
  }

  return (
    <RuntimeListPage
      initialEntityId={selection.entityId}
      initialFormId={selection.formId}
      onGoToHome={onGoToHome}
      onSelectionChange={handleSelectionChange}
      onNew={(formId) => setMode({ kind: 'new', formId })}
      onEdit={(formId, pk) => setMode({ kind: 'edit', formId, pk })}
    />
  );
}
