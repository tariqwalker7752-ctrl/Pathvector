'use client';

import { useEffect, useRef, useState } from 'react';
import { CodeBlock } from '@/components/ui/code-block';
import { Input, Select } from '@/components/ui/input';
import { SeverityPill } from '@/components/ui/severity-pill';
import { AiBrief } from './ai-brief';
import type { Workbench } from './workbench';
import { buckets, search, type GroupBy, type Item, type Row, type SortBy } from './workbench-model';

const CASES_SHOWN = 5;
const LINK = 'text-xs font-medium text-link underline underline-offset-4';

function Case({ item, bench }: { item: Item; bench: Workbench }) {
  const { finding, key } = item;
  const { name, go, fixed, toggleFixed } = bench;
  const [copied, setCopied] = useState(false);
  const ports = finding.affectedInterfaces.map((e) => `${name(e.device)} ${e.interface}`);
  return (
    <li className="rounded-md border bg-canvas p-4">
      <div className="flex flex-wrap items-center gap-2">
        {finding.affectedDevices.map((id) => (
          <button
            key={id}
            type="button"
            title={`Show ${name(id)} on the map`}
            onClick={() => go('topology', { device: id })}
            className="rounded-full border px-3 py-0.5 font-mono text-xs text-head transition-colors hover:border-accent-shape"
          >
            {name(id)}
          </button>
        ))}
        <label className="ml-auto flex cursor-pointer items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={fixed.has(key)} onChange={(e) => toggleFixed([key], e.target.checked)} />
          Count as fixed
        </label>
      </div>
      <p className="mt-2">{finding.description}</p>
      {ports.length > 0 && <p className="mt-1 font-mono text-xs break-words text-muted">{ports.join(', ')}</p>}
      <div className="mt-3 grid gap-3 xl:grid-cols-2">
        <div className="min-w-0">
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
        <div className="min-w-0">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-medium text-muted">Suggested fix</h4>
            <button type="button" className={LINK} onClick={() => navigator.clipboard.writeText(finding.fixCommands.join('\n')).then(() => setCopied(true))}>
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <CodeBlock className="mt-1">{finding.fixCommands.join('\n')}</CodeBlock>
        </div>
      </div>
      <div className="mt-3">
        <AiBrief findings={[finding]} name={name} label="Explain with Vemo" />
      </div>
    </li>
  );
}

function Rule({ row, open, onToggle, bench }: { row: Row; open: boolean; onToggle: () => void; bench: Workbench }) {
  const [all, setAll] = useState(false);
  const element = useRef<HTMLLIElement>(null);
  const devices = [...new Set(row.cases.flatMap((f) => f.affectedDevices))].map(bench.name);
  const references = row.cases[0].mapsTo.filter((r) => r.verified);
  const done = row.items.filter((i) => bench.fixed.has(i.key)).length;

  // Arriving from another section should land on the row that was picked.
  const arrived = useRef(open);
  useEffect(() => {
    if (arrived.current) element.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  return (
    <li ref={element} className="rounded-lg border bg-surface">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full flex-wrap items-center gap-3 rounded-lg p-3 text-left sm:flex-nowrap">
        <SeverityPill severity={row.severity} className="w-24 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-head">{row.title}</span>
          <span className="block truncate font-mono text-xs text-muted">
            {row.id} · {devices.join(', ')}
          </span>
        </span>
        <span className="font-mono text-xs text-muted">
          {done > 0 && `${done} fixed · `}
          {row.items.length}×
        </span>
        <span aria-hidden className="text-muted">
          {open ? '−' : '+'}
        </span>
      </button>
      {open && (
        <div className="border-t p-3">
          <p className="mb-3 text-xs text-muted">
            {references.length
              ? `Standard: ${references.map((r) => `${r.framework}${r.framework === 'MITRE ATT&CK' ? ` ${r.id}` : ''}, ${r.title}`).join(' · ')}`
              : 'No verified standard reference for this check yet.'}
          </p>
          <ul className="space-y-3">
            {(all ? row.items : row.items.slice(0, CASES_SHOWN)).map((item) => (
              <Case key={item.key} item={item} bench={bench} />
            ))}
          </ul>
          {row.items.length > CASES_SHOWN && (
            <button type="button" className={`mt-3 ${LINK}`} onClick={() => setAll(!all)}>
              {all ? 'Show fewer' : `Show all ${row.items.length}`}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

export function Findings({ bench }: { bench: Workbench }) {
  const { analysis, visible, items, filter, setFilter, name, openRule, setOpenRule } = bench;
  const [query, setQuery] = useState('');
  const [groupBy, setGroupBy] = useState<GroupBy>('severity');
  const [sortBy, setSortBy] = useState<SortBy>('severity');
  const found = search(visible, query, name);
  const groups = buckets(found, groupBy, sortBy, name, filter.device);
  const devices = analysis.network.devices.filter((d) => d.hasConfig).sort((a, b) => a.name.localeCompare(b.name));
  // A rule can appear under several devices; only its first row opens.
  const openBucket = groups.find((b) => b.rows.some((r) => r.id === openRule))?.key;

  return (
    <div className="mx-auto max-w-[1120px]">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-h2 text-head">Findings</h2>
        <Input type="search" aria-label="Search findings" placeholder="Search rule, device or text" value={query} onChange={(e) => setQuery(e.target.value)} className="w-full sm:w-64" />
        <label className="flex items-center gap-2 text-xs text-muted">
          Group
          <Select value={groupBy} onChange={(e) => setGroupBy(e.target.value as GroupBy)}>
            <option value="severity">Severity</option>
            <option value="device">Device</option>
            <option value="category">Category</option>
          </Select>
        </label>
        <label className="flex items-center gap-2 text-xs text-muted">
          Sort
          <Select value={sortBy} onChange={(e) => setSortBy(e.target.value as SortBy)}>
            <option value="severity">Worst first</option>
            <option value="devices">Most devices</option>
            <option value="rule">Rule number</option>
          </Select>
        </label>
        <label className="flex items-center gap-2 text-xs text-muted">
          Device
          <Select value={filter.device ?? ''} onChange={(e) => setFilter({ device: e.target.value || null })}>
            <option value="">All devices</option>
            {devices.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        </label>
      </div>
      {groups.length === 0 && <p className="mt-4 text-muted">{items.length ? 'Nothing matches this search and these filters.' : 'No problems were found by the rules.'}</p>}
      {groups.map((bucket) => (
        <section key={`${groupBy}:${bucket.key}`} className="mt-5">
          <h3 className="overline-label">
            {bucket.label} ({bucket.rows.reduce((sum, r) => sum + r.items.length, 0)})
          </h3>
          <ul className="mt-2 space-y-2">
            {bucket.rows.map((row) => (
              <Rule
                key={row.id}
                row={row}
                bench={bench}
                open={openRule === row.id && bucket.key === openBucket}
                onToggle={() => setOpenRule(openRule === row.id ? null : row.id)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
