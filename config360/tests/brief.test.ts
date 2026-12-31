// What leaves the browser for the AI brief must never contain a secret.
import { expect, test } from 'vitest';
import { parseIosConfig } from '../engine/parsers/ios/parse';
import { analyze } from '../engine/rules';
import { briefPayload, MAX_FINDINGS } from '../lib/brief';

const config = ['hostname R1', 'enable password Sup3rSecret', 'snmp-server community PrivateString RW', 'username bob password 0 Hunter2x', 'line vty 0 4', ' password VtyPass99', ' transport input telnet'];
const device = parseIosConfig(config.join('\n'), { id: 'r1', name: 'R1', role: 'router' });
const findings = analyze({ devices: [device], links: [], subnets: [], warnings: [] });

test('the payload is capped and carries no secret', () => {
  const payload = briefPayload(findings, () => 'R1');
  expect(payload.length).toBeGreaterThan(0);
  expect(payload.length).toBeLessThanOrEqual(MAX_FINDINGS);
  expect(JSON.stringify(payload)).not.toMatch(/Sup3rSecret|PrivateString|Hunter2x|VtyPass99/);
});

test('a raw line that slipped through is masked again', () => {
  const raw = { ...findings[0], evidenceLines: [{ device: 'r1', line: 1, text: 'enable secret 0 LeakedOne' }] };
  expect(JSON.stringify(briefPayload([raw], () => 'R1'))).not.toContain('LeakedOne');
});
