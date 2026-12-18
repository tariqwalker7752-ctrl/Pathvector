// One call from file bytes to results. The CLI uses it; so will the web and desktop apps.
import type { Finding, Network } from './model';
import { decodePacketTracer } from './parsers/pkt/decode';
import { buildNetwork } from './parsers/pkt/network';
import { analyze } from './rules';
import { scoreNetwork, type Scores } from './scoring';

export interface Analysis {
  network: Network;
  findings: Finding[];
  scores: Scores;
}

export function analyzeFile(data: Uint8Array): Analysis {
  const network = buildNetwork(decodePacketTracer(data));
  const findings = analyze(network);
  return { network, findings, scores: scoreNetwork(network, findings) };
}
