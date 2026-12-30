'use client';

import { useMemo, useState } from 'react';
import { ThemeToggle } from '@/components/chrome/theme-toggle';
import { Button } from '@/components/ui/button';
import { SEVERITY_STYLE } from '@/components/ui/severity-pill';
import type { Analysis } from '@/engine/analyze';
import { textReport } from '@/engine/report/text';
import type { ScoreName } from '@/engine/scoring';
import { Findings } from './findings';
import { Fixes } from './fixes';
import { Overview } from './overview';
import { TopologyView } from './topology';
import { CATEGORY, matches, NO_FILTER, rescore, toItems, type Filter, type Item, type Section } from './workbench-model';
import { asset } from '@/lib/site';

const SECTIONS: { id: Section; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'topology', label: 'Topology' },
  { id: 'findings', label: 'Findings' },
  { id: 'fixes', label: 'Fixes' },
];

/** What every section needs: the selection, and ways to change it. */
export interface Workbench {
  analysis: Analysis;
  items: Item[];
  /** Items left after the shared filter. */
  visible: Item[];
  filter: Filter;
  setFilter: (change: Partial<Filter>) => void;
  go: (section: Section, change?: Partial<Filter>) => void;
  name: (id: string) => string;
  /** Findings ticked as fixed in the what-if. */
  fixed: ReadonlySet<number>;
  toggleFixed: (keys: number[], on: boolean) => void;
  openRule: string | null;
  setOpenRule: (rule: string | null) => void;
}

function HeaderScore({ label, score, now, simulated, onClick }: { label: string; score: ScoreName; now?: number; simulated?: number; onClick: (s: ScoreName) => void }) {
  return (
    <button type="button" onClick={() => onClick(score)} className="rounded-md border px-3 py-1 text-left transition-colors hover:border-accent-shape" title={`Show ${label.toLowerCase()} findings`}>
      <span className="block text-xs text-muted">{label}</span>
      <span className="font-mono text-lede font-medium text-head">
        {now ?? '–'}
        {simulated !== undefined && simulated !== now && <span className="text-link"> → {simulated}</span>}
      </span>
    </button>
  );
}

export function WorkbenchShell({ file, analysis, onReset }: { file: string; analysis: Analysis; onReset: () => void }) {
  const [section, setSection] = useState<Section>('overview');
  const [filter, setState] = useState<Filter>(NO_FILTER);
  const [fixed, setFixed] = useState<ReadonlySet<number>>(new Set());
  const [openRule, setOpenRule] = useState<string | null>(null);
  const items = useMemo(() => toItems(analysis.findings), [analysis]);
  const names = useMemo(() => new Map(analysis.network.devices.map((d) => [d.id, d.name])), [analysis]);
  const simulated = useMemo(() => (fixed.size ? rescore(analysis.network, items, fixed) : null), [analysis, items, fixed]);
  const name = (id: string) => names.get(id) ?? id;
  const visible = items.filter((i) => matches(i.finding, filter));

  const setFilter = (change: Partial<Filter>) => setState((current) => ({ ...current, ...change }));
  const bench: Workbench = {
    analysis,
    items,
    visible,
    filter,
    setFilter,
    go: (next, change) => {
      if (change) setFilter(change);
      setSection(next);
    },
    name,
    fixed,
    toggleFixed: (keys, on) =>
      setFixed((current) => {
        const next = new Set(current);
        for (const key of keys) {
          if (on) next.add(key);
          else next.delete(key);
        }
        return next;
      }),
    openRule,
    setOpenRule,
  };

  const active: { label: string; clear: Partial<Filter> }[] = [
    ...(filter.severity ? [{ label: filter.severity, clear: { severity: null } }] : []),
    ...(filter.score ? [{ label: `${filter.score} score`, clear: { score: null } }] : []),
    ...(filter.category ? [{ label: CATEGORY[filter.category], clear: { category: null } }] : []),
    ...(filter.device ? [{ label: name(filter.device), clear: { device: null } }] : []),
  ];
  const showScore = (score: ScoreName) => bench.go('findings', { ...NO_FILTER, score });

  return (
    <>
      <div data-workbench className="flex h-dvh flex-col overflow-hidden print:hidden">
        <header className="flex flex-wrap items-center gap-3 border-b px-4 py-2">
          <div className="mr-auto min-w-0">
            <p className="overline-label flex items-center gap-1.5">
              <img src={asset("/logo.png")} alt="PathVector" width={14} height={14} />
              VE · Virtual Edition
            </p>
            <h1 className="truncate text-lede font-semibold text-head">{file}</h1>
          </div>
          <HeaderScore label="Health" score="health" now={analysis.scores.health?.score} simulated={simulated?.health?.score} onClick={showScore} />
          <HeaderScore label="Security" score="security" now={analysis.scores.security?.score} simulated={simulated?.security?.score} onClick={showScore} />
          <Button variant="ghost" size="sm" onClick={onReset}>
            Analyze another file
          </Button>
          <ThemeToggle />
        </header>

        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <nav aria-label="Sections" className="flex gap-1 overflow-x-auto border-b p-2 lg:w-44 lg:flex-col lg:border-r lg:border-b-0">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-current={section === s.id ? 'page' : undefined}
                onClick={() => setSection(s.id)}
                className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-left font-medium transition-colors ${section === s.id ? 'border-accent-shape bg-surface text-head' : 'border-transparent hover:bg-surface'}`}
              >
                {s.label}
                {s.id === 'findings' && <span className="font-mono text-xs text-muted">{visible.length}</span>}
                {s.id === 'fixes' && fixed.size > 0 && <span className="font-mono text-xs text-muted">{fixed.size}</span>}
              </button>
            ))}
          </nav>

          <main id="main" className="flex min-h-0 min-w-0 flex-1 flex-col">
            {active.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2">
                <span className="text-xs text-muted">Showing only</span>
                {active.map((a) => (
                  <button
                    key={a.label}
                    type="button"
                    onClick={() => setFilter(a.clear)}
                    aria-label={`Remove filter ${a.label}`}
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-0.5 text-xs font-semibold capitalize ${filter.severity && a.label === filter.severity ? SEVERITY_STYLE[filter.severity].pill : 'border-accent-shape text-head'}`}
                  >
                    {a.label} <span aria-hidden>×</span>
                  </button>
                ))}
                <button type="button" onClick={() => setState(NO_FILTER)} className="text-xs font-medium text-link underline underline-offset-4">
                  Clear all
                </button>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-auto p-4">
              {section === 'overview' && <Overview bench={bench} />}
              {section === 'topology' && <TopologyView bench={bench} />}
              {section === 'findings' && <Findings bench={bench} />}
              {section === 'fixes' && <Fixes bench={bench} file={file} />}
            </div>
          </main>
        </div>
      </div>
      {/* Printing gives the full report, whatever section is open. */}
      <pre className="hidden bg-white p-4 font-mono text-xs whitespace-pre-wrap text-black print:block">
        {`${file}\n\n${textReport(analysis)}`}
      </pre>
    </>
  );
}
