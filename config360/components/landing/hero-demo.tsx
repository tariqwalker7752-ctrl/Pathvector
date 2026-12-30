'use client';

import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { SeverityPill } from '@/components/ui/severity-pill';
import type { Severity } from '@/engine/model';

interface Props {
  lines: string[];
  flagged: number;
  severity: Severity;
  title: string;
  description: string;
  fix: string[];
}

/** A config line resolving into a finding and its fix. The finished state is the markup; motion only replays how it got there. */
export function HeroDemo({ lines, flagged, severity, title, description, fix }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);

  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add(
      '(prefers-reduced-motion: no-preference)',
      () => {
        timeline.current = gsap
          .timeline({ defaults: { ease: 'power2.out' } })
          .from('[data-line]', { autoAlpha: 0, x: -8, duration: 0.25, stagger: 0.28 })
          .fromTo('[data-scan]', { yPercent: 0, autoAlpha: 1 }, { yPercent: lines.length * 100 - 100, duration: 0.8, ease: 'none' }, '+=0.1')
          .to('[data-scan]', { yPercent: flagged * 100, duration: 0.35 })
          .to('[data-scan]', { autoAlpha: 0, duration: 0.2 })
          .from('[data-flag]', { scaleX: 0, transformOrigin: 'left', duration: 0.35 }, '<')
          // The verdict keeps its space while hidden, so nothing below moves.
          .from('[data-verdict] > *', { autoAlpha: 0, y: 10, duration: 0.35, stagger: 0.18 }, '+=0.1');
      },
      root,
    );
    return () => media.revert();
  }, [lines.length, flagged]);

  return (
    <div ref={root}>
      <div className="overflow-hidden rounded-lg border bg-inset">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3 font-mono text-xs text-muted">
          <span>Switch · running-config</span>
          <button type="button" className="-my-2 rounded-md px-2 py-2 text-link underline underline-offset-4 transition-colors hover:bg-surface motion-reduce:hidden" onClick={() => timeline.current?.restart()}>
            Replay
          </button>
        </div>
        <div className="relative py-3 font-mono text-[0.8125rem] leading-7 text-head">
          <div data-scan aria-hidden className="invisible absolute inset-x-0 top-3 h-7 border-y border-accent-shape" />
          {lines.map((line, i) => (
            <div key={line} data-line className="relative px-4">
              {i === flagged && <span data-flag aria-hidden className="absolute inset-0 border-l-2 border-crit bg-surface" />}
              <span className="relative whitespace-pre">
                <span className="mr-4 text-muted select-none">{i + 1}</span>
                {line}
              </span>
            </div>
          ))}
        </div>
        <div data-verdict className="space-y-3 border-t p-4">
          <p className="flex flex-wrap items-center gap-3">
            <SeverityPill severity={severity} />
            <span className="font-semibold text-head">{title}</span>
          </p>
          <p>{description}</p>
          <div className="rounded-md border px-3 py-2 font-mono text-[0.8125rem] text-head">
            <span className="mb-1 block font-sans text-xs text-muted">Suggested fix</span>
            {fix.map((command) => (
              <span key={command} className="block">
                {command.trim()}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
