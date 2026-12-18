import type { Severity } from '@/engine/model';

export const TONE: Record<Severity, { chip: string; dot: string; hex: string }> = {
  critical: { chip: 'border-red/50 bg-red/15 text-red', dot: 'bg-red', hex: '#f87171' },
  high: { chip: 'border-orange/40 bg-orange/10 text-orange', dot: 'bg-orange', hex: '#fb923c' },
  medium: { chip: 'border-amber/40 bg-amber/10 text-amber', dot: 'bg-amber', hex: '#fbbf24' },
  low: { chip: 'border-blue/40 bg-blue/10 text-blue', dot: 'bg-blue', hex: '#38bdf8' },
  info: { chip: 'border-border bg-elevated text-dim', dot: 'bg-dim', hex: '#8b9ab3' },
};

export const scoreTone = (value: number) => (value >= 75 ? 'text-green' : value >= 50 ? 'text-amber' : 'text-red');
export const barTone = (value: number) => (value >= 75 ? 'bg-green' : value >= 50 ? 'bg-amber' : 'bg-red');
