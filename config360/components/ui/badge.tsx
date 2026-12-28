import type { ComponentProps } from 'react';
import { cn } from 'cn';

export function Badge({ className, ...props }: ComponentProps<'span'>) {
  return <span className={cn('inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-xs text-muted', className)} {...props} />;
}
