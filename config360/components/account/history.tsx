'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { ScoreBar } from '@/components/ui/score-bar';
import { RULES } from '@/engine/rules';
import { EXAMPLES, type Saved } from './examples';

const title = (id: string) => RULES.find((r) => r.id === id)?.title ?? id;
const change = (from: number, to: number) => `${to >= from ? '+' : ''}${to - from}`;

function Difference({ label, rules }: { label: string; rules: string[] }) {
  return (
    <div>
      <h3 className="overline-label">{label} ({rules.length})</h3>
      <ul className="mt-2 space-y-1">
        {rules.map((id) => (
          <li key={id} className="text-head"><span className="mr-2 font-mono text-xs text-muted">{id}</span>{title(id)}</li>
        ))}
        {!rules.length && <li className="text-muted">None</li>}
      </ul>
    </div>
  );
}

export function History() {
  const [picked, setPicked] = useState<string[]>(['a', 'c']);
  const pick = (id: string) => setPicked((now) => (now.includes(id) ? now.filter((p) => p !== id) : [...now.slice(-1), id]));
  const [older, newer] = EXAMPLES.filter((e) => picked.includes(e.id)) as [Saved?, Saved?];

  return (
    <main id="main" className="page flex-1 py-10">
      <h1 className="text-h1 text-head">History</h1>
      <p className="mt-2 rounded-md border border-med bg-surface p-3 text-xs text-med-text">
        Example data. Saving analyses needs accounts, which are not built yet. Nothing you analyze is stored.{' '}
        <Link href="/analyze?sample=1" className="font-medium text-link underline underline-offset-4">Open the sample analysis</Link>
      </p>

      <section className="mt-8">
        <h2 className="text-h3 text-head">Over time</h2>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {(['health', 'security'] as const).map((key) => (
            <Card key={key} className="p-4">
              <h3 className="text-xs font-medium text-muted capitalize">{key} posture index</h3>
              <ul className="mt-2 space-y-2">
                {EXAMPLES.map((e) => (
                  <li key={e.id} className="grid grid-cols-[6rem_1fr_2rem] items-center gap-3 text-xs">
                    <span className="font-mono">{e.date}</span>
                    <ScoreBar value={e[key]} label={`${key} on ${e.date}`} />
                    <span className="text-right font-mono text-head">{e[key]}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-h3 text-head">Saved analyses</h2>
        <p className="text-xs text-muted">Pick two to compare.</p>
        <ul className="mt-3 divide-y rounded-lg border">
          {EXAMPLES.map((e) => (
            <li key={e.id} className="flex transition-colors hover:bg-surface">
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 p-3">
                <input type="checkbox" className="size-6 shrink-0" checked={picked.includes(e.id)} onChange={() => pick(e.id)} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-head">{e.file}</span>
                  <span className="block font-mono text-xs text-muted">{e.date}</span>
                  <span className="block font-mono text-xs text-muted">health {e.health} · security {e.security}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8" aria-live="polite">
        <h2 className="text-h3 text-head">Compare</h2>
        {older && newer ? (
          <Card className="mt-3 p-4">
            <p className="text-head">{older.file} → {newer.file}</p>
            <p className="mt-1 font-mono text-xs">health {change(older.health, newer.health)} · security {change(older.security, newer.security)}</p>
            <div className="mt-4 grid gap-6 md:grid-cols-3">
              <Difference label="Fixed" rules={older.rules.filter((r) => !newer.rules.includes(r))} />
              <Difference label="Still open" rules={newer.rules.filter((r) => older.rules.includes(r))} />
              <Difference label="New" rules={newer.rules.filter((r) => !older.rules.includes(r))} />
            </div>
          </Card>
        ) : (
          <p className="mt-2 text-muted">Pick two analyses above.</p>
        )}
      </section>
    </main>
  );
}
