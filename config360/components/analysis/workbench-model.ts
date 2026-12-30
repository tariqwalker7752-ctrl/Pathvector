// Filtering, grouping, the what-if rescore and the fix script. Pure, so it can be tested.
import type { Finding, Network, RuleGroup, Severity } from '../../engine/model';
import { groupByRule, SEVERITIES, type FindingGroup } from '../../engine/report/group';
import { scoreNetwork, scoreOf, type ScoreName } from '../../engine/scoring';

export type Section = 'overview' | 'topology' | 'findings' | 'fixes';

/** One selection shared by every section, so choosing anything narrows the rest. */
export interface Filter {
  severity: Severity | null;
  score: ScoreName | null;
  category: RuleGroup | null;
  device: string | null;
}

export const NO_FILTER: Filter = { severity: null, score: null, category: null, device: null };

export const CATEGORY: Record<RuleGroup, string> = {
  NET: 'Network operation',
  INF: 'Infrastructure',
  CTL: 'Control plane',
  MGT: 'Management plane',
  ACC: 'Access layer',
};

/** A finding with a fixed number, so it can be ticked off in the what-if. */
export interface Item {
  key: number;
  finding: Finding;
}

export const toItems = (findings: Finding[]): Item[] => findings.map((finding, key) => ({ key, finding }));

export const categoryOf = (finding: Finding) => finding.id.split('-')[0] as RuleGroup;

export function matches(finding: Finding, filter: Filter): boolean {
  return (
    (!filter.severity || finding.severity === filter.severity) &&
    (!filter.score || scoreOf(finding.id) === filter.score) &&
    (!filter.category || categoryOf(finding) === filter.category) &&
    (!filter.device || finding.affectedDevices.includes(filter.device))
  );
}

export function search(items: Item[], query: string, name: (id: string) => string): Item[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter(({ finding }) =>
    [finding.id, finding.title, finding.description, ...finding.affectedDevices.map(name)].join('\n').toLowerCase().includes(q),
  );
}

export type GroupBy = 'severity' | 'device' | 'category';
export type SortBy = 'severity' | 'devices' | 'rule';

export interface Row extends FindingGroup {
  items: Item[];
}

/** One row per rule. */
export function rows(items: Item[], sort: SortBy): Row[] {
  const byFinding = new Map(items.map((i) => [i.finding, i]));
  const result = groupByRule(items.map((i) => i.finding)).map((g) => ({ ...g, items: g.cases.map((c) => byFinding.get(c)!) }));
  const devices = (r: Row) => new Set(r.cases.flatMap((c) => c.affectedDevices)).size;
  if (sort === 'devices') result.sort((a, b) => devices(b) - devices(a));
  if (sort === 'rule') result.sort((a, b) => a.id.localeCompare(b.id));
  return result;
}

export interface Bucket {
  key: string;
  label: string;
  rows: Row[];
}

export function buckets(items: Item[], by: GroupBy, sort: SortBy, name: (id: string) => string, device: string | null): Bucket[] {
  const make = (key: string, label: string, subset: Item[]) => ({ key, label, rows: rows(subset, sort) });
  let all: Bucket[];
  if (by === 'severity') {
    all = SEVERITIES.map((s) => make(s, s, items.filter((i) => i.finding.severity === s)));
  } else if (by === 'category') {
    all = (Object.keys(CATEGORY) as RuleGroup[]).map((c) => make(c, CATEGORY[c], items.filter((i) => categoryOf(i.finding) === c)));
  } else {
    const ids = device ? [device] : [...new Set(items.flatMap((i) => i.finding.affectedDevices))].sort((a, b) => name(a).localeCompare(name(b)));
    all = ids.map((id) => make(id, name(id), items.filter((i) => i.finding.affectedDevices.includes(id))));
  }
  return all.filter((b) => b.rows.length);
}

/** The scores as they would be if the ticked findings were fixed correctly. */
export function rescore(network: Network, items: Item[], fixed: ReadonlySet<number>) {
  return scoreNetwork(network, items.filter((i) => !fixed.has(i.key)).map((i) => i.finding));
}

const PLACEHOLDER = /<[A-Z][A-Z0-9_]*>/g;

export const placeholders = (commands: string[]) => [...new Set(commands.join('\n').match(PLACEHOLDER) ?? [])];

/** Every fix, under the device it is typed on. Repeated blocks appear once. */
export function fixScript(items: Item[], name: (id: string) => string): string {
  const devices = new Map<string, Map<string, string[]>>();
  for (const { finding } of items) {
    const id = finding.affectedDevices[0];
    let blocks = devices.get(id);
    if (!blocks) devices.set(id, (blocks = new Map()));
    const block = finding.fixCommands.join('\n');
    const reasons = blocks.get(block) ?? [];
    const reason = `${finding.id} ${finding.title}`;
    if (!reasons.includes(reason)) reasons.push(reason);
    blocks.set(block, reasons);
  }
  const blanks = placeholders(items.flatMap((i) => i.finding.fixCommands));
  // Device names come from the file; a line break in one must not become a command.
  const comment = (text: string) => `! ${text.replace(/[\x00-\x1f\x7f-\x9f]/g, ' ')}`;
  const out = [comment('PathVector VE suggested fixes. Review every line before using it.')];
  if (blanks.length) out.push(comment(`Fill in before use: ${blanks.join(' ')}`));
  for (const id of [...devices.keys()].sort((a, b) => name(a).localeCompare(name(b)))) {
    out.push('', comment(`===== ${name(id)} =====`));
    for (const [block, reasons] of devices.get(id)!) out.push('', ...reasons.map(comment), block);
  }
  return out.join('\n') + '\n';
}
