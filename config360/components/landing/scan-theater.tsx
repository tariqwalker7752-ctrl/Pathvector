'use client';

/**
 * Scan Theater: the sample network, rendered with every finding already visible,
 * with a cyan sweep continuously washing over it and pulsing each affected node.
 * No-JS and reduced-motion get the same information; motion is pure flourish.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import type { ScanData, Beat } from './scan-data';
import type { Severity } from '@/engine/model';

const ROLE_ICON: Record<string, string> = {
  router: 'M4 10 h16 M4 14 h16 M8 6 l-4 4 l4 4 M16 6 l4 4 l-4 4',
  switch: 'M3 8 h18 v8 H3z M7 12 h2 M11 12 h2 M15 12 h2',
  'multilayer-switch': 'M3 8 h18 v8 H3z M6 11 l3 2 M15 11 l3 2',
  host: 'M4 5 h16 v10 H4z M9 19 h6 M12 15 v4',
  server: 'M5 4 h14 v6 H5z M5 14 h14 v6 H5z M8 7 h.01 M8 17 h.01',
  firewall: 'M4 4 h16 v16 H4z M4 10 h16 M4 15 h16 M9 4 v16 M15 4 v16',
  unknown: 'M12 4 a8 8 0 1 0 0.01 0',
};

const SEV_HEX: Record<Severity, string> = {
  critical: 'var(--crit)', high: 'var(--high)', medium: 'var(--med)', low: 'var(--low)', info: 'var(--info)',
};
/** Text-safe severity colour that passes 4.5:1 on inset/surface. */
const SEV_TEXT: Record<Severity, string> = {
  critical: 'var(--crit-text)', high: 'var(--high-text)', medium: 'var(--med-text)', low: 'var(--low-text)', info: 'var(--info-text)',
};

const SEV_ORDER: Severity[] = ['critical', 'high', 'medium', 'low', 'info'];

