// A small ordered tree over fast-xml-parser. Order matters: a cable is written as
// FROM, PORT, TO, PORT and each PORT belongs to whichever end came before it.
import { XMLParser } from 'fast-xml-parser';

export interface XmlNode {
  tag: string;
  text: string;
  attrs: Record<string, string>;
  children: XmlNode[];
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (all, e: string) => {
    if (e[0] !== '#') return ENTITIES[e];
    const code = e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });

const parser = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: '',
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: false,
  processEntities: false,
  maxNestedTags: 500,
});

type Raw = Record<string, unknown>;

function convert(raw: Raw): XmlNode | undefined {
  const tag = Object.keys(raw).find((k) => k !== ':@');
  if (!tag || tag === '#text' || tag.startsWith('?')) return undefined;
  const node: XmlNode = { tag, text: '', attrs: {}, children: [] };
  for (const [k, v] of Object.entries((raw[':@'] ?? {}) as Record<string, string>)) node.attrs[k] = decode(String(v));
  for (const child of raw[tag] as Raw[]) {
    if ('#text' in child) node.text += decode(String(child['#text']));
    else {
      const c = convert(child);
      if (c) node.children.push(c);
    }
  }
  return node;
}

/** Activity files carry stray control bytes that are not legal XML. */
export function parseXml(bytes: Uint8Array): XmlNode {
  const text = new TextDecoder().decode(bytes).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/\r\n?/g, '\n');
  const root = (parser.parse(text) as Raw[]).map(convert).find((n) => n !== undefined);
  if (!root) throw new Error('No XML content found');
  return root;
}

/** All descendants with this tag, in document order. */
export function findAll(node: XmlNode, tag: string, out: XmlNode[] = []): XmlNode[] {
  for (const c of node.children) {
    if (c.tag === tag) out.push(c);
    findAll(c, tag, out);
  }
  return out;
}

export function find(node: XmlNode, ...tags: string[]): XmlNode | undefined {
  for (const tag of tags) {
    for (const c of node.children) {
      if (c.tag === tag) return c;
      const deeper = find(c, tag);
      if (deeper) return deeper;
    }
  }
  return undefined;
}

export const child = (node: XmlNode | undefined, tag: string) => node?.children.find((c) => c.tag === tag);
