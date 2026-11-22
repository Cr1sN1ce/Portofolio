import { expect, it } from "vitest";
import { isPdfDocument, isWordDocument } from "@/lib/document-format";
import { documentLimit, uploadType } from "@/lib/media-upload";

function storedZip(entries: Record<string,string>) {
  const local: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(entries)) {
    const key = Buffer.from(name);
    const body = Buffer.from(text);
    const file = Buffer.alloc(30);
    file.writeUInt32LE(0x04034b50);
    file.writeUInt32LE(body.length,18);
    file.writeUInt32LE(body.length,22);
    file.writeUInt16LE(key.length,26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50);
    entry.writeUInt32LE(body.length,20);
    entry.writeUInt32LE(body.length,24);
    entry.writeUInt16LE(key.length,28);
    entry.writeUInt32LE(offset,42);
    local.push(file,key,body);
    central.push(entry,key);
    offset += file.length + key.length + body.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(Object.keys(entries).length,8);
  end.writeUInt16LE(Object.keys(entries).length,10);
  end.writeUInt32LE(directory.length,12);
  end.writeUInt32LE(offset,16);
  return Buffer.concat([...local,directory,end]);
}

const word = {
  "[Content_Types].xml": '<Types><Override ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  "_rels/.rels": '<Relationships><Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument"/></Relationships>',
  "word/document.xml": "<w:document xmlns:w='http://schemas.openxmlformats.org/wordprocessingml/2006/main'><w:body/></w:document>",
};

it("checks OOXML parts rather than trusting ZIP magic or the extension", () => {
  expect(isWordDocument(storedZip(word))).toBe(true);
  expect(isWordDocument(storedZip({"readme.txt":"plain archive"}))).toBe(false);
  expect(isWordDocument(storedZip({...word,"word/vbaProject.bin":"fixture"}))).toBe(false);
  expect(isWordDocument(storedZip(word).subarray(0,-8))).toBe(false);
  expect(uploadType("CV.DOCM")).toBeNull();
  expect(uploadType("CV.PDF")?.kind).toBe("document");
  expect(documentLimit).toBe(15_000_000);
});

it("requires a PDF header, trailer and a valid cross-reference location", () => {
  const prefix = "%PDF-1.7\n";
  const pdf = Buffer.from(prefix + "xref\n0 1\n0000000000 65535 f\ntrailer\n<< /Size 1 >>\nstartxref\n9\n%%EOF\n");
  expect(isPdfDocument(pdf)).toBe(true);
  expect(isPdfDocument(Buffer.from(prefix))).toBe(false);
  expect(isPdfDocument(Buffer.from(pdf.toString().replace("startxref\n9","startxref\n900")))).toBe(false);
});
