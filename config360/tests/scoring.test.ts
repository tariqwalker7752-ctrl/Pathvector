import { describe, expect, test } from 'vitest';
import type { Device, Finding, Network, RuleId, Severity } from '../engine/model';
import { emptyDevice } from '../engine/parsers/ios/parse';
import { RULES } from '../engine/rules';
import { scoreNetwork, scoreOf } from '../engine/scoring';

const device = (id: string): Device => ({ ...emptyDevice({ id, name: id, role: 'router' }), hasConfig: true, os: { family: 'ios' } });
const network = (devices: Device[] = [device('A')]): Network => ({ devices, links: [], subnets: [], warnings: [] });
const finding = (id: RuleId, severity: Severity, ...affectedDevices: string[]): Finding => ({
  id,
  severity,
  title: '',
  description: '',
  affectedDevices,
  affectedInterfaces: [],
  evidenceLines: [],
  fixCommands: [],
  mapsTo: [],
});
const run = (...findings: Finding[]) => scoreNetwork(network(), findings);

describe('scoring', () => {
  test('a clean network scores 100 on both', () => {
    const { health, security } = run();
    expect([health!.score, security!.score]).toEqual([100, 100]);
  });

  test('each severity costs its category its points', () => {
    for (const [severity, points] of [['critical', 15], ['high', 8], ['medium', 4], ['low', 2], ['info', 1]] as const) {
      expect(run(finding('NET-01', severity, 'A')).health!.categories.NET).toBe(100 - points);
    }
  });

  test('a rule counts once per device, however many findings it has there', () => {
    const scores = run(finding('NET-09', 'medium', 'A', 'B'), finding('NET-09', 'medium', 'A', 'C'));
    expect(scores.health!.categories.NET).toBe(96);
  });

  test('a rule stops costing after 3 devices but reports them all', () => {
    const many = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((d) => finding('MGT-03', 'critical', d));
    const { security } = run(...many);
    expect(security!.categories.MGT).toBe(55);
    expect(security!.deductions[0]).toMatchObject({ rule: 'MGT-03', devices: 7, points: 45 });
  });

  test('health and security are separate, with a figure per category', () => {
    const { health, security } = run(finding('INF-01', 'medium', 'A'), finding('CTL-01', 'medium', 'A'), finding('CTL-02', 'high', 'A'), finding('MGT-04', 'high', 'A'));
    expect(health).toMatchObject({ score: 97, categories: { NET: 100, INF: 96, CTL: 96 } });
    expect(security).toMatchObject({ score: 95, categories: { MGT: 92, ACC: 100, CTL: 92 } });
  });

  test('never drops below 0', () => {
    const findings = RULES.flatMap((r) => ['A', 'B', 'C'].map((d) => finding(r.id, 'critical', d)));
    const { health, security } = run(...findings);
    expect(security!.score).toBe(0);
    // Health's control-plane category holds only two rules, so it cannot reach 0.
    expect(health!.categories).toEqual({ NET: 0, INF: 0, CTL: 10 });
    expect(health!.score).toBe(3);
  });

  test('a critical security finding caps security at 50', () => {
    const { security } = run(finding('MGT-03', 'critical', 'A'));
    expect(security!.score).toBe(50);
    expect(security!.cappedBy).toEqual(['MGT-03']);
  });

  test('an operational critical does not cap security', () => {
    const { security } = run(finding('NET-07', 'critical', 'A'));
    expect(security!.score).toBe(100);
    expect(security!.cappedBy).toBeUndefined();
  });

  test('the cap never raises a score that is already lower', () => {
    const findings = RULES.filter((r) => scoreOf(r.id) === 'security').flatMap((r) => ['A', 'B', 'C'].map((d) => finding(r.id, 'critical', d)));
    const { security } = run(...findings);
    expect(security!.score).toBe(0);
    expect(security!.cappedBy).toBeUndefined();
  });

  test('every rule belongs to the agreed score', () => {
    const health = RULES.map((r) => r.id).filter((id) => scoreOf(id) === 'health');
    expect(health.filter((id) => id.startsWith('CTL'))).toEqual(['CTL-01', 'CTL-03']);
    expect(health.every((id) => /^(NET|INF|CTL)/.test(id))).toBe(true);
    expect(health).toHaveLength(17);
  });

  test('nothing analyzed means no score, not a perfect one', () => {
    const scores = scoreNetwork(network([emptyDevice({ id: 'S', name: 'S', role: 'switch' })]), []);
    expect(scores.health).toBeNull();
    expect(scores.coverage).toEqual({ analyzed: 0, notAnalyzed: 1 });
  });
});
