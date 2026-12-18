// Lists what is inside Packet Tracer files: npm run inspect -- a.pkt b.pka
// Prints names and counts only, never config text.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { decodePacketTracer } from '../engine/parsers/pkt/decode';

for (const path of process.argv.slice(2)) {
  try {
    const file = decodePacketTracer(readFileSync(path));
    console.log(basename(path));
    for (const copy of file.copies) {
      const mark = copy === file.selected ? '-> analyzed' : '   skipped ';
      const configs = copy.devices.filter((d) => d.config).length;
      const same = copy !== file.selected && JSON.stringify(copy.devices.map((d) => d.config)) === JSON.stringify(file.selected.devices.map((d) => d.config));
      console.log(`  ${mark} network ${copy.index + 1} (${copy.role}): ${copy.devices.length} devices, ${configs} with config, ${copy.links.length} links${same ? ', configs identical to yours' : ''}`);
    }
  } catch (error) {
    console.log(`${basename(path)}\n   FAILED: ${(error as Error).message}`);
  }
}
