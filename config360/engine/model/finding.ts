import type { Endpoint, SourceLine } from './network';

export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';
export type RuleGroup = 'MGT' | 'CTL' | 'ACC' | 'NET' | 'INF';
export type RuleId = `${RuleGroup}-${number}`;

export interface StandardRef {
  framework: 'CIS' | 'CISA/NSA' | 'MITRE ATT&CK';
  id: string;
  title: string;
  /** Unverified references are never cited to the user. */
  verified: boolean;
}

export interface Finding {
  id: RuleId;
  severity: Severity;
  title: string;
  description: string;
  affectedDevices: string[];
  affectedInterfaces: Endpoint[];
  evidenceLines: SourceLine[];
  /** Secrets appear as placeholders such as <NEW_SECRET>. */
  fixCommands: string[];
  mapsTo: StandardRef[];
}
