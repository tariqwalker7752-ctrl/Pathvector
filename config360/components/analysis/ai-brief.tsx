'use client';

import { useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { setAiConsent, subscribeConsent, readConsent } from '@/lib/consent';
import { briefPayload, type Brief, type BriefFinding } from '@/lib/brief';
import { asset } from '@/lib/site';
import type { Finding } from '@/engine/model';

type State = { status: 'idle' } | { status: 'asking' } | { status: 'loading' } | { status: 'error'; message: string } | { status: 'done'; brief: Brief; sent: BriefFinding[] };

export const useAiConsent = () => useSyncExternalStore(subscribeConsent, readConsent, () => false);

/** Vemo: an explanation on request. Nothing is sent until the user has turned it on. */
export function AiBrief({ findings, name, label }: { findings: Finding[]; name: (id: string) => string; label: string }) {
  const consent = useAiConsent();
  const [state, setState] = useState<State>({ status: 'idle' });

  async function ask() {
    const sent = briefPayload(findings, name);
    setState({ status: 'loading' });
    try {
      const response = await fetch(asset('/api/brief'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ findings: sent }) });
      const body = await response.json();
      setState(response.ok ? { status: 'done', brief: body, sent } : { status: 'error', message: body.error });
    } catch {
      setState({ status: 'error', message: 'The AI brief could not be reached. Your analysis is not affected.' });
    }
  }

  if (!findings.length) return null;

  return (
    <div aria-live="polite">
      {state.status === 'idle' && (
        <Button variant="ghost" size="sm" onClick={() => (consent ? void ask() : setState({ status: 'asking' }))}>
          {label}
        </Button>
      )}
      {state.status === 'asking' && (
        <div className="rounded-md border border-accent-shape bg-inset p-3">
          <p className="text-head">This sends your findings and the relevant config lines to an AI service (Groq) to generate the explanation.</p>
          <p className="mt-1 text-xs text-muted">Includes finding titles, device names and masked config lines. Passwords and keys are hidden. Your file is not sent.</p>
          <div className="mt-3 flex gap-2">
            <Button size="sm" onClick={() => { setAiConsent(true); void ask(); }}>Turn on and send</Button>
            <Button variant="ghost" size="sm" onClick={() => setState({ status: 'idle' })}>Cancel</Button>
          </div>
        </div>
      )}
      {state.status === 'loading' && <p role="status" className="animate-pulse text-muted">Vemo is writing…</p>}
      {state.status === 'error' && (
        <p role="alert" className="rounded-md border border-med bg-inset p-3 text-med-text">
          {state.message}{' '}
          <button type="button" className="font-medium text-link underline underline-offset-4" onClick={() => void ask()}>Try again</button>
        </p>
      )}
      {state.status === 'done' && (
        <div className="animate-in rounded-md border border-accent-shape bg-inset p-4 duration-300 fade-in">
          <p className="overline-label">Vemo · AI-written, check before you act · confidence {state.brief.confidence}</p>
          <p className="mt-2 text-head">{state.brief.summary}</p>
          {state.brief.points.length > 0 && (
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              {state.brief.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ol>
          )}
          <details className="mt-3 text-xs text-muted">
            <summary className="cursor-pointer">What was sent</summary>
            <pre className="mt-2 max-h-48 overflow-auto font-mono whitespace-pre-wrap">
              {state.sent.map((f) => `${f.id} ${f.title} [${f.devices.join(', ')}]\n${f.lines.map((l) => `  ${l}`).join('\n')}`).join('\n')}
            </pre>
          </details>
        </div>
      )}
    </div>
  );
}
