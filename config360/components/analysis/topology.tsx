'use client';

import { useMemo, useState } from 'react';
import { SEVERITIES } from '@/engine/report/group';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SEVERITY_STYLE, SeverityDot, SeverityPill } from '@/components/ui/severity-pill';
import { buildDiagram, shortPort, type Node } from './topology-model';
import type { Workbench } from './workbench';
import { matches, rows } from './workbench-model';

const NEUTRAL = 'var(--info)';
const ZOOMS = [1, 1.5, 2, 3];

/** Simple shapes, so the role reads without relying on colour. */
function Icon({ role }: { role: string }) {
  const line = { fill: 'none', stroke: 'var(--head)', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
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

/** The map itself. Severity, score and category filters decide the ring colours. */
export function Diagram({
  bench,
  onSelect,
  zoom = 1,
  compact = false,
}: {
  bench: Workbench;
  onSelect: (id: string | null) => void;
  zoom?: number;
  compact?: boolean;
}) {
  const { analysis, items, filter } = bench;
  const { nodes, edges, box } = useMemo(() => {
    const shown = items.filter((i) => matches(i.finding, { ...filter, device: null })).map((i) => i.finding);
    return buildDiagram(analysis.network, shown);
  }, [analysis, items, filter]);
  const [hover, setHover] = useState<string | null>(null);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const device = filter.device;
  const focus = hover ?? (compact ? null : device);

  return (
    <div className="h-full w-full overflow-auto">
        <svg
          viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
          // At 1 the whole map fits its box; zooming makes it bigger than the box, which then scrolls.
          className="block"
          style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}
          role="group"
          aria-label="Network diagram"
        >
          {edges.map((edge, i) => {
            const a = byId.get(edge.a.device)!;
            const b = byId.get(edge.b.device)!;
            const lit = focus === a.id || focus === b.id;
            return (
              <g key={i} opacity={focus && !lit ? 0.3 : 1}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={edge.worst ? SEVERITY_STYLE[edge.worst].color : NEUTRAL} strokeWidth={lit ? 2.5 : 1.5}>
                  <title>{`${a.name} ${edge.a.interface} to ${b.name} ${edge.b.interface}`}</title>
                </line>
              </g>
            );
          })}
          {nodes.map((node) => {
            const selected = device === node.id;
            const toggle = () => onSelect(selected ? null : node.id);
            return (
              <g
                key={node.id}
                transform={`translate(${node.x} ${node.y})`}
                role="button"
                tabIndex={0}
                aria-pressed={selected}
                aria-label={describe(node)}
                className="group cursor-pointer outline-none"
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
                <circle r={25} fill="none" strokeWidth={2} className={selected ? 'stroke-accent-shape' : 'stroke-transparent group-focus-visible:stroke-accent-shape'} />
                <circle
                  r={19}
                  fill="var(--surface)"
                  stroke={node.worst ? SEVERITY_STYLE[node.worst].color : NEUTRAL}
                  strokeWidth={2.5}
                  strokeDasharray={node.analyzed ? undefined : '4 3'}
                />
                <Icon role={node.role} />
                {node.findings > 0 && (
                  <g transform="translate(17 -15)">
                    <circle r={9} fill="var(--canvas)" stroke={SEVERITY_STYLE[node.worst!].color} />
                    <text y={3.5} textAnchor="middle" className="fill-head text-[10px]">
                      {node.findings}
                    </text>
                  </g>
                )}
                <text y={34} textAnchor="middle" className="fill-copy text-[12px]" stroke="var(--inset)" strokeWidth={3} paintOrder="stroke">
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
                    className="pointer-events-none fill-head font-mono text-[10px]"
                    stroke="var(--inset)"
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
  );
}

function DevicePanel({ bench }: { bench: Workbench }) {
  const { analysis, items, filter, setFilter, go, setOpenRule } = bench;
  const device = analysis.network.devices.find((d) => d.id === filter.device);
  if (!device) {
    return <p className="text-muted">Select a device on the map to see its findings.</p>;
  }
  const found = rows(
    items.filter((i) => matches(i.finding, filter)),
    'severity',
  );
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-h3 break-all text-head">{device.name}</h3>
          <p className="font-mono text-xs text-muted">
            {[device.role, device.model].filter(Boolean).join(' · ')}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setFilter({ device: null })}>
          Close
        </Button>
      </div>
      {!device.hasConfig ? (
        <p className="mt-3">This device has no configuration to analyze.</p>
      ) : found.length === 0 ? (
        <p className="mt-3">No findings match on this device.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {found.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => {
                  setOpenRule(row.id);
                  go('findings');
                }}
                className="w-full rounded-md border bg-canvas px-3 py-2 text-left transition-colors hover:border-accent-shape"
              >
                <SeverityPill severity={row.severity} />
                <span className="mt-1 block font-medium text-head">{row.title}</span>
                <span className="font-mono text-xs text-muted">{row.id}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function TopologyView({ bench }: { bench: Workbench }) {
  const { filter, setFilter } = bench;
  const [level, setLevel] = useState(0);
  const zoom = ZOOMS[level];

  return (
    <div className="flex h-full min-h-[32rem] flex-col gap-3 lg:min-h-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="text-h2 text-head">Topology</h2>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filter the map by severity">
          {SEVERITIES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={filter.severity === s}
              onClick={() => setFilter({ severity: filter.severity === s ? null : s })}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs capitalize ${filter.severity === s ? 'border-accent-shape text-head' : 'border-transparent text-muted hover:border-edge'}`}
            >
              <SeverityDot severity={s} />
              {s}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-1" role="group" aria-label="Zoom">
          <Button variant="ghost" size="icon" aria-label="Zoom out" disabled={level === 0} onClick={() => setLevel(level - 1)}>
            −
          </Button>
          <span className="w-12 text-center font-mono text-xs text-muted">{zoom * 100}%</span>
          <Button variant="ghost" size="icon" aria-label="Zoom in" disabled={level === ZOOMS.length - 1} onClick={() => setLevel(level + 1)}>
            +
          </Button>
          <Button variant="ghost" size="sm" disabled={level === 0} onClick={() => setLevel(0)}>
            Fit
          </Button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
        <Card className="h-[28rem] min-h-0 bg-inset lg:h-auto lg:flex-1">
          <Diagram bench={bench} zoom={zoom} onSelect={(id) => setFilter({ device: id })} />
        </Card>
        <Card className="overflow-auto p-4 lg:w-80" aria-live="polite">
          <DevicePanel bench={bench} />
        </Card>
      </div>
      <p className="text-xs text-muted">Hover a device to see its ports. Ring colour is its worst finding. Dashed devices have no configuration to analyze.</p>
    </div>
  );
}
