/**
 * Packs the exportable source ZIP (no node_modules, no dist, no .bolt).
 * Uses only Node built-ins — ZIP is written as a store-only (uncompressed)
 * archive so no dependency is required; it opens with any ZIP tool.
 */
import { createWriteStream } from 'node:fs';
import { mkdir, readdir, readFile, stat, rm } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { CRC32 } from './crc32.mjs';

const ROOT = process.cwd();
const OUT_DIR = join(ROOT, 'release');
const SKIP_DIRS = new Set(['node_modules', 'dist', 'release', '.bolt', '.git']);

async function collect(dir, base = '', out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    const rel = base ? base + sep + entry.name : entry.name;
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      await collect(full, rel, out);
    } else if (entry.isFile()) {
      out.push({ full, rel });
    }
  }
  return out;
}

function dosTime(d) {
  const time = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() / 2)) & 0xffff;
  const date = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff;
  return { time, date };
}

await mkdir(OUT_DIR, { recursive: true });
const files = await collect(ROOT);
const now = new Date();
const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
const zipPath = join(OUT_DIR, `ortakdosya-src-${stamp}.zip`);

const chunks = [];
const central = [];
let offset = 0;

for (const { full, rel } of files) {
  const nameBytes = Buffer.from(('ortakdosya/' + rel.split(sep).join('/')), 'utf8');
  const data = await readFile(full);
  const crc = CRC32(data);
  const { time, date } = dosTime((await stat(full)).mtime);

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0, 6); // flags
  local.writeUInt16LE(0, 8); // stored
  local.writeUInt16LE(time, 10);
  local.writeUInt16LE(date, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(data.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(nameBytes.length, 26);
  chunks.push(local, nameBytes, data);

  const cd = Buffer.alloc(46);
  cd.writeUInt32LE(0x02014b50, 0);
  cd.writeUInt16LE(20, 4);
  cd.writeUInt16LE(20, 6);
  cd.writeUInt16LE(0, 8);
  cd.writeUInt16LE(0, 10);
  cd.writeUInt16LE(time, 12);
  cd.writeUInt16LE(date, 14);
  cd.writeUInt32LE(crc, 16);
  cd.writeUInt32LE(data.length, 20);
  cd.writeUInt32LE(data.length, 24);
  cd.writeUInt16LE(nameBytes.length, 28);
  cd.writeUInt32LE(offset, 42);
  central.push(cd, nameBytes);

  offset += local.length + nameBytes.length + data.length;
}

const centralBuf = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(centralBuf.length, 12);
end.writeUInt32LE(offset, 16);

const zip = Buffer.concat([...chunks, centralBuf, end]);
await rm(zipPath, { force: true });
await writeFile(zipPath, zip);

async function writeFile(path, data) {
  const { writeFile } = await import('node:fs/promises');
  await writeFile(path, data);
}

console.log(`Paketlendi: ${zipPath} (${files.length} dosya, ${(zip.length / 1024).toFixed(0)} KB)`);
