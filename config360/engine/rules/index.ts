import type { Finding, Network, SourceLine } from '../model';
import { accessRules } from './acc';
import { Context, type Hit, type Rule } from './context';
import { controlRules } from './ctl';
import { infrastructureRules } from './inf';
import { managementRules } from './mgt';
import { operationalRules } from './net';

export const RULES: Rule[] = [...managementRules, ...controlRules, ...accessRules, ...operationalRules, ...infrastructureRules];

function toFinding(rule: Rule, hit: Hit): Finding {
  const devices = [hit.device, ...(hit.others ?? [])];
  const evidence = new Map<string, SourceLine>((hit.evidence ?? []).map((line) => [`${line.device}:${line.line}`, line]));
  return {
    id: rule.id,
    severity: rule.severity,
    title: rule.title,
    description: hit.detail ? `${rule.description} ${hit.detail}` : rule.description,
    affectedDevices: [...new Set(devices.map((d) => d.id))],
    affectedInterfaces: (hit.interfaces ?? []).map((iface) => ({
      device: (devices.find((d) => d.interfaces.includes(iface)) ?? hit.device).id,
      interface: iface.name,
    })),
    evidenceLines: [...evidence.values()],
    fixCommands: hit.fix ?? rule.fix,
    mapsTo: rule.mapsTo,
  };
}

/** One finding per rule and device (or per faulty link). */
export function analyze(network: Network, rules: Rule[] = RULES): Finding[] {
  const context = new Context(network);
  return rules.flatMap((rule) => rule.check(context).map((hit) => toFinding(rule, hit)));
}
