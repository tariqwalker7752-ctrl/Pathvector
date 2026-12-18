// Packet Tracer 6.2-9.x container: stage-1 XOR, Twofish-EAX, stage-2 XOR, Qt qCompress.
import { unzlibSync, zlibSync } from 'fflate';
import { twofish } from './twofish';

const KEY = new Uint8Array(16).fill(137);
const IV = new Uint8Array(16).fill(16);
const encrypt = twofish(KEY);

function double(block: Uint8Array): Uint8Array {
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i++) out[i] = (block[i] << 1) | (i < 15 ? block[i + 1] >> 7 : 0);
  if (block[0] & 0x80) out[15] ^= 0x87;
  return out;
}

const L = new Uint8Array(16);
encrypt(L, L);
const K1 = double(L);
const K2 = double(K1);

/** OMAC with the EAX tweak block in front of the data. */
function omac(tweak: number, data: Uint8Array): Uint8Array {
  const x = new Uint8Array(16);
  x[15] = tweak;
  if (data.length === 0) {
    for (let i = 0; i < 16; i++) x[i] ^= K1[i];
    encrypt(x, x);
    return x;
  }
  encrypt(x, x);
  const full = Math.ceil(data.length / 16) - 1;
  for (let b = 0; b < full; b++) {
    for (let i = 0; i < 16; i++) x[i] ^= data[b * 16 + i];
    encrypt(x, x);
  }
  const rest = data.length - full * 16;
  for (let i = 0; i < rest; i++) x[i] ^= data[full * 16 + i];
  if (rest < 16) x[rest] ^= 0x80;
  const sub = rest < 16 ? K2 : K1;
  for (let i = 0; i < 16; i++) x[i] ^= sub[i];
  encrypt(x, x);
  return x;
}

function ctr(start: Uint8Array, data: Uint8Array): Uint8Array {
  const counter = start.slice();
  const stream = new Uint8Array(16);
  const out = new Uint8Array(data.length);
  for (let off = 0; off < data.length; off += 16) {
    encrypt(counter, stream);
    for (let j = 15; j >= 0; j--) {
      counter[j]++;
      if (counter[j] !== 0) break; // no wrap, so nothing to carry
    }
    for (let i = 0; i < 16 && off + i < data.length; i++) out[off + i] = data[off + i] ^ stream[i];
  }
  return out;
}

function eaxTag(nonceMac: Uint8Array, ciphertext: Uint8Array): Uint8Array {
  const header = omac(1, new Uint8Array(0));
  const body = omac(2, ciphertext);
  return nonceMac.map((v, i) => v ^ header[i] ^ body[i]);
}

const stage2 = (data: Uint8Array) => data.map((v, i) => v ^ (data.length - i));
const stage1Mask = (length: number, i: number) => length - Math.imul(i, length);

export function decryptPacketTracer(raw: Uint8Array): Uint8Array {
  const n = raw.length;
  if (n < 20) throw new Error('File is too short to be a Packet Tracer file');
  const data = new Uint8Array(n);
  for (let i = 0; i < n; i++) data[i] = raw[n - 1 - i] ^ stage1Mask(n, i);

  const ciphertext = data.subarray(0, n - 16);
  const tag = data.subarray(n - 16);
  const nonceMac = omac(0, IV);
  if (!eaxTag(nonceMac, ciphertext).every((v, i) => v === tag[i])) {
    throw new Error('Integrity check failed: the file is corrupted or from an unsupported version');
  }
  const packed = stage2(ctr(nonceMac, ciphertext));
  return unzlibSync(packed.subarray(4));
}

/** The reverse direction. Used to build test files. */
export function encryptPacketTracer(xml: Uint8Array): Uint8Array {
  const zipped = zlibSync(xml);
  const packed = new Uint8Array(zipped.length + 4);
  new DataView(packed.buffer).setUint32(0, xml.length);
  packed.set(zipped, 4);

  const nonceMac = omac(0, IV);
  const ciphertext = ctr(nonceMac, stage2(packed));
  const data = new Uint8Array(ciphertext.length + 16);
  data.set(ciphertext);
  data.set(eaxTag(nonceMac, ciphertext), ciphertext.length);

  const n = data.length;
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[n - 1 - i] = data[i] ^ stage1Mask(n, i);
  return out;
}