export function ScanTheater({ data }: { data: ScanData }) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Beat | null>(() => {
    // Pick the worst device for the initial highlight.
    const copy = data.beats.filter((b) => b.worst).slice();
    copy.sort((a, b) => SEV_ORDER.indexOf(a.worst!) - SEV_ORDER.indexOf(b.worst!));
    return copy[0] ?? data.beats[0] ?? null;
  });

  const W = Math.max(data.box.width, 800);
  const H = Math.max(data.box.height, 440);

  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      // The sweep bar washes across, over and over.
      gsap.set('[data-sweep]', { x: -60 });
      gsap.to('[data-sweep]', {
        x: W + 60,
        duration: 6,
        ease: 'none',
        repeat: -1,
        repeatDelay: 1,
      });
      // Each affected device pings in sequence, independent of the sweep.
      gsap.utils.toArray<SVGCircleElement>('[data-ping]').forEach((ring, i) => {
        gsap.fromTo(ring,
          { attr: { r: 22 }, autoAlpha: 0.9 },
          { attr: { r: 44 }, autoAlpha: 0, duration: 1.6, ease: 'power1.out', repeat: -1, repeatDelay: 1.4, delay: i * 0.25 },
        );
      });
      // Count up the posture indexes once on mount.
      gsap.from('[data-counter-health]', { innerText: 0, duration: 0.9, snap: { innerText: 1 }, ease: 'power2.out' });
      gsap.from('[data-counter-security]', { innerText: 0, duration: 0.9, snap: { innerText: 1 }, ease: 'power2.out', delay: 0.15 });
    });
    return () => media.revert();
  }, [W]);

  return (
    <div ref={root} className="relative">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="relative overflow-hidden rounded-xl border bg-inset">
          <div className="flex items-center justify-between border-b px-4 py-2 font-mono text-xs text-muted">
            <span>SCAN · sample-network.pkt · {data.beats.length} devices</span>
            <span className="flex items-center gap-2">
              <span className="relative flex size-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-cyan" />
              </span>
              live
            </span>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="A scan running across the sample network">
            <defs>
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="var(--edge)" strokeWidth="0.5" />
              </pattern>
              <linearGradient id="sweepGrad" x1="0" x2="1">
                <stop offset="0" stopColor="var(--cyan)" stopOpacity="0" />
                <stop offset="0.5" stopColor="var(--cyan)" stopOpacity="0.55" />
                <stop offset="1" stopColor="var(--cyan)" stopOpacity="0" />
              </linearGradient>
              <filter id="glow"><feGaussianBlur stdDeviation="4" /></filter>
            </defs>
            <rect width={W} height={H} fill="url(#grid)" opacity="0.4" />

            {data.edges.map((e, i) => (
              <line key={i} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke="var(--edge)" strokeWidth="1.6" opacity="0.7" />
            ))}

            <g data-sweep>
              <rect x="-30" y="0" width="60" height={H} fill="url(#sweepGrad)" filter="url(#glow)" />
              <line x1="0" y1="0" x2="0" y2={H} stroke="var(--cyan)" strokeWidth="1.2" opacity="0.85" />
            </g>

            {data.beats.map((b) => (
              <g key={b.nodeId} transform={`translate(${b.x} ${b.y})`} onMouseEnter={() => setActive(b)} className="cursor-pointer">
                {b.worst && <circle data-ping cx="0" cy="0" r="22" fill="none" stroke={SEV_HEX[b.worst]} strokeWidth="1.5" />}
                <circle r="22" fill="var(--canvas)" stroke={b.worst ? SEV_HEX[b.worst] : 'var(--edge)'} strokeWidth="2" />
                <g transform="translate(-12 -12)" stroke="var(--head)" strokeWidth="1.6" fill="none" strokeLinecap="round">
                  <path d={ROLE_ICON[b.role] ?? ROLE_ICON.unknown} />
                </g>
                {b.findingCount > 0 && (
                  <g transform="translate(16 -16)">
                    <circle r="10" fill={b.worst ? SEV_HEX[b.worst] : 'var(--muted)'} />
                    <text y="3.5" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--canvas)">{b.findingCount}</text>
                  </g>
                )}
                <text y="42" textAnchor="middle" fontSize="11" fill="var(--copy)" className="font-mono">{b.name}</text>
                {active?.nodeId === b.nodeId && <circle r="30" fill="none" stroke="var(--cyan)" strokeWidth="1" opacity="0.6" strokeDasharray="4 3" />}
              </g>
            ))}
          </svg>

          <div className="grid grid-cols-2 gap-px border-t bg-edge">
            <div className="bg-inset px-4 py-3">
              <div className="overline-label">Health</div>
              <div className="font-mono text-3xl font-bold text-head"><span data-counter-health>{data.health}</span><span className="text-sm text-muted"> / 100</span></div>
            </div>
            <div className="bg-inset px-4 py-3">
              <div className="overline-label">Security</div>
              <div className="font-mono text-3xl font-bold text-head"><span data-counter-security>{data.security}</span><span className="text-sm text-muted"> / 100</span></div>
            </div>
          </div>
        </div>

        <div className="flex flex-col overflow-hidden rounded-xl border bg-inset">
          <div className="flex items-center justify-between border-b px-4 py-2 font-mono text-xs text-muted">
            <span>FINDINGS · ranked</span>
            <span className="flex items-center gap-3">
              {SEV_ORDER.map((s) =>
                data.totals[s] ? (
                  <span key={s} className="flex items-center gap-1">
                    <span className="size-2 rounded-full" style={{ background: SEV_HEX[s] }} />
                    <span className="text-head">{data.totals[s]}</span>
                  </span>
                ) : null,
              )}
            </span>
          </div>
          <ul className="flex flex-col divide-y">
            {data.beats.filter((b) => b.topFinding).sort((a, b) => SEV_ORDER.indexOf(a.topFinding!.severity) - SEV_ORDER.indexOf(b.topFinding!.severity)).map((b) => (
              <li
                key={b.nodeId}
                onMouseEnter={() => setActive(b)}
                className={`cursor-pointer px-4 py-3 transition-colors ${active?.nodeId === b.nodeId ? 'bg-surface' : 'hover:bg-surface/60'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-muted">{b.name}</span>
                  <span className="rounded-full border px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide" style={{ color: SEV_TEXT[b.topFinding!.severity], borderColor: SEV_HEX[b.topFinding!.severity] }}>
                    {b.topFinding!.severity}
                  </span>
                </div>
                <p className="mt-1 text-sm font-semibold text-head">{b.topFinding!.title}</p>
                {b.topFinding!.evidence && (
                  <p className="mt-1 truncate font-mono text-xs text-muted">{b.topFinding!.evidence}</p>
                )}
                {b.findingCount > 1 && <p className="mt-1 text-[0.7rem] text-muted">+{b.findingCount - 1} more on this device</p>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
