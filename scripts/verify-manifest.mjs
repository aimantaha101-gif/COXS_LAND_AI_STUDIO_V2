// Usage: npm run verify (right after unpacking a Master ZIP)
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const lines = readFileSync(join(root, 'MANIFEST.txt'), 'utf8').trim().split('\n');
const problems = [];
for (const line of lines) {
  const [hash, , ...rest] = line.split('  ');
  const file = rest.join('  ');
  const path = join(root, file);
  if (!existsSync(path)) problems.push(`missing: ${file}`);
  else if (createHash('sha256').update(readFileSync(path)).digest('hex') !== hash) problems.push(`changed: ${file}`);
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`OK: ${lines.length} files match MANIFEST.txt`);
