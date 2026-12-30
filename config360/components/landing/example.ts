// The hero's finding comes from the real engine, so the landing cannot promise something it does not do.
import { parseIosConfig } from '@/engine/parsers/ios/parse';
import { analyze, RULES } from '@/engine/rules';
import type { RuleGroup } from '@/engine/model';

const CONFIG = ['interface GigabitEthernet0/1', ' switchport mode trunk', ' switchport trunk native vlan 1', ' no shutdown'];

export function heroExample() {
  const device = parseIosConfig(CONFIG.join('\n'), { id: 'sw', name: 'Switch', role: 'switch' });
  const finding = analyze({ devices: [device], links: [], subnets: [], warnings: [] }).find((f) => f.id === 'ACC-01');
  if (!finding) throw new Error('The landing example no longer produces a finding.');
  return { lines: CONFIG, flagged: 2, finding, fix: finding.fixCommands.filter((c) => c.includes('native vlan')) };
}

export const CHECK_COUNT = RULES.length;
export const checksIn = (group: RuleGroup) => RULES.filter((r) => r.id.startsWith(group)).length;
