// Two scores, each out of 100: the average of three category scores.
import type { Finding, Network, RuleGroup, RuleId, Severity } from '../model';

export const PENALTY: Record<Severity, number> = { critical: 15, high: 8, medium: 4, low: 2, info: 1 };
/** One rule never costs more than this many devices' worth of points. */
export const DEVICE_CAP = 3;
/** The security score cannot exceed this while a critical security finding is open. */
export const CRITICAL_CEILING = 50;

/** Control-plane rules that are about staying up; the rest are about security. */
const HEALTH_CONTROL: RuleId[] = ['CTL-01', 'CTL-03'];

export type ScoreName = 'health' | 'security';

export function scoreOf(id: RuleId): ScoreName {
  const group = id.split('-')[0] as RuleGroup;
  if (group === 'CTL') return HEALTH_CONTROL.includes(id) ? 'health' : 'security';
  return group === 'NET' || group === 'INF' ? 'health' : 'security';
}

const GROUPS: Record<ScoreName, RuleGroup[]> = { health: ['NET', 'INF', 'CTL'], security: ['MGT', 'ACC', 'CTL'] };

export interface Deduction {
  rule: RuleId;
  severity: Severity;
  /** Devices the rule fired on. */
  devices: number;
  points: number;
}

export interface Score {
  score: number;
  /** Each category starts at 100 and loses only its own points. */
  categories: Partial<Record<RuleGroup, number>>;
  /** Largest first, so the user sees what costs most. */
  deductions: Deduction[];
  /** Set when critical findings lowered the score below the category average. */
  cappedBy?: RuleId[];
}

export interface Scores {
  /** null when no device could be analyzed: that is unknown, not healthy. */
  health: Score | null;
  security: Score | null;
  coverage: { analyzed: number; notAnalyzed: number };
  notes: string[];
}

const remaining = (deductions: Deduction[]) => Math.max(0, 100 - deductions.reduce((sum, d) => sum + d.points, 0));

function score(name: ScoreName, findings: Finding[]): Score {
  const devicesByRule = new Map<RuleId, { severity: Severity; devices: Set<string> }>();
  for (const finding of findings) {
    if (scoreOf(finding.id) !== name) continue;
    let entry = devicesByRule.get(finding.id);
    if (!entry) devicesByRule.set(finding.id, (entry = { severity: finding.severity, devices: new Set() }));
    // A fault between two devices counts once, against the first one.
    entry.devices.add(finding.affectedDevices[0]);
  }
  const deductions = [...devicesByRule]
    .map(([rule, { severity, devices }]) => ({
      rule,
      severity,
      devices: devices.size,
      points: PENALTY[severity] * Math.min(devices.size, DEVICE_CAP),
    }))
    .sort((a, b) => b.points - a.points || a.rule.localeCompare(b.rule));
  const categories = Object.fromEntries(GROUPS[name].map((g) => [g, remaining(deductions.filter((d) => d.rule.startsWith(g)))]));
  const values = Object.values(categories);
  return { score: Math.round(values.reduce((a, b) => a + b, 0) / values.length), categories, deductions };
}

/** Averaging must not hide a critical security hole. Operational criticals do not count here. */
function ceiling(security: Score, findings: Finding[]): Score {
  const critical = [...new Set(findings.filter((f) => f.severity === 'critical' && scoreOf(f.id) === 'security').map((f) => f.id))];
  return critical.length && security.score > CRITICAL_CEILING ? { ...security, score: CRITICAL_CEILING, cappedBy: critical } : security;
}

export function scoreNetwork(network: Network, findings: Finding[]): Scores {
  const analyzed = network.devices.filter((d) => d.hasConfig && d.os.family === 'ios').length;
  // PCs, servers and access points are never configured through IOS, so they are not "missed".
  const notAnalyzed = network.devices.filter((d) => ['router', 'switch', 'l3-switch', 'firewall'].includes(d.role) && !d.hasConfig).length;
  return {
    health: analyzed ? score('health', findings) : null,
    security: analyzed ? ceiling(score('security', findings), findings) : null,
    coverage: { analyzed, notAnalyzed },
    notes: ['The security score does not yet include attack-path exposure.'],
  };
}
