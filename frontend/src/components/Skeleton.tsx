interface Props {
  className?: string;
}

export function Skeleton({ className = '' }: Props) {
  return <div className={`animate-pulse bg-bg3 rounded-[4px] ${className}`} aria-hidden />;
}
