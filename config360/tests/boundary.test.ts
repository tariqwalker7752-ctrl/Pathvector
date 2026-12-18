import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

test('the engine does not import Next.js or React', () => {
  const root = join(__dirname, '..', 'engine');
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'));
  expect(files.length).toBeGreaterThan(0);
  const offenders = files.filter((f) =>
    /from\s+['"](next|react|react-dom|@\/app|@\/components)(\/|['"])/.test(readFileSync(join(root, f), 'utf8')),
  );
  expect(offenders).toEqual([]);
});
