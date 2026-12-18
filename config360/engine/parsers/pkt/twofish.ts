// Twofish block encryption (128-bit keys), ported from server/services/pkt_parser.py.
// EAX mode only ever needs the encrypt direction.

const Q0 = [[8,1,7,13,6,15,3,2,0,11,5,9,14,12,10,4],[14,12,11,8,1,2,3,5,15,4,10,6,7,0,9,13],[11,10,5,14,6,13,9,0,12,8,15,3,2,4,7,1],[13,7,15,4,1,2,6,14,9,11,3,0,8,5,12,10]];
const Q1 = [[2,8,11,13,15,7,6,14,3,1,9,4,0,10,12,5],[1,14,2,11,4,12,3,7,6,13,10,5,15,9,0,8],[4,12,7,5,1,6,9,10,0,14,13,8,2,11,3,15],[11,9,5,1,12,3,13,14,6,4,7,15,2,0,8,10]];

const ror4 = (x: number) => ((x >> 1) | (x << 3)) & 15;

function qPermutation(t: number[][]): Uint8Array {
  return Uint8Array.from({ length: 256 }, (_, x) => {
    const a0 = x >> 4, b0 = x & 15;
    const a1 = a0 ^ b0, b1 = a0 ^ ror4(b0) ^ ((a0 << 3) & 15);
    const a2 = t[0][a1], b2 = t[1][b1];
    const a3 = a2 ^ b2, b3 = a2 ^ ror4(b2) ^ ((a2 << 3) & 15);
    return (t[3][b3] << 4) | t[2][a3];
  });
}

const q0 = qPermutation(Q0);
const q1 = qPermutation(Q1);

const TAB_5B = [0, 90, 180, 238];
const TAB_EF = [0, 238, 180, 90];
const MDS = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)];
for (let i = 0; i < 256; i++) {
  const mul = (f: number) => [f ^ (f >> 2) ^ TAB_5B[f & 3], f ^ (f >> 1) ^ (f >> 2) ^ TAB_EF[f & 3]];
  const word = (a: number, b: number, c: number, d: number) => (a | (b << 8) | (c << 16) | (d << 24)) >>> 0;
  let f = q1[i];
  let [x, y] = mul(f);
  MDS[0][i] = word(f, x, y, y);
  MDS[2][i] = word(x, y, f, y);
  f = q0[i];
  [x, y] = mul(f);
  MDS[1][i] = word(y, y, x, f);
  MDS[3][i] = word(x, f, y, x);
}

const byte = (x: number, n: number) => (x >>> (8 * n)) & 0xff;
const rotl = (x: number, n: number) => ((x << n) | (x >>> (32 - n))) >>> 0;
const rotr = (x: number, n: number) => ((x >>> n) | (x << (32 - n))) >>> 0;

// The h function for a two-word (128-bit) key: one output byte lane at a time.
const lane = (n: number, v: number, k0: number, k1: number) => {
  const inner = n & 1 ? q1 : q0;
  const outer = n & 2 ? q1 : q0;
  return MDS[n][outer[inner[v] ^ byte(k1, n)] ^ byte(k0, n)];
};
const h = (x: number, k: [number, number]) =>
  (lane(0, byte(x, 0), k[0], k[1]) ^ lane(1, byte(x, 1), k[0], k[1]) ^ lane(2, byte(x, 2), k[0], k[1]) ^ lane(3, byte(x, 3), k[0], k[1])) >>> 0;

function mdsRemainder(p0: number, p1: number): number {
  for (let i = 0; i < 8; i++) {
    const t = p1 >>> 24;
    p1 = ((p1 << 8) | (p0 >>> 24)) >>> 0;
    p0 = (p0 << 8) >>> 0;
    let u = (t << 1) >>> 0;
    if (t & 0x80) u ^= 0x14d;
    p1 ^= t ^ (u << 16);
    u ^= t >>> 1;
    if (t & 1) u ^= 0x14d >> 1;
    p1 = (p1 ^ ((u << 24) | (u << 8))) >>> 0;
  }
  return p1;
}

/** Returns a function that encrypts one 16-byte block from `src` into `dst`. */
export function twofish(key: Uint8Array): (src: Uint8Array, dst: Uint8Array) => void {
  if (key.length !== 16) throw new Error('Twofish key must be 16 bytes');
  const kv = new DataView(key.buffer, key.byteOffset, 16);
  const kw = [0, 4, 8, 12].map((o) => kv.getUint32(o, true));
  const even: [number, number] = [kw[0], kw[2]];
  const odd: [number, number] = [kw[1], kw[3]];
  const s: [number, number] = [mdsRemainder(kw[2], kw[3]), mdsRemainder(kw[0], kw[1])];

  const K = new Uint32Array(40);
  for (let i = 0; i < 40; i += 2) {
    const a = h(Math.imul(0x01010101, i) >>> 0, even);
    const b = rotl(h(Math.imul(0x01010101, i + 1) >>> 0, odd), 8);
    K[i] = a + b;
    K[i + 1] = rotl((a + 2 * b) >>> 0, 9);
  }
  const S = [0, 1, 2, 3].map((n) => Uint32Array.from({ length: 256 }, (_, v) => lane(n, v, s[0], s[1])));
  const g0 = (x: number) => S[0][x & 0xff] ^ S[1][(x >>> 8) & 0xff] ^ S[2][(x >>> 16) & 0xff] ^ S[3][x >>> 24];
  const g1 = (x: number) => S[0][x >>> 24] ^ S[1][x & 0xff] ^ S[2][(x >>> 8) & 0xff] ^ S[3][(x >>> 16) & 0xff];

  return (src, dst) => {
    const word = (i: number) => (src[i] | (src[i + 1] << 8) | (src[i + 2] << 16) | (src[i + 3] << 24)) >>> 0;
    let a = (word(0) ^ K[0]) >>> 0, b = (word(4) ^ K[1]) >>> 0;
    let c = (word(8) ^ K[2]) >>> 0, d = (word(12) ^ K[3]) >>> 0;
    for (let r = 8; r < 40; r += 4) {
      let t0 = g0(a) >>> 0, t1 = g1(b) >>> 0;
      c = rotr((c ^ (t0 + t1 + K[r])) >>> 0, 1);
      d = (rotl(d, 1) ^ (t0 + 2 * t1 + K[r + 1])) >>> 0;
      t0 = g0(c) >>> 0;
      t1 = g1(d) >>> 0;
      a = rotr((a ^ (t0 + t1 + K[r + 2])) >>> 0, 1);
      b = (rotl(b, 1) ^ (t0 + 2 * t1 + K[r + 3])) >>> 0;
    }
    [c ^ K[4], d ^ K[5], a ^ K[6], b ^ K[7]].forEach((w, i) => {
      for (let j = 0; j < 4; j++) dst[i * 4 + j] = w >>> (8 * j);
    });
  };
}
