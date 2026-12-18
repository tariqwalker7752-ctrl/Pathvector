'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Analysis } from '@/engine/analyze';
import type { Severity } from '@/engine/model';
import { SEVERITIES } from '@/engine/report/group';
import type { Score } from '@/engine/scoring';
import { Findings } from './findings';
import { barTone, scoreTone, TONE } from './severity';
import { Topology } from './topology';

const CATEGORY: Record<string, string> = {
  NET: 'Network operation',
  INF: 'Infrastructure',
  CTL: 'Control plane',
  MGT: 'Management plane',
  ACC: 'Access layer',
};

function ScoreCard({ label, score }: { label: string; score: Score | null }) {
  return (
    <section className="rounded-card border border-border bg-surface p-5">
      <h2 className="text-sm text-dim">{label} posture index</h2>
      {score ? (
        <>
          <p className="mt-1 font-display">
            <span className={`text-6xl font-bold ${scoreTone(score.score)}`}>{score.score}</span>
            <span className="ml-1 text-lg text-dim">/ 100</span>
          </p>
          {score.cappedBy && <p className="text-xs text-red">Held at 50 by a critical finding: {score.cappedBy.join(', ')}</p>}
          <dl className="mt-4 space-y-2">
            {Object.entries(score.categories).map(([key, value]) => (
              <div key={key} className="grid grid-cols-[9rem_1fr_2rem] items-center gap-3 text-xs">
                <dt className="text-dim">{CATEGORY[key] ?? key}</dt>
                <dd className="h-1.5 overflow-hidden rounded-full bg-elevated">
                  <div className={`h-full ${barTone(value)}`} style={{ width: `${value}%` }} />
                </dd>
                <dd className="text-right font-mono text-body">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <p className="mt-3 text-body">Not scored: no device could be analyzed.</p>
      )}
    </section>
  );
}

export function Results({ file, analysis, onReset }: { file: string; analysis: Analysis; onReset: () => void }) {
  const { network, findings, scores } = analysis;
  const [severity, setSeverity] = useState<Severity | null>(null);
  const [device, setDevice] = useState<string | null>(null);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-xs tracking-widest text-blue uppercase">Config 360</p>
          <h1 className="font-display text-2xl font-semibold break-all text-bright">{file}</h1>
        </div>
        <Button variant="outline" onClick={onReset}>
          Analyze another file
        </Button>
      </header>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <ScoreCard label="Health" score={scores.health} />
        <ScoreCard label="Security" score={scores.security} />
      </div>
      <p className="mt-3 text-xs text-dim">
        {scores.coverage.analyzed} devices analyzed, {scores.coverage.notAnalyzed} not analyzed. {scores.notes.join(' ')}
      </p>
      {network.warnings.length > 0 && (
        <ul className="mt-3 space-y-1 rounded-card border border-amber/30 bg-amber/5 p-3 text-xs text-amber">
          {network.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}

      <Topology network={network} findings={findings} device={device} onDevice={setDevice} />

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter by severity">
        {SEVERITIES.map((s) => {
          const count = findings.filter((f) => f.severity === s).length;
          return (
            <button
              key={s}
              type="button"
              disabled={!count}
              aria-pressed={severity === s}
              onClick={() => setSeverity(severity === s ? null : s)}
              className={`rounded-full border px-3 py-1 text-sm capitalize disabled:opacity-35 ${TONE[s].chip} ${severity === s ? 'ring-2 ring-blue' : ''}`}
            >
              {count} {s}
            </button>
          );
        })}
      </div>

      <Findings network={network} findings={findings} severity={severity} device={device} onDevice={setDevice} />
    </main>
  );
}
