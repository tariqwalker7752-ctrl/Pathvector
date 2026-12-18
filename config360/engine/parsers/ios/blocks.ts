import { maskLine } from './mask';

export interface ConfigLine {
  /** 1-based line number in the running config. */
  number: number;
  /** Trimmed, original text. Contains secrets: never store it. */
  raw: string;
  /** Trimmed and masked. Safe to store and show. */
  safe: string;
}

export interface Block extends ConfigLine {
  body: ConfigLine[];
}

/** Splits a running config into top-level commands with their indented lines. Banner text is dropped. */
export function toBlocks(config: string): Block[] {
  const blocks: Block[] = [];
  let bannerEnd: string | undefined;
  config.split('\n').forEach((original, index) => {
    const raw = original.trim();
    if (bannerEnd) {
      if (raw.includes(bannerEnd)) bannerEnd = undefined;
      return;
    }
    if (!raw || raw.startsWith('!')) return;
    const banner = raw.match(/^banner \S+ (\^C|\S)(.*)$/);
    if (banner) {
      if (!banner[2].includes(banner[1])) bannerEnd = banner[1];
      return;
    }
    const line = { number: index + 1, raw, safe: maskLine(raw) };
    if (/^\s/.test(original) && blocks.length) blocks[blocks.length - 1].body.push(line);
    else blocks.push({ ...line, body: [] });
  });
  return blocks;
}
