import type { ReactNode } from 'react';

/**
 * Tabla del design system (design guide §Tabla):
 *   - header uppercase 11px, tracking 0.07em, t3
 *   - rows con alternating background, min-height 38px, padding 8px 20px
 */

export interface TableColumn<T> {
  key: string;
  header: ReactNode;
  width?: string;
  align?: 'left' | 'right' | 'center';
  cell: (row: T) => ReactNode;
}

interface TableProps<T> {
  columns: TableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  empty?: ReactNode;
}

export function Table<T>({ columns, rows, rowKey, empty }: TableProps<T>) {
  return (
    <div className="w-full text-[13px]">
      <div className="flex border-b border-border bg-bg2 px-5 py-2">
        {columns.map((c) => (
          <div
            key={c.key}
            style={{ width: c.width ?? 'auto', flex: c.width ? '0 0 auto' : '1 1 0%' }}
            className={`text-[11px] uppercase tracking-[0.07em] text-t3 font-medium ${c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : 'text-left'}`}
          >
            {c.header}
          </div>
        ))}
      </div>
      {rows.length === 0 ? (
        <div className="px-5 py-6 text-t3 text-[13px]">{empty ?? 'Sin datos'}</div>
      ) : (
        rows.map((r, i) => (
          <div
            key={rowKey(r)}
            className={`flex items-center px-5 py-2 min-h-[38px] border-b border-border/60 hover:bg-bg2 ${i % 2 === 1 ? 'bg-bg2/40' : ''}`}
          >
            {columns.map((c) => (
              <div
                key={c.key}
                style={{ width: c.width ?? 'auto', flex: c.width ? '0 0 auto' : '1 1 0%' }}
                className={`text-t2 ${c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : 'text-left'}`}
              >
                {c.cell(r)}
              </div>
            ))}
          </div>
        ))
      )}
    </div>
  );
}
