// Usage: npm run backup -- P01 1
// Writes MANIFEST.txt, then ../COXS_LAND_MASTER_P01_v1.zip. Needs only Node.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const [pkg, version = '1'] = process.argv.slice(2);
if (!/^P\d\d$/.test(pkg ?? '') || !/^\d+$/.test(version)) {
  console.error('Usage: npm run backup -- P01 1');
  process.exit(1);
}

const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '.gradle', 'build']);
const SKIP_FILES = /(\.(apk|aab|jks|keystore|p12|pem|zip)$)|(^\.env)|(^(keystore|local)\.properties$)/i;

function walk(dir, prefix = '') {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = prefix + e.name;
    if (e.isDirectory()) return SKIP_DIRS.has(e.name) ? [] : walk(rel, `${rel}/`);
    return e.isFile() && !SKIP_FILES.test(e.name) ? [rel] : [];
  });
}

const out = resolve(root, '..', `COXS_LAND_MASTER_${pkg}_v${version}.zip`);
if (existsSync(out)) {
  console.error(`${out} exists. Use a higher version number.`);
  process.exit(1);
}

const files = walk('.').filter((f) => f !== 'MANIFEST.txt').sort();
const manifest = files
  .map((f) => {
    const data = readFileSync(join(root, f));
    return `${createHash('sha256').update(data).digest('hex')}  ${data.length}  ${f}`;
  })
  .join('\n');
writeFileSync(join(root, 'MANIFEST.txt'), `${manifest}\n`);

const locals = [];
const central = [];
let offset = 0;
for (const name of [...files, 'MANIFEST.txt']) {
  const data = readFileSync(join(root, name));
  const packed = deflateRawSync(data, { level: 9 });
  const nameBytes = Buffer.from(`coxs-land/${name}`);
  // version needed, flags (UTF-8), method (deflate), time, date, crc, sizes, name length
  const common = Buffer.alloc(26);
  common.writeUInt16LE(20, 0);
  common.writeUInt16LE(0x0800, 2);
  common.writeUInt16LE(8, 4);
  common.writeUInt16LE(0, 6);
  common.writeUInt16LE(0x21, 8);
  common.writeUInt32LE(crc32(data), 10);
  common.writeUInt32LE(packed.length, 14);
  common.writeUInt32LE(data.length, 18);
  common.writeUInt16LE(nameBytes.length, 22);
  const local = Buffer.alloc(4);
  local.writeUInt32LE(0x04034b50);
  locals.push(local, common, nameBytes, packed);
  const head = Buffer.alloc(6);
  head.writeUInt32LE(0x02014b50);
  head.writeUInt16LE(20, 4);
  const tail = Buffer.alloc(14);
  tail.writeUInt32LE(offset, 10);
  central.push(head, common, tail, nameBytes);
  offset += 30 + nameBytes.length + packed.length;
}
const directory = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length + 1, 8);
end.writeUInt16LE(files.length + 1, 10);
end.writeUInt32LE(directory.length, 12);
end.writeUInt32LE(offset, 16);
writeFileSync(out, Buffer.concat([...locals, directory, end]));
console.log(`${out}: ${files.length + 1} files`);
