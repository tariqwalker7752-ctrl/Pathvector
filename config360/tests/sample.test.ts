// The sample on the landing page must keep showing what it is there to show.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { analyzeFile } from '../engine/analyze';

test('the sample network opens cleanly and has faults of several severities', () => {
  const { network, findings, scores } = analyzeFile(readFileSync(join(__dirname, '..', 'public', 'sample.pkt')));
  expect(network.devices).toHaveLength(7);
  expect(network.links).toHaveLength(6);
  expect(network.warnings).toEqual([]);
  expect(findings.map((f) => f.id)).toEqual(expect.arrayContaining(['MGT-01', 'MGT-03', 'ACC-01', 'CTL-02']));
  expect(scores.health!.score).toBeGreaterThan(50);
  expect(scores.security!.score).toBeLessThanOrEqual(50);
});
