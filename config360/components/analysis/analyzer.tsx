'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Analysis } from '@/engine/analyze';
import { Results } from './results';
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

  if (state.status === 'done') {
    return <Results file={state.file} analysis={state.analysis} onReset={() => setState({ status: 'idle' })} />;
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-16">
      <p className="font-mono text-xs tracking-widest text-blue uppercase">PathVector</p>
      <h1 className="mt-3 font-display text-4xl font-bold text-bright">Config 360</h1>
      <p className="mt-3 text-dim">Finds misconfigurations and security exposures in a network file, with the evidence and the fix.</p>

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
        className={`mt-8 rounded-card border border-dashed p-10 text-center transition-colors ${dragging ? 'border-blue bg-blue/5' : 'border-border bg-surface'}`}
      >
        {state.status === 'working' ? (
          <p role="status" className="text-body">
            Analyzing <span className="font-mono text-bright">{state.file}</span>…
          </p>
        ) : (
          <>
            <p className="text-body">Drop a Packet Tracer file here</p>
            <Button size="lg" className="mt-4" onClick={() => input.current?.click()}>
              Choose file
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
        <p role="alert" className="mt-4 rounded-card border border-red/30 bg-red/10 p-3 text-sm text-red">
          {state.error}
        </p>
      )}
      <p className="mt-4 text-center text-xs text-dim">The file is analyzed in your browser and is not uploaded.</p>
    </main>
  );
}
