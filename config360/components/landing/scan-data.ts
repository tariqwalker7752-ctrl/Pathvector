// Runs the real engine on the bundled sample so every number, position and finding on the landing is real.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { analyzeFile } from '@/engine/analyze';
import { buildDiagram } from '@/components/analysis/topology-model';
import type { Finding, RuleGroup, Severity } from '@/engine/model';

export interface Beat {
  nodeId: string;
  name: string;
  role: string;
  x: number;
  y: number;
  worst?: Severity;
  findingCount: number;
  topFinding?: { id: string; severity: Severity; title: string; evidence: string; fix: string };
}

export interface ScanData {
  beats: Beat[];
  edges: { x1: number; y1: number; x2: number; y2: number }[];
  box: { width: number; height: number };
  totals: Record<Severity, number>;
  health: number;
  security: number;
  worstFindings: Finding[];
  byGroup: Partial<Record<RuleGroup, Finding>>;
}

export function loadScanData(): ScanData {
  const path = join(process.cwd(), 'public', 'sample.pkt');
  const { network, findings, scores } = analyzeFile(readFileSync(path));
  const diagram = buildDiagram(network, findings);
  const { nodes, edges, box } = diagram;

  const byDevice = new Map<string, Finding[]>();
  for (const f of findings) for (const d of f.affectedDevices) {
    const list = byDevice.get(d) ?? []; list.push(f); byDevice.set(d, list);
  }

  const beats: Beat[] = nodes.map((n) => {
    const list = (byDevice.get(n.id) ?? []).slice().sort(
      (a, b) => ['critical', 'high', 'medium', 'low', 'info'].indexOf(a.severity) -
                ['critical', 'high', 'medium', 'low', 'info'].indexOf(b.severity),
    );
    const top = list[0];
    return {
      nodeId: n.id, name: n.name, role: n.role,
      x: n.x - box.x, y: n.y - box.y, worst: n.worst, findingCount: list.length,
      topFinding: top && {
        id: top.id, severity: top.severity, title: top.title,
        evidence: top.evidenceLines[0]?.text?.trim() ?? '',
        fix: top.fixCommands[0]?.trim() ?? '',
      },
    };
  });

  const totals: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  for (const f of findings) totals[f.severity]++;
  const byGroup: Partial<Record<RuleGroup, Finding>> = {};
  for (const g of ['MGT', 'CTL', 'ACC', 'NET', 'INF'] as const) {
    const inGroup = findings
      .filter((f) => f.id.startsWith(g))
      .sort((a, b) => ['critical', 'high', 'medium', 'low', 'info'].indexOf(a.severity) -
                      ['critical', 'high', 'medium', 'low', 'info'].indexOf(b.severity));
    if (inGroup[0]) byGroup[g] = inGroup[0];
  }

  const worstFindings = findings
    .slice()
    .sort((a, b) => ['critical', 'high', 'medium', 'low', 'info'].indexOf(a.severity) -
                    ['critical', 'high', 'medium', 'low', 'info'].indexOf(b.severity))
    .slice(0, 5);
  return {
    beats,
    edges: edges.map((e) => {
      const an = nodes.find((n) => n.id === e.a.device)!;
      const bn = nodes.find((n) => n.id === e.b.device)!;
      return { x1: an.x - box.x, y1: an.y - box.y, x2: bn.x - box.x, y2: bn.y - box.y };
    }),
    box: { width: box.width, height: box.height },
    totals,
    health: scores.health?.score ?? 0,
    security: scores.security?.score ?? 0,
    worstFindings,
    byGroup,
  };
}
