// One entry per rule, so a rule that fires on twenty devices reads once.
import type { Finding, RuleId, Severity } from '../model';

export const SEVERITIES: Severity[] = ['critical', 'high', 'medium', 'low', 'info'];

export interface FindingGroup {
  id: RuleId;
  severity: Severity;
  title: string;
  cases: Finding[];
}

/** Worst first, then by rule id. */
export function groupByRule(findings: Finding[]): FindingGroup[] {
  const groups = new Map<RuleId, FindingGroup>();
  for (const f of findings) {
    let group = groups.get(f.id);
    if (!group) groups.set(f.id, (group = { id: f.id, severity: f.severity, title: f.title, cases: [] }));
    group.cases.push(f);
  }
  return [...groups.values()].sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) || a.id.localeCompare(b.id));
}
