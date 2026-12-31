// Builds what the optional AI brief sends. Nothing else about the file leaves the browser.
// Relative imports, so tests and the server route can use it.
import type { Finding, Severity } from '../engine/model';
import { maskLine } from '../engine/parsers/ios/mask';

export const MAX_FINDINGS = 10;
const MAX_LINES = 6;

export interface BriefFinding {
  id: string;
  severity: Severity;
  title: string;
  description: string;
  devices: string[];
  lines: string[];
  fix: string[];
}

// Text from the file is flattened and cut short, and config lines are masked a second time.
const clean = (text: string, max = 200) => maskLine(text.replace(/[\x00-\x1f\x7f]+/g, ' ')).slice(0, max);

export function briefPayload(findings: Finding[], name: (id: string) => string): BriefFinding[] {
  return findings.slice(0, MAX_FINDINGS).map((f) => ({
    id: f.id,
    severity: f.severity,
    title: f.title,
    description: f.description,
    devices: f.affectedDevices.slice(0, MAX_LINES).map((id) => clean(name(id), 60)),
    lines: f.evidenceLines.slice(0, MAX_LINES).map((l) => clean(l.text)),
    fix: f.fixCommands.slice(0, MAX_LINES).map((c) => c.slice(0, 200)),
  }));
}

export interface Brief {
  summary: string;
  points: string[];
  confidence: 'low' | 'medium' | 'high';
}
