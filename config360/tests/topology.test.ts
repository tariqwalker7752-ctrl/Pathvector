import { describe, expect, test } from 'vitest';
import { buildDiagram, shortPort } from '../components/analysis/topology-model';
import type { Finding, Network, Severity } from '../engine/model';
import { emptyDevice } from '../engine/parsers/ios/parse';

const device = (id: string, position?: { x: number; y: number }) => ({ ...emptyDevice({ id, name: id, role: 'router' }), position });
const network = (positions: ({ x: number; y: number } | undefined)[]): Network => ({
  devices: positions.map((p, i) => device(`R${i}`, p)),
  links: [{ a: { device: 'R0', interface: 'GigabitEthernet0/0' }, b: { device: 'R1', interface: 'GigabitEthernet0/1' } }],
  subnets: [],
  warnings: [],
});
const finding = (severity: Severity, id: string, port?: string): Finding => ({
  id: 'NET-01',
  severity,
  title: '',
  description: '',
  affectedDevices: [id],
  affectedInterfaces: port ? [{ device: id, interface: port }] : [],
  evidenceLines: [],
  fixCommands: [],
  mapsTo: [],
});

describe('topology', () => {
  test('keeps the positions from the file, all inside the view', () => {
    const { nodes, box } = buildDiagram(network([{ x: 100, y: 200 }, { x: 900, y: 50 }]), []);
    expect(nodes.map((n) => [n.x, n.y])).toEqual([[100, 200], [900, 50]]);
    for (const n of nodes) {
      expect(n.x).toBeGreaterThan(box.x);
      expect(n.x).toBeLessThan(box.x + box.width);
      expect(n.y).toBeGreaterThan(box.y);
      expect(n.y).toBeLessThan(box.y + box.height);
    }
  });

  test('spreads devices out when the file has no positions', () => {
    const { nodes } = buildDiagram(network([undefined, undefined, undefined]), []);
    expect(new Set(nodes.map((n) => `${n.x},${n.y}`)).size).toBe(3);
  });

  test('colours a device and its cable by the worst finding', () => {
    const { nodes, edges } = buildDiagram(network([undefined, undefined]), [
      finding('low', 'R0'),
      finding('high', 'R0', 'GigabitEthernet0/0.10'),
      finding('info', 'R1'),
    ]);
    expect(nodes[0]).toMatchObject({ worst: 'high', findings: 2 });
    expect(nodes[1]).toMatchObject({ worst: 'info', findings: 1 });
    expect(edges[0].worst).toBe('high');
  });

  test('shortens port names', () => {
    expect(['GigabitEthernet0/0', 'FastEthernet0/3', 'Serial0/1/0'].map(shortPort)).toEqual(['Gi0/0', 'Fa0/3', 'Se0/1/0']);
  });
});
