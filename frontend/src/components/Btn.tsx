import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

export type BtnVariant = 'primary' | 'ghost' | 'subtle' | 'danger' | 'link';
export type BtnSize = 'sm' | 'md' | 'lg';

interface BtnProps extends Omit<ComponentPropsWithoutRef<'button'>, 'children'> {
  label?: ReactNode;
  icon?: IconName;
  variant?: BtnVariant;
  size?: BtnSize;
}

const VARIANT: Record<BtnVariant, string> = {
  primary: 'bg-accent text-white border-transparent hover:brightness-110',
  ghost: 'bg-transparent text-t2 border-border hover:bg-bg4 hover:text-t1',
  subtle: 'bg-bg4 text-t1 border-border hover:bg-bg3',
  danger: 'bg-err-dim text-err border border-err/30 hover:bg-err/20',
  link: 'bg-transparent text-accent border-transparent hover:underline',
};

const SIZE: Record<BtnSize, string> = {
  sm: 'text-[11px] py-[3px] px-2 gap-1',
  md: 'text-[13px] py-[5px] px-3 gap-1.5',
  lg: 'text-[14px] py-[8px] px-4 gap-2',
};

const ICON_SIZE: Record<BtnSize, number> = { sm: 11, md: 13, lg: 14 };

export function Btn({ label, icon, variant = 'ghost', size = 'md', className, ...rest }: BtnProps) {
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex items-center rounded-[4px] border font-medium whitespace-nowrap select-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT[variant]} ${SIZE[size]} ${className ?? ''}`}
    >
      {icon && <Icon name={icon} size={ICON_SIZE[size]} />}
      {label && <span>{label}</span>}
    </button>
  );
}
