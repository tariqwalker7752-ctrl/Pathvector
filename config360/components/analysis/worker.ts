// Runs the engine off the main thread. The file stays in the browser; only the
// masked results are passed back to the page.
import { analyzeFile, type Analysis } from '@/engine/analyze';

export type WorkerReply = { ok: true; analysis: Analysis } | { ok: false; error: string };

self.onmessage = (event: MessageEvent<ArrayBuffer>) => {
  let reply: WorkerReply;
  try {
    reply = { ok: true, analysis: analyzeFile(new Uint8Array(event.data)) };
  } catch (error) {
    reply = { ok: false, error: error instanceof Error ? error.message : 'The file could not be analyzed.' };
  }
  self.postMessage(reply);
};
