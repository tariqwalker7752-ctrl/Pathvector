'use client';

/**
 * One real finding per rule group, each shown as a "card" where the IOS line
 * of evidence physically transforms into the fix suggestion.
 */
import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { RULES } from '@/engine/rules';
import type { RuleGroup, Severity } from '@/engine/model';
import type { ScanData } from './scan-data';

const SEV_HEX: Record<Severity, string> = {
  critical: 'var(--crit)', high: 'var(--high)', medium: 'var(--med)', low: 'var(--low)', info: 'var(--info)',
};
const SEV_TEXT: Record<Severity, string> = {
  critical: 'var(--crit-text)', high: 'var(--high-text)', medium: 'var(--med-text)', low: 'var(--low-text)', info: 'var(--info-text)',
};

export function CategoryReel({ data, groups }: { data: ScanData; groups: { key: RuleGroup; name: string; covers: string }[] }) {
  const root = useRef<HTMLDivElement>(null);

  const cards = groups.map((g) => {
    const source = data.byGroup[g.key];
    const finding = source
      ? { id: source.id, severity: source.severity as Severity, title: source.title, evidence: source.evidenceLines[0]?.text?.trim() ?? '', fix: source.fixCommands[0]?.trim() ?? '' }
      : null;
    const groupRules = RULES.filter((r) => r.id.startsWith(g.key)).length;
    return { ...g, finding, groupRules };
  });

  useLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.utils.toArray<HTMLElement>('[data-reel-card]').forEach((card) => {
        gsap.from(card, {
          autoAlpha: 0, y: 32, duration: 0.6, ease: 'power3.out',
          immediateRender: false,
          scrollTrigger: { trigger: card, start: 'top 90%', once: true },
        });
      });
    });
    return () => media.revert();
  }, []);

  return (
    <div ref={root} className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {cards.map(({ key, name, covers, finding, groupRules }) => (
        <article key={key} data-reel-card className="group relative flex flex-col overflow-hidden rounded-xl border bg-inset p-5 transition-colors hover:border-accent-shape">
          <div className="flex items-baseline justify-between">
            <span className="overline-label text-cyan">{key}</span>
            <span className="font-mono text-xs text-muted">{groupRules} checks</span>
          </div>
          <h3 className="mt-2 text-h3 text-head">{name}</h3>
          <p className="mt-1 text-sm">{covers}</p>
          {finding && (
            <div className="mt-5 flex-1">
              <div className="flex items-center gap-2 text-xs">
                <span className="rounded-full border px-2 py-0.5 font-bold uppercase tracking-wide" style={{ color: SEV_TEXT[finding.severity], borderColor: SEV_HEX[finding.severity] }}>{finding.severity}</span>
                <span className="font-mono text-muted">{finding.id}</span>
              </div>
              <p className="mt-2 text-sm font-semibold text-head">{finding.title}</p>
              {finding.evidence && (
                <pre data-evidence className="mt-2 overflow-hidden rounded-md border bg-canvas p-2 font-mono text-[0.72rem] leading-5 text-muted"><code className="block truncate">{finding.evidence}</code></pre>
              )}
              {finding.fix && (
                <div className="mt-2">
                  <div className="overline-label mb-1 text-[0.6rem]">Suggested fix</div>
                  <pre className="overflow-hidden rounded-md border border-cyan/40 bg-canvas p-2 font-mono text-[0.72rem] leading-5 text-head"><code className="block truncate">{finding.fix}</code></pre>
                </div>
              )}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
