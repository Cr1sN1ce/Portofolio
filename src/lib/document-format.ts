import { inflateRawSync } from "node:zlib";

export const docxMime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

// Inspect the central directory and only inflate the three bounded OOXML metadata parts.
type ReadRange = (offset: number, length: number) => Promise<Buffer>;

export async function verifyDocumentRanges(read: ReadRange, size: number, mime: string) {
  if (mime === "application/pdf") return isPdfDocument(read, size);
  return isOfficeDocument(read, size, mime === docxMime ? "word" : "ppt");
}

async function isOfficeDocument(read: ReadRange, size: number, folder: "word" | "ppt") {
  const tailStart = Math.max(0, size - 65557);
  const tail = await read(tailStart, size - tailStart);
  const main = folder === "word" ? "word/document.xml" : "ppt/presentation.xml";
  try {
    let end = tail.length - 22;
    const minimum = Math.max(0, end - 65535);
    while (end >= minimum && (tail.readUInt32LE(end) !== 0x06054b50 ||
      end + 22 + tail.readUInt16LE(end + 20) !== tail.length)) end--;
    if (end < minimum || tail.readUInt32LE(end + 4) !== 0) return false;
    const count = tail.readUInt16LE(end + 10);
    const directoryStart = tail.readUInt32LE(end + 16);
    const length = tail.readUInt32LE(end + 12);
    if (count < 3 || count > 4096 || count !== tail.readUInt16LE(end + 8) ||
      directoryStart + length !== tailStart + end || length > 4 * 1024 ** 2) return false;
    const data = await read(directoryStart, length);
    let offset = 0;
    const parts = new Map<string, string>();
    const seen = new Set<string>();
    for (let i = 0; i < count; i++) {
      if (offset + 46 > data.length || data.readUInt32LE(offset) !== 0x02014b50) return false;
      const length = data.readUInt16LE(offset + 28);
      const name = data.toString("utf8", offset + 46, offset + 46 + length);
      const flags = data.readUInt16LE(offset + 8);
      if (seen.has(name) || /vbaProject|vbaData|\.bin$/i.test(name) || flags & 1) return false;
      seen.add(name);
      if (["[Content_Types].xml", "_rels/.rels", main].includes(name)) {
        const start = data.readUInt32LE(offset + 42);
        if (start + 30 > directoryStart) return false;
        const header = await read(start, 30);
        if (header.readUInt32LE(0) !== 0x04034b50) return false;
        const localNameLength = header.readUInt16LE(26);
        if (localNameLength !== Buffer.byteLength(name)) return false;
        const from = start + 30 + localNameLength + header.readUInt16LE(28);
        const compressed = data.readUInt32LE(offset + 20);
        const rawSize = data.readUInt32LE(offset + 24);
        const method = data.readUInt16LE(offset + 10);
        if (from + compressed > directoryStart || Math.max(rawSize, compressed) > 2_000_000 || (method !== 0 && method !== 8)) return false;
        if ((await read(start + 30, localNameLength)).toString("utf8") !== name) return false;
        const payload = await read(from, compressed);
        const xml = method === 0 ? payload : inflateRawSync(payload, {maxOutputLength:2_000_000});
        if (xml.length !== rawSize || /<!DOCTYPE|<!ENTITY/i.test(xml.toString("utf8"))) return false;
        parts.set(name, xml.toString("utf8"));
      }
      offset += 46 + length + data.readUInt16LE(offset + 30) + data.readUInt16LE(offset + 32);
    }
    const manifest = parts.get("[Content_Types].xml") ?? "";
    const contentType = folder === "word" ? "wordprocessingml.document" : "presentationml.presentation";
    const root = folder === "word" ? /<(?:\w+:)?document(?:\s|>)/ : /<(?:\w+:)?presentation(?:\s|>)/;
    return offset === data.length && manifest.includes(`application/vnd.openxmlformats-officedocument.${contentType}.main+xml`)
      && !/macroEnabled|vbaProject/i.test(manifest)
      && !!parts.get("_rels/.rels")?.includes("officeDocument")
      && root.test(parts.get(main) ?? "");
  } catch {
    return false;
  }
}

async function isPdfDocument(read: ReadRange, size: number) {
  if (!/^%PDF-[12]\.\d(?:\r|\n)/.test((await read(0, 16)).toString("latin1"))) return false;
  const start = (await read(Math.max(0, size - 4096), 4096)).toString("latin1").match(/startxref\s+(\d+)\s+%%EOF\s*$/);
  if (!start) return false;
  const offset = Number(start[1]);
  if (!Number.isSafeInteger(offset) || offset < 9 || offset >= size) return false;
  const section = (await read(offset, 4096)).toString("latin1");
  return /^xref\s+\d+\s+\d+\s/.test(section)
    || (/^\d+\s+\d+\s+obj\b/.test(section) && /\/Type\s*\/XRef\b/.test(section.split("stream",1)[0]));
}
