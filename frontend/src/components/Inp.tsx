import type { ComponentPropsWithoutRef, ReactNode } from 'react';

interface InpProps extends Omit<ComponentPropsWithoutRef<'input'>, 'size'> {
  label?: ReactNode;
  required?: boolean;
  mono?: boolean;
  hint?: ReactNode;
  error?: ReactNode;
}

export function Inp({ label, required, mono, hint, error, className, ...rest }: InpProps) {
  return (
    <label className="flex flex-col gap-1">
      {label && (
        <span className="text-[11px] uppercase tracking-[0.07em] text-t3 font-medium">
          {label}
          {required && <span className="text-err ml-0.5">*</span>}
        </span>
      )}
      <input
        {...rest}
        className={`border border-border rounded-[4px] bg-bg3 px-2.5 py-1.5 text-[13px] text-t1 placeholder:text-t3/60 focus:outline-none focus:border-accent ${mono ? 'font-mono' : ''} ${error ? 'border-err' : ''} ${className ?? ''}`}
      />
      {hint && !error && <span className="text-[11px] text-t3">{hint}</span>}
      {error && <span className="text-[11px] text-err">{error}</span>}
    </label>
  );
}
