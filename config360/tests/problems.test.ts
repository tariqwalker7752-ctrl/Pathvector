// Files that cannot be analyzed must be refused with the right reason.
import { expect, test } from 'vitest';
import { analyzeFile } from '../engine/analyze';
import { encryptPacketTracer } from '../engine/parsers/pkt/crypto';
import { PktError } from '../engine/parsers/pkt/decode';

const pkt = (xml: string) => encryptPacketTracer(new TextEncoder().encode(xml));
const device = '<DEVICE><ENGINE><TYPE>Router</TYPE><NAME>R</NAME><SAVE_REF_ID>r</SAVE_REF_ID></ENGINE></DEVICE>';
const net = (devices: string) => `<PACKETTRACER5><NETWORK><DEVICES>${devices}</DEVICES></NETWORK></PACKETTRACER5>`;

function problemOf(data: Uint8Array) {
  try {
    analyzeFile(data);
  } catch (error) {
    return error instanceof PktError ? error.problem : 'other';
  }
  return 'none';
}

test('each kind of bad file has its own reason', () => {
  expect(problemOf(new TextEncoder().encode('this is not a packet tracer file at all'))).toBe('unreadable');
  expect(problemOf(pkt(net('')))).toBe('empty');
  expect(problemOf(pkt(`<PACKETTRACER5_ACTIVITY>${net('')}${net(device)}${net(device)}</PACKETTRACER5_ACTIVITY>`))).toBe('answer-only');
  expect(problemOf(pkt(`<PACKETTRACER5_ACTIVITY>${net(device)}</PACKETTRACER5_ACTIVITY>`))).toBe('answer-only');
});
