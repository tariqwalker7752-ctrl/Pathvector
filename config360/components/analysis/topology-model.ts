// Turns the model and findings into what the diagram draws.
import type { Finding, Network, Severity } from '../../engine/model';
import { SEVERITIES } from '../../engine/report/group';

export interface Node {
  id: string;
  name: string;
  role: string;
  x: number;
  y: number;
  analyzed: boolean;
  /** Worst severity among this device's findings. */
  worst?: Severity;
  findings: number;
}

export interface Edge {
  a: { device: string; interface: string };
  b: { device: string; interface: string };
  /** Worst severity among findings that name a port on this cable. */
  worst?: Severity;
}

export interface Diagram {
  nodes: Node[];
  edges: Edge[];
  box: { x: number; y: number; width: number; height: number };
}

const PADDING = 70;
/** Keeps a two-device network from being blown up to fill the screen. */
const MIN_WIDTH = 800;
const MIN_HEIGHT = 320;

const worse = (current: Severity | undefined, next: Severity) =>
  current && SEVERITIES.indexOf(current) <= SEVERITIES.indexOf(next) ? current : next;

export function buildDiagram(network: Network, findings: Finding[]): Diagram {
  // A file without positions gets a grid, so devices do not pile up on one spot.
  const placed = network.devices.some((d) => d.position && (d.position.x || d.position.y));
  const columns = Math.ceil(Math.sqrt(network.devices.length));
  const nodes: Node[] = network.devices.map((d, i) => ({
    id: d.id,
    name: d.name,
    role: d.role,
    x: placed ? (d.position?.x ?? 0) : (i % columns) * 140,
    y: placed ? (d.position?.y ?? 0) : Math.floor(i / columns) * 110,
    analyzed: d.hasConfig && d.os.family === 'ios',
    findings: 0,
  }));
  const byId = new Map(nodes.map((n) => [n.id, n]));

  const ports = new Map<string, Severity>();
  for (const finding of findings) {
    for (const id of new Set(finding.affectedDevices)) {
      const node = byId.get(id);
      if (!node) continue;
      node.findings++;
      node.worst = worse(node.worst, finding.severity);
    }
    for (const e of finding.affectedInterfaces) {
      // A subinterface shares the cable of its parent port.
      const key = `${e.device}|${e.interface.split('.')[0]}`;
      ports.set(key, worse(ports.get(key), finding.severity));
    }
  }

  const edges: Edge[] = network.links
    .filter((l) => byId.has(l.a.device) && byId.has(l.b.device))
    .map((l) => {
      const found = [l.a, l.b].map((e) => ports.get(`${e.device}|${e.interface}`)).filter((s) => s !== undefined);
      return { a: l.a, b: l.b, worst: found.reduce<Severity | undefined>(worse, undefined) };
    });

  const xs = nodes.map((n) => n.x);
  const ys = nodes.map((n) => n.y);
  const [left, right, top, bottom] = nodes.length ? [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] : [0, 0, 0, 0];
  const width = Math.max(right - left + PADDING * 2, MIN_WIDTH);
  const height = Math.max(bottom - top + PADDING * 2, MIN_HEIGHT);
  return { nodes, edges, box: { x: (left + right - width) / 2, y: (top + bottom - height) / 2, width, height } };
}

/** "GigabitEthernet0/0" -> "Gi0/0", as Packet Tracer shows it. */
export const shortPort = (name: string) => name.replace(/^([A-Za-z]{2})[A-Za-z-]*(?=\d)/, '$1');
