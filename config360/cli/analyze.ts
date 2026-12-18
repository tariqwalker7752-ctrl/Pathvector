// npm run analyze -- <file.pkt|file.pka> [--json]
import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { analyzeFile } from '../engine/analyze';
import { textReport } from '../engine/report/text';

const args = process.argv.slice(2);
const json = args.includes('--json');
const files = args.filter((a) => !a.startsWith('--'));
const unknown = args.filter((a) => a.startsWith('--') && a !== '--json');

if (files.length !== 1 || unknown.length) {
  console.error('Usage: npm run analyze -- <file.pkt|file.pka> [--json]');
  process.exit(2);
}

const [path] = files;
if (!/\.pk[ta]$/i.test(path)) {
  console.error('Only Packet Tracer files (.pkt, .pka) are supported so far.');
  process.exit(2);
}

try {
  // npm runs scripts from the package folder, so resolve against where the user typed the command.
  const result = analyzeFile(readFileSync(resolve(process.env.INIT_CWD ?? process.cwd(), path)));
  if (json) {
    const { network, findings, scores } = result;
    const devices = network.devices.map(({ id, name, role, hasConfig }) => ({ id, name, role, hasConfig }));
    console.log(JSON.stringify({ file: basename(path), scores, devices, warnings: network.warnings, findings }, null, 2));
  } else {
    console.log(`${basename(path)}\n\n${textReport(result)}`);
  }
} catch (error) {
  console.error(`Could not analyze ${basename(path)}: ${(error as Error).message}`);
  process.exit(1);
}
