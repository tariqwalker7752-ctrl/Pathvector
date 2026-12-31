// Runs the engine off the main thread. The file stays in the browser; only the
// masked results are passed back to the page.
import { analyzeFile, type Analysis } from '@/engine/analyze';
import { PktError } from '@/engine/parsers/pkt/decode';
import type { Problem } from './problems';

export type WorkerReply = { ok: true; analysis: Analysis } | { ok: false; problem: Problem; detail: string };

self.onmessage = (event: MessageEvent<ArrayBuffer>) => {
  let reply: WorkerReply;
  try {
    reply = { ok: true, analysis: analyzeFile(new Uint8Array(event.data)) };
  } catch (error) {
    reply = { ok: false, problem: error instanceof PktError ? error.problem : 'failed', detail: error instanceof Error ? error.message : '' };
  }
  self.postMessage(reply);
};
