'use client';

import { useMemo, useState } from 'react';
import type { Finding, Network, Severity } from '@/engine/model';
import { groupByRule, type FindingGroup } from '@/engine/report/group';
import { CodeBlock } from '@/components/ui/code-block';
import { Select } from '@/components/ui/input';
import { SeverityPill } from '@/components/ui/severity-pill';

const CASES_SHOWN = 5;

type Name = (id: string) => string;

function Case({ finding, name }: { finding: Finding; name: Name }) {
  const [copied, setCopied] = useState(false);
  const ports = finding.affectedInterfaces.map((e) => `${name(e.device)} ${e.interface}`);
  return (
    <li className="rounded-md border bg-canvas p-4">
      <p className="font-semibold text-head">{finding.affectedDevices.map(name).join(' ↔ ')}</p>
      <p className="mt-1">{finding.description}</p>
      {ports.length > 0 && <p className="mt-1 font-mono text-xs break-words text-muted">{ports.join(', ')}</p>}
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div>
          <h4 className="text-xs font-medium text-muted">Evidence from the configuration</h4>
          {finding.evidenceLines.length ? (
            <CodeBlock className="mt-1 max-h-56">
              {finding.evidenceLines.map((l) => (
                <div key={`${l.device}:${l.line}`}>
                  <span className="text-muted">
                    {name(l.device)}:{l.line}
                    {'  '}
                  </span>
                  {l.text}
                </div>
              ))}
            </CodeBlock>
          ) : (
            <p className="mt-1 text-xs text-muted">The setting is absent, so there is no line to show.</p>
          )}
        </div>
        <div>
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-medium text-muted">Suggested fix</h4>
            <button
              type="button"
              className="text-xs font-medium text-link underline underline-offset-4"
              onClick={() => navigator.clipboard.writeText(finding.fixCommands.join('\n')).then(() => setCopied(true))}
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <CodeBlock className="mt-1">{finding.fixCommands.join('\n')}</CodeBlock>
        </div>
      </div>
    </li>
  );
}

function Group({ group, name }: { group: FindingGroup; name: Name }) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const devices = [...new Set(group.cases.flatMap((f) => f.affectedDevices))].map(name);
  const references = group.cases[0].mapsTo.filter((r) => r.verified);
  return (
    <li className="rounded-lg border bg-surface">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full flex-wrap items-start gap-3 rounded-lg p-4 text-left sm:flex-nowrap">
        <SeverityPill severity={group.severity} className="mt-0.5 w-24 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block text-h3 text-head">{group.title}</span>
          <span className="mt-1 block truncate font-mono text-xs text-muted">
            {group.id} · {devices.length} {devices.length === 1 ? 'device' : 'devices'}: {devices.join(', ')}
          </span>
        </span>
        <span aria-hidden className="text-muted">
          {open ? '−' : '+'}
        </span>
      </button>
      {open && (
        <div className="border-t p-4">
          <ul className="space-y-3">
            {(all ? group.cases : group.cases.slice(0, CASES_SHOWN)).map((finding, i) => (
              <Case key={i} finding={finding} name={name} />
            ))}
          </ul>
          {group.cases.length > CASES_SHOWN && (
            <button type="button" className="mt-3 font-medium text-link underline underline-offset-4" onClick={() => setAll(!all)}>
              {all ? 'Show fewer' : `Show all ${group.cases.length}`}
            </button>
          )}
          {references.length > 0 && (
            <p className="mt-4 text-xs text-muted">
              References: {references.map((r) => `${r.framework}${r.framework === 'MITRE ATT&CK' ? ` ${r.id}` : ''}: ${r.title}`).join(' · ')}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

export function Findings({
  network,
  findings,
  severity,
  device,
  onDevice,
}: {
  network: Network;
  findings: Finding[];
  severity: Severity | null;
  device: string | null;
  onDevice: (id: string | null) => void;
}) {
  const names = useMemo(() => new Map(network.devices.map((d) => [d.id, d.name])), [network]);
  const name: Name = (id) => names.get(id) ?? id;
  const affected = [...new Set(findings.flatMap((f) => f.affectedDevices))].sort((a, b) => name(a).localeCompare(name(b)));
  const groups = groupByRule(
    findings.filter((f) => (!severity || f.severity === severity) && (!device || f.affectedDevices.includes(device))),
  );

  return (
    <section className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-h2 text-head">Findings</h2>
        <label className="flex items-center gap-2 text-muted">
          Device
          <Select value={device ?? ''} onChange={(e) => onDevice(e.target.value || null)}>
            <option value="">All devices</option>
            {affected.map((id) => (
              <option key={id} value={id}>
                {name(id)}
              </option>
            ))}
          </Select>
        </label>
      </div>
      {groups.length ? (
        <ul className="mt-3 space-y-2">
          {groups.map((g) => (
            <Group key={g.id} group={g} name={name} />
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-muted">{findings.length ? 'Nothing matches these filters.' : 'No problems were found by the rules.'}</p>
      )}
    </section>
  );
}
