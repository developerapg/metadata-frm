import { useState } from 'react';
import { Modal } from '../../components/Modal';
import { Btn } from '../../components/Btn';
import { Badge } from '../../components/Badge';
import { useFormsByEntity, useDeleteForm } from '../../api/forms';

interface Props {
  open: boolean;
  onClose: () => void;
  connectionId: number;
  entityId: string;
  entityName: string;
  /** Form actualmente abierto en el designer. Si está entre los borrados, el padre debe limpiar. */
  currentFormId: string | null;
  onAfterDelete: (deletedIds: Set<string>) => void;
}

export function ManageFormsModal({
  open,
  onClose,
  connectionId,
  entityId,
  entityName,
  currentFormId,
  onAfterDelete,
}: Props) {
  const formsQuery = useFormsByEntity(connectionId, entityId);
  const deleteMut = useDeleteForm();

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const forms = formsQuery.data ?? [];
  const allSelected = forms.length > 0 && selected.size === forms.length;
  const someSelected = selected.size > 0;

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(forms.map((f) => f.id)));
  };

  const reset = () => {
    setSelected(new Set());
    setConfirming(false);
    setError(null);
  };

  const handleClose = () => {
    if (busy) return;
    reset();
    onClose();
  };

  const doDelete = async () => {
    setBusy(true);
    setError(null);
    const ids = Array.from(selected);
    const deleted = new Set<string>();
    try {
      for (const id of ids) {
        await deleteMut.mutateAsync({ connectionId, formId: id });
        deleted.add(id);
      }
      onAfterDelete(deleted);
      reset();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar');
      if (deleted.size > 0) onAfterDelete(deleted);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={
        <span>
          Gestionar formularios <span className="text-t3 font-normal">· {entityName}</span>
        </span>
      }
      width={560}
      footer={
        <>
          <Btn label="Cerrar" variant="ghost" size="sm" onClick={handleClose} disabled={busy} />
          {confirming ? (
            <div className="flex items-center gap-2">
              <Btn
                label="Volver"
                variant="ghost"
                size="sm"
                onClick={() => setConfirming(false)}
                disabled={busy}
              />
              <Btn
                label={busy ? 'Eliminando…' : `Confirmar eliminar (${selected.size})`}
                variant="danger"
                size="sm"
                onClick={doDelete}
                disabled={busy}
              />
            </div>
          ) : (
            <Btn
              label={`Eliminar seleccionados (${selected.size})`}
              variant="danger"
              size="sm"
              disabled={!someSelected || busy}
              onClick={() => setConfirming(true)}
            />
          )}
        </>
      }
    >
      {formsQuery.isLoading ? (
        <p className="text-[13px] text-t3">Cargando formularios…</p>
      ) : forms.length === 0 ? (
        <p className="text-[13px] text-t3">No hay formularios para esta entidad.</p>
      ) : (
        <div className="flex flex-col">
          <label className="flex items-center gap-2 text-[12px] text-t2 py-2 border-b border-border select-none cursor-pointer">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleAll}
              className="accent-[var(--accent)]"
              disabled={busy}
            />
            <span className="font-medium">Seleccionar todos ({forms.length})</span>
          </label>

          <ul className="flex flex-col max-h-[420px] overflow-y-auto">
            {forms.map((f) => {
              const isCurrent = f.id === currentFormId;
              return (
                <li
                  key={f.id}
                  className="flex items-center gap-2 py-2 border-b border-border last:border-b-0"
                >
                  <input
                    type="checkbox"
                    checked={selected.has(f.id)}
                    onChange={() => toggle(f.id)}
                    className="accent-[var(--accent)]"
                    disabled={busy}
                    aria-label={`Seleccionar ${f.name}`}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] text-t1 font-medium truncate">{f.name}</span>
                      {isCurrent && <Badge variant="accent">Abierto</Badge>}
                    </div>
                    <span className="text-[11px] text-t3">
                      v{f.version} · {f.fieldCount} {f.fieldCount === 1 ? 'campo' : 'campos'}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>

          {confirming && (
            <p className="text-[12px] text-warn mt-3">
              Se eliminarán {selected.size} {selected.size === 1 ? 'formulario' : 'formularios'} de
              forma permanente. Esta acción no se puede deshacer.
            </p>
          )}

          {error && <p className="text-[12px] text-err mt-3">{error}</p>}
        </div>
      )}
    </Modal>
  );
}
