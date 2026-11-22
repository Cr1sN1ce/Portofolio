import { inflateRawSync } from "node:zlib";

export const docxMime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

// Inspect the central directory and only inflate the three bounded OOXML metadata parts.
export function isWordDocument(data: Buffer) {
  try {
    let end = data.length - 22;
    const minimum = Math.max(0, end - 65535);
    while (end >= minimum && (data.readUInt32LE(end) !== 0x06054b50 ||
      end + 22 + data.readUInt16LE(end + 20) !== data.length)) end--;
    if (end < minimum || data.readUInt32LE(end + 4) !== 0) return false;
    const count = data.readUInt16LE(end + 10);
    let offset = data.readUInt32LE(end + 16);
    if (count < 3 || count > 4096 || count !== data.readUInt16LE(end + 8) || offset + data.readUInt32LE(end + 12) !== end) return false;
    const parts = new Map<string, string>();
    const seen = new Set<string>();
    const directoryStart = offset;
    for (let i = 0; i < count; i++) {
      if (offset + 46 > end || data.readUInt32LE(offset) !== 0x02014b50) return false;
      const length = data.readUInt16LE(offset + 28);
      const name = data.toString("utf8", offset + 46, offset + 46 + length);
      const flags = data.readUInt16LE(offset + 8);
      if (seen.has(name) || /vbaProject|vbaData|\.bin$/i.test(name) || flags & 1) return false;
      seen.add(name);
      if (["[Content_Types].xml", "_rels/.rels", "word/document.xml"].includes(name)) {
        const start = data.readUInt32LE(offset + 42);
        if (start + 30 > directoryStart || data.readUInt32LE(start) !== 0x04034b50) return false;
        const localNameLength = data.readUInt16LE(start + 26);
        if (data.toString("utf8", start + 30, start + 30 + localNameLength) !== name) return false;
        const from = start + 30 + localNameLength + data.readUInt16LE(start + 28);
        const compressed = data.readUInt32LE(offset + 20);
        const rawSize = data.readUInt32LE(offset + 24);
        const method = data.readUInt16LE(offset + 10);
        if (from + compressed > directoryStart || rawSize > 2_000_000 || (method !== 0 && method !== 8)) return false;
        const payload = data.subarray(from, from + compressed);
        const xml = method === 0 ? payload : inflateRawSync(payload, {maxOutputLength:2_000_000});
        if (xml.length !== rawSize || /<!DOCTYPE|<!ENTITY/i.test(xml.toString("utf8"))) return false;
        parts.set(name, xml.toString("utf8"));
      }
      offset += 46 + length + data.readUInt16LE(offset + 30) + data.readUInt16LE(offset + 32);
    }
    const manifest = parts.get("[Content_Types].xml") ?? "";
    return offset === end && manifest.includes("application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml")
      && !/macroEnabled|vbaProject/i.test(manifest)
      && !!parts.get("_rels/.rels")?.includes("officeDocument")
      && /<(?:\w+:)?document(?:\s|>)/.test(parts.get("word/document.xml") ?? "");
  } catch {
    return false;
  }
}

export function isPdfDocument(data: Buffer) {
  if (!/^%PDF-[12]\.\d(?:\r|\n)/.test(data.toString("latin1",0,16))) return false;
  const start = data.subarray(-4096).toString("latin1").match(/startxref\s+(\d+)\s+%%EOF\s*$/);
  if (!start) return false;
  const offset = Number(start[1]);
  if (!Number.isSafeInteger(offset) || offset < 9 || offset >= data.length) return false;
  const section = data.toString("latin1",offset,Math.min(offset + 4096,data.length));
  return /^xref\s+\d+\s+\d+\s/.test(section)
    || (/^\d+\s+\d+\s+obj\b/.test(section) && /\/Type\s*\/XRef\b/.test(section.split("stream",1)[0]));
}
