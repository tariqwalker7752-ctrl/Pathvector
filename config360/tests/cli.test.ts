// Runs the real command on a small file built here.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { encryptPacketTracer } from '../engine/parsers/pkt/crypto';

let folder: string;
let file: string;

beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'config360-'));
  file = join(folder, 'lab.pkt');
  const lines = ['hostname R1', 'enable password SECRETVALUE', 'snmp-server community SECRETVALUE RW', 'line vty 0 4', ' password SECRETVALUE', ' login'];
  const xml = `<PACKETTRACER5><NETWORK><DEVICES><DEVICE><ENGINE><TYPE>Router</TYPE><NAME>R1&#27;[31m</NAME>
    <RUNNINGCONFIG>${lines.map((l) => `<LINE>${l}</LINE>`).join('')}</RUNNINGCONFIG></ENGINE></DEVICE></DEVICES></NETWORK></PACKETTRACER5>`;
  writeFileSync(file, encryptPacketTracer(new TextEncoder().encode(xml)));
});

afterAll(() => rmSync(folder, { recursive: true, force: true }));

const cli = (...args: string[]) =>
  spawnSync(process.execPath, [join(__dirname, '..', 'node_modules', 'tsx', 'dist', 'cli.mjs'), join(__dirname, '..', 'cli', 'analyze.ts'), ...args], {
    encoding: 'utf8',
    env: { ...process.env, INIT_CWD: folder },
  });

test('prints both scores and the findings, with no secrets or terminal codes', () => {
  const { status, stdout } = cli('lab.pkt');
  expect(status).toBe(0);
  expect(stdout).toMatch(/Health: \d+\/100/);
  expect(stdout).toMatch(/Security: \d+\/100/);
  expect(stdout).toContain('[CRITICAL] MGT-03');
  expect(stdout).not.toContain('SECRETVALUE');
  expect(stdout).not.toContain('\x1b');
});

test('--json gives the same result as data', () => {
  const { status, stdout } = cli(file, '--json');
  expect(status).toBe(0);
  const result = JSON.parse(stdout);
  expect(result.scores.security.score).toBeLessThanOrEqual(50);
  expect(result.findings.length).toBeGreaterThan(3);
  expect(stdout).not.toContain('SECRETVALUE');
});

test('explains a wrong call', () => {
  expect(cli().status).toBe(2);
  expect(cli('lab.gns3').stderr).toContain('Only Packet Tracer files');
  expect(cli('missing.pkt').status).toBe(1);
});
