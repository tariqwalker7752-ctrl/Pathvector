import { describe, expect, test } from 'vitest';
import { buckets, fixScript, matches, NO_FILTER, placeholders, rescore, rows, search, toItems } from '../components/analysis/workbench-model';
import type { Finding, Network, RuleId, Severity } from '../engine/model';
import { emptyDevice } from '../engine/parsers/ios/parse';

const finding = (id: RuleId, severity: Severity, devices: string[], fix = ['no ip http server']): Finding => ({
  id,
  severity,
  title: `Title ${id}`,
  description: '',
  affectedDevices: devices,
  affectedInterfaces: [],
  evidenceLines: [],
  fixCommands: fix,
  mapsTo: [],
});
const name = (id: string) => ({ a: 'Router0', b: 'Switch0' })[id] ?? id;
const items = toItems([
  finding('MGT-03', 'critical', ['a']),
  finding('NET-07', 'high', ['a']),
  finding('ACC-01', 'high', ['b', 'a'], ['switchport trunk native vlan <UNUSED_VLAN>']),
  finding('ACC-01', 'high', ['b'], ['switchport trunk native vlan <UNUSED_VLAN>']),
]);

describe('workbench', () => {
  test('filters combine', () => {
    const count = (filter: object) => items.filter((i) => matches(i.finding, { ...NO_FILTER, ...filter })).length;
    expect(count({})).toBe(4);
    expect(count({ device: 'a' })).toBe(3);
    expect(count({ device: 'a', severity: 'high' })).toBe(2);
    expect(count({ score: 'health' })).toBe(1);
    expect(count({ category: 'ACC' })).toBe(2);
  });

  test('searches device names as well as rule text', () => {
    expect(search(items, 'switch0', name)).toHaveLength(2);
    expect(search(items, 'net-07', name)).toHaveLength(1);
  });

  test('one row per rule, sortable', () => {
    expect(rows(items, 'severity').map((r) => r.id)).toEqual(['MGT-03', 'ACC-01', 'NET-07']);
    expect(rows(items, 'devices')[0].id).toBe('ACC-01');
    expect(rows(items, 'rule')[0].id).toBe('ACC-01');
  });

  test('grouping by device lists a shared finding under both', () => {
    const groups = buckets(items, 'device', 'severity', name, null);
    expect(groups.map((g) => g.label)).toEqual(['Router0', 'Switch0']);
    expect(groups[0].rows.flatMap((r) => r.items)).toHaveLength(3);
    expect(buckets(items, 'category', 'severity', name, null).map((g) => g.key)).toEqual(['NET', 'MGT', 'ACC']);
  });

  test('ticking fixes raises the scores and lifts the critical cap', () => {
    const network: Network = { devices: [{ ...emptyDevice({ id: 'a', name: 'a', role: 'router' }), hasConfig: true, os: { family: 'ios' } }], links: [], subnets: [], warnings: [] };
    const before = rescore(network, items, new Set());
    const after = rescore(network, items, new Set([0]));
    expect(before.security!.score).toBe(50);
    expect(after.security!.score).toBeGreaterThan(50);
  });

  test('the script groups by device, names the blanks and repeats nothing', () => {
    const script = fixScript(items, name);
    expect(script).toContain('Fill in before use: <UNUSED_VLAN>');
    expect(script.indexOf('===== Router0')).toBeLessThan(script.indexOf('===== Switch0'));
    expect(script.split('native vlan <UNUSED_VLAN>')).toHaveLength(2);
    expect(placeholders(['ip address <A> <B>', '<A>'])).toEqual(['<A>', '<B>']);
  });

  test('a device name cannot slip a command into the script', () => {
    const script = fixScript(toItems([finding('MGT-01', 'high', ['x'])]), () => 'R1\nreload');
    expect(script.split('\n')).not.toContain('reload');
  });
});
