'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Analysis } from '@/engine/analyze';
import { WorkbenchShell } from './workbench';
import type { WorkerReply } from './worker';

type State =
  | { status: 'idle'; error?: string }
  | { status: 'working'; file: string }
  | { status: 'done'; file: string; analysis: Analysis };

export function Analyzer() {
  const [state, setState] = useState<State>({ status: 'idle' });
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function open(file: File | undefined) {
    if (!file) return;
    if (!/\.pk[ta]$/i.test(file.name)) {
      setState({ status: 'idle', error: 'Choose a Packet Tracer file (.pkt or .pka).' });
      return;
    }
    setState({ status: 'working', file: file.name });
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    const finish = (next: State) => {
      worker.terminate();
      setState(next);
    };
    worker.onmessage = ({ data }: MessageEvent<WorkerReply>) =>
      finish(data.ok ? { status: 'done', file: file.name, analysis: data.analysis } : { status: 'idle', error: data.error });
    worker.onerror = () => finish({ status: 'idle', error: 'The analyzer stopped unexpectedly.' });
    const buffer = await file.arrayBuffer();
    worker.postMessage(buffer, [buffer]);
  }

  async function openSample() {
    try {
      const response = await fetch('/sample.pkt');
      if (!response.ok) throw new Error();
      await open(new File([await response.arrayBuffer()], 'sample-network.pkt'));
    } catch {
      setState({ status: 'idle', error: 'The sample could not be loaded. Try again, or choose your own file.' });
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
            <p className="text-head">Drop a Packet Tracer file here</p>
            <Button size="lg" className="mt-4" onClick={() => input.current?.click()}>
              Choose file
            </Button>
            <Button size="lg" variant="ghost" className="mt-4 ml-3" onClick={() => void openSample()}>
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
        <p role="alert" className="mt-4 rounded-md border border-crit bg-surface p-3 text-crit-text">
          {state.error}
        </p>
      )}
      <p className="mt-4 text-center text-xs text-muted">Your configs never leave your browser.</p>
    </main>
  );
}
