'use strict';
/**
 * Product Experience Builder: ZIP files, without dependencies (recordings and reference bundles).
 * A package is untrusted input: entries are read into memory by declared name, sizes are limited, nothing is extracted by name.
 *
 *   read(buf, allowed)   Map(name → () => Buffer); entries whose name `allowed` (a pattern) does not match are ignored
 *   entry(file, name)    one entry of a ZIP file on disk (Buffer or null), reading only the directory and that entry
 *   write(entries)       a ZIP of [[name, Buffer]]: the same entries always give the same bytes (no dates)
 */
const zlib = require('zlib'), fs = require('fs');
const MAX_ENTRY = 64 * 1048576, MAX_TOTAL = 1024 * 1048576, MAX_ENTRIES = 20000;

function read(buf, allowed) {
  let e = buf.length - 22; const low = Math.max(0, e - 65535);
  while (e >= low && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < low || e < 0) throw new Error('not a ZIP file');
  const count = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16), total = 0;
  if (count > MAX_ENTRIES) throw new Error('too many entries');
  const out = new Map();
  for (let i = 0; i < count; i++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new Error('damaged ZIP directory');
    const flags = buf.readUInt16LE(p + 8), method = buf.readUInt16LE(p + 10), packed = buf.readUInt32LE(p + 20), size = buf.readUInt32LE(p + 24), n = buf.readUInt16LE(p + 28), at = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + n);
    p += 46 + n + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
    if (!allowed.test(name)) continue;                                   // nothing is ever extracted to disk by name
    if (flags & 1 || ![0, 8].includes(method)) throw new Error(name + ': unsupported ZIP entry');
    if (out.has(name)) throw new Error(name + ' appears twice');
    if (size > MAX_ENTRY || (total += size) > MAX_TOTAL) throw new Error('package too large');
    out.set(name, () => {
      if (at + 30 > buf.length || buf.readUInt32LE(at) !== 0x04034b50) throw new Error(name + ': damaged entry');
      const s = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28), raw = buf.subarray(s, s + packed);
      const data = method ? zlib.inflateRawSync(raw, { maxOutputLength: size || 1 }) : raw;
      if (data.length !== size) throw new Error(name + ': damaged entry');
      return data;
    });
  }
  return out;
}

// one entry of a ZIP file on disk, reading only its directory and that entry (a recording can be hundreds of MB); null when absent
function entry(file, name) {
  const fd = fs.openSync(file, 'r');
  try {
    const size = fs.fstatSync(fd).size, n = Math.min(size, 65557), tail = Buffer.alloc(n); fs.readSync(fd, tail, 0, n, size - n);
    let e = n - 22; while (e >= 0 && tail.readUInt32LE(e) !== 0x06054b50) e--;
    if (e < 0) throw new Error('not a ZIP file');
    const dirSize = tail.readUInt32LE(e + 12), dirAt = tail.readUInt32LE(e + 16);
    if (dirSize > 64 * 1048576 || dirAt + dirSize > size) throw new Error('damaged ZIP directory');
    const dir = Buffer.alloc(dirSize); fs.readSync(fd, dir, 0, dirSize, dirAt);
    for (let p = 0; p + 46 <= dir.length && dir.readUInt32LE(p) === 0x02014b50;) {
      const flags = dir.readUInt16LE(p + 8), method = dir.readUInt16LE(p + 10), packed = dir.readUInt32LE(p + 20), unpacked = dir.readUInt32LE(p + 24), len = dir.readUInt16LE(p + 28), at = dir.readUInt32LE(p + 42);
      const here = dir.toString('utf8', p + 46, p + 46 + len); p += 46 + len + dir.readUInt16LE(p + 30) + dir.readUInt16LE(p + 32);
      if (here !== name) continue;
      if (flags & 1 || ![0, 8].includes(method) || unpacked > MAX_ENTRY) throw new Error(name + ': unsupported ZIP entry');
      const head = Buffer.alloc(30); fs.readSync(fd, head, 0, 30, at);
      if (head.readUInt32LE(0) !== 0x04034b50) throw new Error(name + ': damaged entry');
      const raw = Buffer.alloc(packed); fs.readSync(fd, raw, 0, packed, at + 30 + head.readUInt16LE(26) + head.readUInt16LE(28));
      const data = method ? zlib.inflateRawSync(raw, { maxOutputLength: unpacked || 1 }) : raw;
      if (data.length !== unpacked) throw new Error(name + ': damaged entry');
      return data;
    }
    return null;
  } finally { fs.closeSync(fd); }
}

function write(entries) {
  if (entries.length > MAX_ENTRIES) throw new Error('too many files for one package');
  const body = [], dir = []; let at = 0, total = 0;
  for (const [name, data] of entries) {
    if (data.length > MAX_ENTRY || (total += data.length) > MAX_TOTAL) throw new Error('package too large: ' + name);
    const nb = Buffer.from(name, 'utf8'), z = zlib.deflateRawSync(data, { level: 9 }), deflated = z.length < data.length, out = deflated ? z : data;
    const h = Buffer.alloc(26);   // what the entry and the directory share; the date is fixed at 1980-01-01
    h.writeUInt16LE(20, 0); h.writeUInt16LE(0x0800, 2); h.writeUInt16LE(deflated ? 8 : 0, 4); h.writeUInt16LE(0x21, 8);
    h.writeUInt32LE(zlib.crc32(data), 10); h.writeUInt32LE(out.length, 14); h.writeUInt32LE(data.length, 18); h.writeUInt16LE(nb.length, 22);
    const tail = Buffer.alloc(14); tail.writeUInt32LE(at, 10);
    body.push(Buffer.from([0x50, 0x4b, 3, 4]), h, nb, out);
    dir.push(Buffer.from([0x50, 0x4b, 1, 2, 20, 0]), h, tail, nb);
    at += 30 + nb.length + out.length;
  }
  const d = Buffer.concat(dir), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(d.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...body, d, end]);
}

module.exports = { read, entry, write };
