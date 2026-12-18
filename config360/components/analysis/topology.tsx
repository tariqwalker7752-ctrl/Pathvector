'use client';

import { useMemo, useState } from 'react';
import type { Finding, Network } from '@/engine/model';
import { TONE } from './severity';
import { buildDiagram, shortPort, type Node } from './topology-model';

const NEUTRAL = '#475569';
const ZOOMS = [1, 1.5, 2, 3];

/** Simple shapes, so the role reads without relying on colour. */
function Icon({ role }: { role: string }) {
  const line = { fill: 'none', stroke: '#cbd5e1', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (role === 'router') return <path {...line} d="M-9 0H9M0-9V9M-9 0l3-3M-9 0l3 3M9 0L6-3M9 0L6 3M0-9l-3 3M0-9l3 3M0 9l-3-3M0 9l3-3" />;
  if (role === 'switch' || role === 'l3-switch') return <path {...line} d="M-9-4H9M5-8l4 4-4 4M9 5H-9M-5 1l-4 4 4 4" />;
  if (role === 'firewall') return <path {...line} d="M-9-7H9V7H-9ZM-9 0H9M0-7V0M-4 0V7M4 0V7" />;
  if (role === 'server') return <path {...line} d="M-7-9H7V9H-7ZM-4-4H4M-4 1H4" />;
  if (role === 'wireless') return <path {...line} d="M-9-2a13 13 0 0 1 18 0M-5 2a7 7 0 0 1 10 0M0 7h.1" />;
  if (role === 'host') return <path {...line} d="M-9-7H9V4H-9ZM-4 8H4M0 4V8" />;
  return <circle {...line} r={6} />;
}

function describe(node: Node) {
  if (!node.analyzed) return `${node.name}: ${node.role}, no configuration analyzed`;
  return `${node.name}: ${node.role}, ${node.findings} findings${node.worst ? `, worst ${node.worst}` : ''}`;
}

export function Topology({
  network,
  findings,
  device,
  onDevice,
}: {
  network: Network;
  findings: Finding[];
  device: string | null;
  onDevice: (id: string | null) => void;
}) {
  const { nodes, edges, box } = useMemo(() => buildDiagram(network, findings), [network, findings]);
  const [hover, setHover] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const zoom = ZOOMS[level];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const focus = hover ?? device;

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-bright">Topology</h2>
        <p className="text-xs text-dim">Hover a device to see its ports. Select it to filter the findings.</p>
        <div className="ml-auto flex items-center gap-1" role="group" aria-label="Zoom">
          <button type="button" aria-label="Zoom out" disabled={level === 0} onClick={() => setLevel(level - 1)} className="size-7 rounded-md border border-border text-body disabled:opacity-35">
            −
          </button>
          <span className="w-12 text-center font-mono text-xs text-dim">{zoom * 100}%</span>
          <button type="button" aria-label="Zoom in" disabled={level === ZOOMS.length - 1} onClick={() => setLevel(level + 1)} className="size-7 rounded-md border border-border text-body disabled:opacity-35">
            +
          </button>
        </div>
      </div>
      <div className="mt-3 max-h-[34rem] overflow-auto rounded-card border border-border bg-surface">
        <svg
          viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
          // Zooming widens the drawing; the box around it scrolls.
          className={`mx-auto block min-w-[36rem] ${zoom === 1 ? 'max-h-[34rem]' : ''}`}
          style={{ width: `${zoom * 100}%` }}
          role="group"
          aria-label="Network diagram"
        >
          {edges.map((edge, i) => {
            const a = byId.get(edge.a.device)!;
            const b = byId.get(edge.b.device)!;
            const lit = focus === a.id || focus === b.id;
            return (
              <g key={i} opacity={focus && !lit ? 0.3 : 1}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={edge.worst ? TONE[edge.worst].hex : NEUTRAL} strokeWidth={lit ? 2.5 : 1.5}>
                  <title>{`${a.name} ${edge.a.interface} to ${b.name} ${edge.b.interface}`}</title>
                </line>
              </g>
            );
          })}
          {nodes.map((node) => {
            const selected = device === node.id;
            // Only devices with findings can filter the list.
            const selectable = node.findings > 0;
            const toggle = () => selectable && onDevice(selected ? null : node.id);
            return (
              <g
                key={node.id}
                transform={`translate(${node.x} ${node.y})`}
                role="button"
                tabIndex={0}
                aria-pressed={selected}
                aria-disabled={!selectable}
                aria-label={describe(node)}
                className={`group outline-none ${selectable ? 'cursor-pointer' : ''}`}
                onClick={toggle}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return;
                  e.preventDefault();
                  toggle();
                }}
                onMouseEnter={() => setHover(node.id)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(node.id)}
                onBlur={() => setHover(null)}
              >
                <title>{describe(node)}</title>
                <circle r={25} fill="none" strokeWidth={2} className={selected ? 'stroke-blue' : 'stroke-transparent group-focus-visible:stroke-bright'} />
                <circle
                  r={19}
                  fill="#1a2338"
                  stroke={node.worst ? TONE[node.worst].hex : NEUTRAL}
                  strokeWidth={2.5}
                  strokeDasharray={node.analyzed ? undefined : '4 3'}
                />
                <Icon role={node.role} />
                {node.findings > 0 && (
                  <g transform="translate(17 -15)">
                    <circle r={9} fill="#0a0e17" stroke={TONE[node.worst!].hex} />
                    <text y={3.5} textAnchor="middle" className="fill-bright text-[10px]">
                      {node.findings}
                    </text>
                  </g>
                )}
                <text y={34} textAnchor="middle" className="fill-body text-[12px]" stroke="#131a2a" strokeWidth={3} paintOrder="stroke">
                  {node.name}
                </text>
              </g>
            );
          })}
          {/* Port names are drawn last so that no device or name covers them. */}
          {edges
            .filter((edge) => focus === edge.a.device || focus === edge.b.device)
            .flatMap((edge, i) =>
              [
                [edge.a, edge.b],
                [edge.b, edge.a],
              ].map(([end, other]) => {
                const from = byId.get(end.device)!;
                const to = byId.get(other.device)!;
                const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
                const along = Math.min(58, length * 0.4) / length;
                return (
                  <text
                    key={`${i}-${end.device}`}
                    x={from.x + (to.x - from.x) * along}
                    y={from.y + (to.y - from.y) * along}
                    textAnchor="middle"
                    className="pointer-events-none fill-bright font-mono text-[10px]"
                    stroke="#131a2a"
                    strokeWidth={3}
                    paintOrder="stroke"
                  >
                    {shortPort(end.interface)}
                  </text>
                );
              }),
            )}
        </svg>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-dim">
        <li>Ring colour: worst finding</li>
        {(['critical', 'high', 'medium', 'low', 'info'] as const).map((s) => (
          <li key={s} className="flex items-center gap-1 capitalize">
            <span className={`size-2 rounded-full ${TONE[s].dot}`} />
            {s}
          </li>
        ))}
        <li>Dashed: no configuration to analyze</li>
      </ul>
    </section>
  );
}
