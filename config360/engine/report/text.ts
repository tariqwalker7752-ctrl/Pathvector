// Plain-text report. Everything it prints comes from the masked model.
import type { Analysis } from '../analyze';
import type { Finding, Severity } from '../model';
import type { Score } from '../scoring';

const ORDER: Severity[] = ['critical', 'high', 'medium', 'low', 'info'];
const EVIDENCE_LIMIT = 4;
const LIST_LIMIT = 8;

/** Names come from the file, so keep them from sending codes to the terminal. */
const clean = (text: string) => text.replace(/[\x00-\x1f\x7f-\x9f]/g, ' ');

const list = (items: string[]) =>
  items.length > LIST_LIMIT ? `${items.slice(0, LIST_LIMIT).join(', ')} and ${items.length - LIST_LIMIT} more` : items.join(', ');

function scoreLines(label: string, score: Score | null): string[] {
  if (!score) return [`${label}: not scored, no device could be analyzed`];
  const categories = Object.entries(score.categories).map(([name, value]) => `${name} ${value}`);
  const cap = score.cappedBy ? `  (capped: critical ${score.cappedBy.join(', ')})` : '';
  return [`${label}: ${score.score}/100${cap}`, `  ${categories.join('   ')}`];
}

export function textReport({ network, findings, scores }: Analysis): string {
  const names = new Map(network.devices.map((d) => [d.id, clean(d.name)]));
  const name = (id: string) => names.get(id) ?? id;
  const out: string[] = [];

  out.push(...scoreLines('Health', scores.health), ...scoreLines('Security', scores.security), ...scores.notes);
  out.push(`Devices analyzed: ${scores.coverage.analyzed}, not analyzed: ${scores.coverage.notAnalyzed}`);
  const counts = ORDER.map((s) => `${findings.filter((f) => f.severity === s).length} ${s}`);
  out.push(`Findings: ${findings.length} (${counts.join(', ')})`);
  for (const warning of network.warnings) out.push(`Note: ${clean(warning)}`);

  // One block per rule, so a rule that fires on twenty devices reads once.
  const byRule = new Map<string, Finding[]>();
  for (const finding of findings) byRule.set(finding.id, [...(byRule.get(finding.id) ?? []), finding]);
  const groups = [...byRule.values()].sort((a, b) => ORDER.indexOf(a[0].severity) - ORDER.indexOf(b[0].severity) || a[0].id.localeCompare(b[0].id));

  for (const group of groups) {
    const [first] = group;
    const devices = [...new Set(group.flatMap((f) => f.affectedDevices))].map(name);
    out.push('', `[${first.severity.toUpperCase()}] ${first.id} ${first.title}`);
    out.push(`  Devices (${devices.length}): ${list(devices)}`);
    // Cases differ in their last sentence, such as which addresses or VLANs are involved.
    const descriptions = [...new Set(group.map((f) => clean(f.description)))];
    out.push(...descriptions.slice(0, LIST_LIMIT).map((d) => `  ${d}`));
    const ports = [...new Set(group.flatMap((f) => f.affectedInterfaces).map((e) => `${name(e.device)} ${clean(e.interface)}`))];
    if (ports.length) out.push(`  Ports: ${list(ports)}`);
    if (first.evidenceLines.length) {
      out.push(`  Evidence, first case:`);
      for (const line of first.evidenceLines.slice(0, EVIDENCE_LIMIT)) out.push(`    ${name(line.device)}:${line.line}  ${clean(line.text)}`);
      if (first.evidenceLines.length > EVIDENCE_LIMIT) out.push(`    ... ${first.evidenceLines.length - EVIDENCE_LIMIT} more lines`);
    }
    out.push('  Fix:', ...first.fixCommands.map((c) => `    ${c}`));
    const references = first.mapsTo.filter((r) => r.verified).map((r) => `${r.framework} ${r.framework === 'MITRE ATT&CK' ? `${r.id} ` : ''}${r.title}`);
    if (references.length) out.push(`  References: ${references.join('; ')}`);
  }
  return out.join('\n');
}
