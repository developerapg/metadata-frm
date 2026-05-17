import { useEffect, useState } from 'react';
import { Modal } from '../../components/Modal';
import { Inp } from '../../components/Inp';
import { Btn } from '../../components/Btn';
import { Badge } from '../../components/Badge';
import { useTestConnection } from '../../api/connections';
import type { ConnectionDto, ConnectionInputDto } from '../../types/connection';

interface Props {
  open: boolean;
  initial: ConnectionDto | null;
  onClose: () => void;
  onSubmit: (input: ConnectionInputDto) => Promise<void> | void;
  onDelete?: (id: number) => Promise<void> | void;
  submitting?: boolean;
}

const EMPTY: ConnectionInputDto = {
  name: '',
  host: '',
  port: 5432,
  database: '',
  schema: 'public',
  username: '',
  password: '',
};

export function ConnectionModal({ open, initial, onClose, onSubmit, onDelete, submitting }: Props) {
  const isEdit = initial !== null;
  const [form, setForm] = useState<ConnectionInputDto>(EMPTY);
  const test = useTestConnection();

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setForm({
        name: initial.name,
        host: initial.host,
        port: initial.port,
        database: initial.database,
        schema: initial.schema,
        username: initial.username,
        password: '',
      });
    } else {
      setForm(EMPTY);
    }
    test.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial?.id]);

  const set = <K extends keyof ConnectionInputDto>(k: K, v: ConnectionInputDto[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const canSubmit =
    !!form.name &&
    !!form.host &&
    !!form.port &&
    !!form.database &&
    !!form.schema &&
    !!form.username &&
    (isEdit || !!form.password);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Editar conexión · ${initial?.name}` : 'Nueva conexión'}
      width={560}
      footer={
        <>
          <div>
            {isEdit && onDelete && (
              <Btn
                label="Eliminar"
                variant="danger"
                size="md"
                onClick={() => onDelete(initial!.id)}
                icon="trash"
              />
            )}
          </div>
          <div className="flex gap-2">
            <Btn label="Cancelar" variant="ghost" onClick={onClose} />
            <Btn
              label={isEdit ? 'Guardar' : 'Crear conexión'}
              variant="primary"
              disabled={!canSubmit || submitting}
              onClick={() => onSubmit(form)}
            />
          </div>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Inp
          label="Nombre del proyecto"
          required
          value={form.name}
          onChange={(e) => set('name', e.target.value)}
          placeholder="shop-prod"
        />
        <Inp
          label="Host"
          required
          value={form.host}
          onChange={(e) => set('host', e.target.value)}
          placeholder="db.example.com"
        />
        <Inp
          label="Puerto"
          required
          type="number"
          value={form.port}
          onChange={(e) => set('port', Number(e.target.value))}
        />
        <Inp
          label="Base de datos"
          required
          value={form.database}
          onChange={(e) => set('database', e.target.value)}
        />
        <Inp
          label="Schema"
          required
          value={form.schema}
          onChange={(e) => set('schema', e.target.value)}
          placeholder="public"
        />
        <Inp
          label="Usuario"
          required
          value={form.username}
          onChange={(e) => set('username', e.target.value)}
        />
        <Inp
          label={isEdit ? 'Contraseña (dejar vacío para mantener)' : 'Contraseña'}
          required={!isEdit}
          type="password"
          value={form.password ?? ''}
          onChange={(e) => set('password', e.target.value)}
          className="col-span-2"
        />
      </div>

      <div className="mt-5 flex items-center gap-3">
        <Btn
          label={test.isPending ? 'Probando…' : 'Probar conexión'}
          icon="check"
          variant="subtle"
          disabled={!canSubmit || test.isPending}
          onClick={() =>
            test.mutate(isEdit && !form.password ? { id: initial!.id } : form)
          }
        />
        {test.data?.ok && <Badge variant="success">✓ Conectado</Badge>}
        {test.data && !test.data.ok && (
          <Badge variant="error">✗ {test.data.error ?? 'Falló'}</Badge>
        )}
        {test.error instanceof Error && <Badge variant="error">✗ {test.error.message}</Badge>}
      </div>
    </Modal>
  );
}
