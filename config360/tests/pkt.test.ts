import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { zipSync } from 'fflate';
import { describe, expect, test } from 'vitest';
import { decryptPacketTracer, encryptPacketTracer } from '../engine/parsers/pkt/crypto';
import { decodePacketTracer, PktError } from '../engine/parsers/pkt/decode';
import { twofish } from '../engine/parsers/pkt/twofish';

const bytes = (s: string) => new TextEncoder().encode(s);

const device = (id: number, name: string, lines: string[] = []) => `<DEVICE><ENGINE>
  <TYPE model="2911">Router</TYPE><NAME>${name}</NAME><SAVE_REF_ID>save-ref-id:${id}</SAVE_REF_ID>
  <RUNNINGCONFIG>${lines.map((l) => `<LINE>${l}</LINE>`).join('')}</RUNNINGCONFIG></ENGINE>
  <WORKSPACE><LOGICAL><X>10</X><Y>20</Y></LOGICAL></WORKSPACE></DEVICE>`;

const network = (hostname: string) => `<PACKETTRACER5><NETWORK><DEVICES>
  ${device(1, hostname, ['interface GigabitEthernet0/0', ' description a &amp; b', ' shutdown'])}${device(2, 'R2')}
  </DEVICES><LINKS><LINK><CABLE><FROM>save-ref-id:1</FROM><PORT>GigabitEthernet0/0</PORT>
  <TO>save-ref-id:2</TO><PORT>GigabitEthernet0/1</PORT></CABLE></LINK></LINKS></NETWORK></PACKETTRACER5>`;

const activity = (...names: string[]) =>
  `<PACKETTRACER5_ACTIVITY>${names.map(network).join('')}<ACTIVITY VALUE="\x01\x11y"/></PACKETTRACER5_ACTIVITY>`;

test('Twofish matches the published 128-bit test vector', () => {
  const out = new Uint8Array(16);
  twofish(new Uint8Array(16))(new Uint8Array(16), out);
  expect(Buffer.from(out).toString('hex')).toBe('9f589f5cf6122c32b6bfec2f2ae8c35a');
});

describe('container', () => {
  test('encrypts and decrypts back at several sizes', () => {
    for (const size of [1, 15, 16, 17, 5000]) {
      const data = Uint8Array.from({ length: size }, (_, i) => (i * 7) % 251);
      expect(decryptPacketTracer(encryptPacketTracer(data))).toEqual(data);
    }
  });

  test('rejects a tampered file', () => {
    const file = encryptPacketTracer(bytes(network('R1')));
    file[10] ^= 1;
    expect(() => decodePacketTracer(file)).toThrow(PktError);
  });
});

describe('decoding', () => {
  test('reads devices, config lines and cables', () => {
    const { kind, selected, copies } = decodePacketTracer(encryptPacketTracer(bytes(network('R1'))));
    expect(kind).toBe('network');
    expect(copies).toHaveLength(1);
    expect(selected.devices[0]).toMatchObject({ name: 'R1', type: 'Router', model: '2911', position: { x: 10, y: 20 } });
    expect(selected.devices[0].config).toBe('interface GigabitEthernet0/0\n description a & b\n shutdown');
    expect(selected.links).toEqual([
      {
        a: { device: 'save-ref-id:1', interface: 'GigabitEthernet0/0' },
        b: { device: 'save-ref-id:2', interface: 'GigabitEthernet0/1' },
      },
    ]);
  });

  test('reads the old ZIP format', () => {
    const file = decodePacketTracer(zipSync({ 'lab.xml': bytes(network('R1')) }));
    expect(file.selected.devices).toHaveLength(2);
  });

  test('activity file: exposes all three networks and analyzes the current one', () => {
    const file = decodePacketTracer(encryptPacketTracer(bytes(activity('MINE', 'START', 'KEY'))));
    expect(file.copies.map((c) => [c.role, c.devices[0].name])).toEqual([
      ['current', 'MINE'],
      ['initial', 'START'],
      ['answer', 'KEY'],
    ]);
    expect(file.selected.devices[0].name).toBe('MINE');
    expect(file.warnings[0]).toContain('inferred');
  });

  test('activity file with an unexpected layout is refused', () => {
    expect(() => decodePacketTracer(encryptPacketTracer(bytes(activity('A', 'B'))))).toThrow(/not analyzed/);
  });

  test('empty workspace is an error', () => {
    expect(() => decodePacketTracer(encryptPacketTracer(bytes('<PACKETTRACER5><NETWORK/></PACKETTRACER5>')))).toThrow(/No devices/);
  });
});

test('reads a file written by the original Python encoder', () => {
  const { selected } = decodePacketTracer(readFileSync(join(__dirname, '..', 'fixtures', 'from-python.pkt')));
  expect(selected.devices[0].name).toBe('FIXTURE');
  expect(selected.devices[0].config.split('\n')).toHaveLength(300);
});
