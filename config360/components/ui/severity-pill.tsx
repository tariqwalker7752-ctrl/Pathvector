import type { Severity } from '@/engine/model';

export const SEVERITY_STYLE: Record<Severity, { pill: string; dot: string; color: string }> = {
  critical: { pill: 'border-crit text-crit-text', dot: 'bg-crit', color: 'var(--crit)' },
  high: { pill: 'border-high text-high-text', dot: 'bg-high', color: 'var(--high)' },
  medium: { pill: 'border-med text-med-text', dot: 'bg-med', color: 'var(--med)' },
  low: { pill: 'border-low text-low-text', dot: 'bg-low', color: 'var(--low)' },
  info: { pill: 'border-info text-info-text', dot: 'bg-info', color: 'var(--info)' },
};

export const PILL = 'inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-semibold capitalize';

export function SeverityDot({ severity }: { severity: Severity }) {
  return <span aria-hidden className={`size-[7px] shrink-0 rounded-full ${SEVERITY_STYLE[severity].dot}`} />;
}

export function SeverityPill({ severity, className = '' }: { severity: Severity; className?: string }) {
  return (
    <span className={`${PILL} ${SEVERITY_STYLE[severity].pill} ${className}`}>
      <SeverityDot severity={severity} />
      {severity}
    </span>
  );
}
