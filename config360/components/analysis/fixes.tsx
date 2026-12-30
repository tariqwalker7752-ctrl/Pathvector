'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CodeBlock } from '@/components/ui/code-block';
import { SeverityPill } from '@/components/ui/severity-pill';
import { textReport } from '@/engine/report/text';
import type { Workbench } from './workbench';
import { fixScript, placeholders, rescore, rows } from './workbench-model';

function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  URL.revokeObjectURL(url);
}

function Level({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <Card className="flex flex-col gap-3 p-4">
      <h3 className="text-h3 text-head">{title}</h3>
      <p>{description}</p>
      <div className="mt-auto flex flex-wrap gap-2">{children}</div>
    </Card>
  );
}

export function Fixes({ bench, file }: { bench: Workbench; file: string }) {
  const { analysis, items, visible, fixed, toggleFixed, name, go, setOpenRule } = bench;
  const [copied, setCopied] = useState(false);
  const base = file.replace(/\.pk[ta]$/i, '');
  const script = fixScript(visible, name);
  const blanks = placeholders(visible.flatMap((i) => i.finding.fixCommands));
  const after = rescore(analysis.network, items, fixed);
  const list = rows(visible, 'severity');
  const keys = visible.map((i) => i.key);
  const allTicked = keys.length > 0 && keys.every((k) => fixed.has(k));

  return (
    <div className="mx-auto max-w-[1120px] space-y-6">
      <h2 className="text-h2 text-head">Fixes</h2>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Level title="1. Script" description={`The commands for the ${visible.length} findings shown, under each device.`}>
          <Button size="sm" disabled={!visible.length} onClick={() => navigator.clipboard.writeText(script).then(() => setCopied(true))}>
            {copied ? 'Copied' : 'Copy all fixes'}
          </Button>
          <Button variant="ghost" size="sm" disabled={!visible.length} onClick={() => download(`${base}-fixes.txt`, script)}>
            Download script
          </Button>
        </Level>
        <Level title="2. Corrected config" description="Not available yet. The app keeps only masked configuration, so it cannot write back a complete, working file.">
          <Button variant="ghost" size="sm" disabled>
            Download config
          </Button>
        </Level>
        <Level title="3. Fixed .pkt" description="Not available yet. It needs the corrected config first, and a file Packet Tracer is confirmed to reopen.">
          <Button variant="ghost" size="sm" disabled>
            Download .pkt
          </Button>
        </Level>
      </div>
      {blanks.length > 0 && (
        <p className="rounded-md border border-med bg-surface p-3 text-xs text-med-text">
          Fill in these values before using the script: <span className="font-mono">{blanks.join(' ')}</span>
        </p>
      )}

      <Card className="p-4">
        <h3 className="text-h3 text-head">What if these were fixed?</h3>
        <p className="mt-1">Tick findings to see the scores move. This assumes each fix is applied correctly; it does not change your file.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2" aria-live="polite">
          {(['health', 'security'] as const).map((key) => (
            <div key={key} className="rounded-md border bg-inset px-4 py-3">
              <p className="text-xs text-muted capitalize">{key} posture index</p>
              <p className="text-h1 text-head">
                {analysis.scores[key]?.score ?? '–'} <span className="text-muted">→</span> {after[key]?.score ?? '–'}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">A check costs points for at most 3 devices, so fixing only some of them may not move a score.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="ghost" size="sm" disabled={!keys.length || allTicked} onClick={() => toggleFixed(keys, true)}>
            Tick all shown
          </Button>
          <Button variant="ghost" size="sm" disabled={!fixed.size} onClick={() => toggleFixed([...fixed], false)}>
            Reset
          </Button>
        </div>
        <ul className="mt-3 divide-y">
          {list.map((row) => {
            const rowKeys = row.items.map((i) => i.key);
            const ticked = rowKeys.filter((k) => fixed.has(k)).length;
            return (
              <li key={row.id} className="flex flex-wrap items-center gap-3 py-2">
                <input
                  type="checkbox"
                  aria-label={`Count ${row.title} as fixed`}
                  checked={ticked === rowKeys.length}
                  ref={(el) => {
                    if (el) el.indeterminate = ticked > 0 && ticked < rowKeys.length;
                  }}
                  onChange={(e) => toggleFixed(rowKeys, e.target.checked)}
                  className="size-4"
                />
                <SeverityPill severity={row.severity} className="w-24" />
                <button
                  type="button"
                  onClick={() => {
                    setOpenRule(row.id);
                    go('findings');
                  }}
                  className="min-w-0 flex-1 text-left font-medium text-head underline-offset-4 hover:underline"
                >
                  {row.title}
                </button>
                <span className="font-mono text-xs text-muted">
                  {ticked} / {rowKeys.length}
                </span>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="p-4">
        <h3 className="text-h3 text-head">Script preview</h3>
        <CodeBlock className="mt-3 max-h-80">{script}</CodeBlock>
      </Card>

      <Card className="flex flex-wrap items-center gap-3 p-4">
        <div className="mr-auto">
          <h3 className="text-h3 text-head">Export report</h3>
          <p>Every finding in the file, as analyzed. What-if ticks are not included.</p>
        </div>
        <Button size="sm" onClick={() => window.print()}>
          Print or save as PDF
        </Button>
        <Button variant="ghost" size="sm" onClick={() => download(`${base}-report.txt`, `${file}\n\n${textReport(analysis)}\n`)}>
          Download as text
        </Button>
      </Card>
    </div>
  );
}
