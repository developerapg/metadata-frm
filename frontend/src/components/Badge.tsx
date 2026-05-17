import type { ReactNode } from 'react';

export type BadgeVariant = 'success' | 'warn' | 'error' | 'neutral' | 'accent';

const STYLE: Record<BadgeVariant, string> = {
  success: 'bg-success-dim text-success',
  warn: 'bg-warn-dim text-warn',
  error: 'bg-err-dim text-err',
  neutral: 'bg-bg4 text-t2',
  accent: 'bg-accent-dim text-accent',
};

export function Badge({
  children,
  variant = 'neutral',
  className,
}: {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-medium rounded-[3px] px-2 py-px ${STYLE[variant]} ${className ?? ''}`}
    >
      {children}
    </span>
  );
}

export function Dot({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-block w-2 h-2 rounded-full ${active ? 'bg-success' : 'bg-t3'}`}
      aria-hidden
    />
  );
}

export function Tag({
  children,
  accent = false,
  className,
}: {
  children: ReactNode;
  accent?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center font-mono text-[11px] rounded-[3px] px-1.5 py-px border ${accent ? 'bg-accent-dim text-accent border-accent/30' : 'bg-bg4 text-t2 border-border'} ${className ?? ''}`}
    >
      {children}
    </span>
  );
}
