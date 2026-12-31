'use client';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { ScoreBar } from '@/components/ui/score-bar';
import { PILL, SEVERITY_STYLE, SeverityDot, SeverityPill } from '@/components/ui/severity-pill';
import type { RuleGroup } from '@/engine/model';
import { SEVERITIES } from '@/engine/report/group';
import type { Score, ScoreName } from '@/engine/scoring';
import { AiBrief } from './ai-brief';
import { Diagram } from './topology';
import type { Workbench } from './workbench';
import { CATEGORY, NO_FILTER, rows } from './workbench-model';

const TOP = 5;
const LINK = 'text-xs font-medium text-link underline underline-offset-4';

function ScoreCard({ label, name, score, bench }: { label: string; name: ScoreName; score: Score | null; bench: Workbench }) {
  const open = (category: RuleGroup | null) => bench.go('findings', { ...NO_FILTER, score: name, category });
  return (
    <Card className="p-4">
      <h2 className="text-xs font-medium text-muted">{label} posture index</h2>
      {score ? (
        <>
          <button type="button" onClick={() => open(null)} className="rounded-md" title={`Show all ${name} findings`}>
            <span className="text-display text-head">{score.score}</span>
            <span className="ml-2 text-lede text-muted">/ 100</span>
          </button>
          {score.cappedBy && (
            <button type="button" className="ml-3 align-middle" onClick={() => open(null)}>
              <Badge className="border-crit text-crit-text">Held at 50 by {score.cappedBy.join(', ')}</Badge>
            </button>
          )}
          <ul className="mt-2">
            {Object.entries(score.categories).map(([key, value]) => (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => open(key as RuleGroup)}
                  className="grid w-full grid-cols-[9rem_1fr_2rem] items-center gap-3 rounded-md px-1 py-1.5 text-left text-xs transition-colors hover:bg-inset"
                >
                  <span>{CATEGORY[key as RuleGroup]}</span>
                  <ScoreBar value={value} label={CATEGORY[key as RuleGroup]} />
                  <span className="text-right font-mono text-head">{value}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-3">Not scored: no device could be analyzed.</p>
      )}
    </Card>
  );
}

export function Overview({ bench }: { bench: Workbench }) {
  const { analysis, items, visible, filter, setFilter, go, setOpenRule } = bench;
  const { network, scores } = analysis;
  const top = rows(visible, 'severity').slice(0, TOP);

  return (
    <div className="mx-auto max-w-[1120px] space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <ScoreCard label="Health" name="health" score={scores.health} bench={bench} />
        <ScoreCard label="Security" name="security" score={scores.security} bench={bench} />
      </div>
      <p className="text-xs font-medium text-muted">
        <button type="button" className={LINK} onClick={() => go('topology')}>
          {scores.coverage.analyzed} devices analyzed, {scores.coverage.notAnalyzed} not analyzed
        </button>{' '}
        {scores.notes.join(' ')}
      </p>
      {network.warnings.length > 0 && (
        <ul className="space-y-1 rounded-md border border-med bg-surface p-3 text-xs text-med-text">
          {network.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by severity">
        {SEVERITIES.map((s) => {
          const count = items.filter((i) => i.finding.severity === s).length;
          return (
            <button
              key={s}
              type="button"
              disabled={!count}
              aria-pressed={filter.severity === s}
              onClick={() => setFilter({ severity: filter.severity === s ? null : s })}
              className={`${PILL} py-1.5 transition-colors disabled:pointer-events-none disabled:opacity-40 ${SEVERITY_STYLE[s].pill} ${filter.severity === s ? 'bg-surface outline-2 outline-offset-2 outline-accent-shape' : 'hover:bg-surface'}`}
            >
              <SeverityDot severity={s} />
              {count} {s}
            </button>
          );
        })}
      </div>

      <section>
        <h2 className="text-h3 text-head">Security brief</h2>
        <p className="mt-1 mb-2 text-xs text-muted">Optional. Vemo puts the worst findings shown here into plain language and orders them.</p>
        <AiBrief key={visible.map((i) => i.key).join()} findings={rows(visible, 'severity').map((r) => r.cases[0])} name={bench.name} label="Write my security brief" />
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section>
          <div className="flex items-baseline justify-between">
            <h2 className="text-h3 text-head">Map</h2>
            <button type="button" className={LINK} onClick={() => go('topology')}>
              Open full map
            </button>
          </div>
          <Card className="mt-2 h-80 bg-inset">
            <Diagram bench={bench} compact onSelect={(id) => go('topology', { device: id })} />
          </Card>
        </section>
        <section>
          <div className="flex items-baseline justify-between">
            <h2 className="text-h3 text-head">Worst findings</h2>
            <button type="button" className={LINK} onClick={() => go('findings')}>
              All {visible.length}
            </button>
          </div>
          {top.length ? (
            <ul className="mt-2 space-y-2">
              {top.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenRule(row.id);
                      go('findings');
                    }}
                    className="flex w-full items-center gap-3 rounded-md border bg-surface px-3 py-2 text-left transition-colors hover:border-accent-shape"
                  >
                    <SeverityPill severity={row.severity} className="w-24 shrink-0" />
                    <span className="min-w-0 flex-1 truncate font-medium text-head">{row.title}</span>
                    <span className="font-mono text-xs text-muted">{row.items.length}×</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-muted">{items.length ? 'Nothing matches these filters.' : 'No problems were found by the rules.'}</p>
          )}
        </section>
      </div>
    </div>
  );
}
