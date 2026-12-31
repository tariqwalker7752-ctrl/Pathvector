'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Analysis } from '@/engine/analyze';
import { WorkbenchShell } from './workbench';
import type { WorkerReply } from './worker';
import { asset } from '@/lib/site';
import { PROBLEMS, type Problem } from './problems';

type State =
  | { status: 'idle'; error?: { problem: Problem; detail?: string; file?: string } }
  | { status: 'working'; file: string }
  | { status: 'done'; file: string; analysis: Analysis };

// The current analysis stays in memory while the user visits History or their account.
let current: State | null = null;

export function Analyzer() {
  const [state, setStored] = useState<State>(() => current ?? { status: 'idle' });
  const setState = (next: State) => {
    current = next.status === 'done' ? next : null;
    setStored(next);
  };
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function open(file: File | undefined) {
    if (!file) return;
    if (!/\.pk[ta]$/i.test(file.name)) {
      setState({ status: 'idle', error: { problem: 'format', file: file.name } });
      return;
    }
    setState({ status: 'working', file: file.name });
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    const finish = (next: State) => {
      worker.terminate();
      setState(next);
    };
    worker.onmessage = ({ data }: MessageEvent<WorkerReply>) =>
      finish(data.ok ? { status: 'done', file: file.name, analysis: data.analysis } : { status: 'idle', error: { problem: data.problem, detail: data.detail, file: file.name } });
    worker.onerror = () => finish({ status: 'idle', error: { problem: 'failed', file: file.name } });
    const buffer = await file.arrayBuffer();
    worker.postMessage(buffer, [buffer]);
  }

  async function openSample() {
    try {
      const response = await fetch(asset('/sample.pkt'));
      if (!response.ok) throw new Error();
      await open(new File([await response.arrayBuffer()], 'sample-network.pkt'));
    } catch {
      setState({ status: 'idle', error: { problem: 'failed', detail: 'The sample could not be loaded.' } });
    }
  }

  // The landing page's "See a sample" arrives here with ?sample=1.
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || !new URLSearchParams(window.location.search).has('sample')) return;
    asked.current = true;
    window.history.replaceState(null, '', window.location.pathname);
    void openSample();
  });

  if (state.status === 'done') {
    return <WorkbenchShell file={state.file} analysis={state.analysis} onReset={() => setState({ status: 'idle' })} />;
  }

  return (
    <main id="main" className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 py-16">
      <h1 className="text-h1 text-head">Analyze a file</h1>
      <p className="mt-3 text-lede">Finds misconfigurations and security exposures in a network file, with the evidence and the fix.</p>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void open(e.dataTransfer.files[0]);
        }}
        className={`mt-8 rounded-lg border border-dashed p-12 text-center transition-colors ${dragging ? 'border-accent-shape bg-inset' : 'border-muted bg-surface'}`}
      >
        {state.status === 'working' ? (
          <p role="status">
            Analyzing <span className="font-mono text-head">{state.file}</span>…
          </p>
        ) : (
          <>
            <p className="text-h3 text-head">Drop a .pkt or .pka file here</p>
            <Button size="lg" className="mt-4" onClick={() => input.current?.click()}>
              Choose file
            </Button>
            <Button size="lg" variant="ghost" className="mt-4 ml-3 border-muted" onClick={() => void openSample()}>
              Try a sample
            </Button>
            <input
              ref={input}
              type="file"
              accept=".pkt,.pka"
              className="hidden"
              onChange={(e) => {
                void open(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </>
        )}
      </div>
      {state.status === 'idle' && state.error && (
        <div role="alert" className="mt-4 animate-in rounded-lg border border-crit bg-surface p-4 duration-200 fade-in">
          {state.error.file && <p className="font-mono text-xs break-all text-muted">{state.error.file}</p>}
          <h2 className="mt-1 text-h3 text-head">{PROBLEMS[state.error.problem].title}</h2>
          <p className="mt-1">{PROBLEMS[state.error.problem].reason}</p>
          {state.error.detail && <p className="mt-2 text-xs text-muted">{state.error.detail}</p>}
          <Button size="sm" variant="ghost" className="mt-3" onClick={() => input.current?.click()}>
            Try another file
          </Button>
        </div>
      )}
      <p className="mt-4 text-center text-xs text-muted">Your config file never leaves your browser. The optional AI brief sends only the masked findings, if you enable it.</p>

      <section className="mt-16 grid grid-cols-1 gap-8 border-t pt-10 sm:grid-cols-3">
        <div>
          <p className="overline-label mb-2">What it reads</p>
          <p className="text-sm">Cisco Packet Tracer <code className="font-mono text-head">.pkt</code> and <code className="font-mono text-head">.pka</code> files. Each device's running-config is parsed into a vendor-neutral model.</p>
        </div>
        <div>
          <p className="overline-label mb-2">What it looks for</p>
          <p className="text-sm">37 checks across routing, switching, management and access. Each finding quotes the lines behind it, with the severity and a suggested fix.</p>
        </div>
        <div>
          <p className="overline-label mb-2">What it leaves alone</p>
          <p className="text-sm">The file is read by a worker in this browser. No file upload, no account, no connection to a live device. Analysis is static.</p>
        </div>
      </section>
    </main>
  );
}
