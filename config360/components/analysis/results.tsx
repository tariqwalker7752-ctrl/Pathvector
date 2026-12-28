'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ScoreBar } from '@/components/ui/score-bar';
import { PILL, SEVERITY_STYLE, SeverityDot } from '@/components/ui/severity-pill';
import type { Analysis } from '@/engine/analyze';
import type { Severity } from '@/engine/model';
import { SEVERITIES } from '@/engine/report/group';
import type { Score } from '@/engine/scoring';
import { Findings } from './findings';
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
    <Card className="p-6">
      <h2 className="text-xs font-medium text-muted">{label} posture index</h2>
      {score ? (
        <>
          <p className="mt-1">
            <span className="text-display text-head">{score.score}</span>
            <span className="ml-2 text-lede text-muted">/ 100</span>
          </p>
          {score.cappedBy && <Badge className="border-crit text-crit-text">Held at 50 by {score.cappedBy.join(', ')}</Badge>}
          <dl className="mt-4 space-y-3">
            {Object.entries(score.categories).map(([key, value]) => (
              <div key={key} className="grid grid-cols-[9rem_1fr_2rem] items-center gap-3 text-xs">
                <dt>{CATEGORY[key] ?? key}</dt>
                <dd>
                  <ScoreBar value={value} label={CATEGORY[key] ?? key} />
                </dd>
                <dd className="text-right font-mono text-head">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <p className="mt-3">Not scored: no device could be analyzed.</p>
      )}
    </Card>
  );
}

export function Results({ file, analysis, onReset }: { file: string; analysis: Analysis; onReset: () => void }) {
  const { network, findings, scores } = analysis;
  const [severity, setSeverity] = useState<Severity | null>(null);
  const [device, setDevice] = useState<string | null>(null);

  return (
    <main className="page py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="overline-label">Analysis results</p>
          <h1 className="mt-1 text-h2 break-all text-head">{file}</h1>
        </div>
        <Button variant="ghost" onClick={onReset}>
          Analyze another file
        </Button>
      </header>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <ScoreCard label="Health" score={scores.health} />
        <ScoreCard label="Security" score={scores.security} />
      </div>
      <p className="mt-3 text-xs font-medium text-muted">
        {scores.coverage.analyzed} devices analyzed, {scores.coverage.notAnalyzed} not analyzed. {scores.notes.join(' ')}
      </p>
      {network.warnings.length > 0 && (
        <ul className="mt-3 space-y-1 rounded-md border border-med bg-surface p-3 text-xs text-med-text">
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
              className={`${PILL} py-1.5 transition-colors disabled:pointer-events-none disabled:opacity-40 ${SEVERITY_STYLE[s].pill} ${severity === s ? 'bg-surface outline-2 outline-offset-2 outline-accent-shape' : 'hover:bg-surface'}`}
            >
              <SeverityDot severity={s} />
              {count} {s}
            </button>
          );
        })}
      </div>

      <Findings network={network} findings={findings} severity={severity} device={device} onDevice={setDevice} />
    </main>
  );
}
