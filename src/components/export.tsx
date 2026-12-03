import { useEffect, useRef, useState } from "react";
import { ChevronDown, Download } from "lucide-react";
import { useStore } from "../lib/store";

export type Rows = (string | number)[][]; // first row is the header

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- CSV ----------
function toCsv(rows: Rows) {
  // quote every cell, and stop spreadsheet apps from reading typed text as a formula
  const cell = (v: string | number) => `"${String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
  return new Blob(["﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
}

// ---------- Excel (.xlsx is a zip of XML files; written uncompressed) ----------
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (data: Uint8Array) => { let c = 0xffffffff; for (const b of data) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

function zip(files: [string, string][]) {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [], central: Uint8Array[] = [];
  let offset = 0;
  const header = (size: number, write: (v: DataView) => void) => { const b = new Uint8Array(size); write(new DataView(b.buffer)); return b; };
  for (const [path, text] of files) {
    const name = enc.encode(path), data = enc.encode(text), crc = crc32(data);
    const local = header(30, (v) => {
      v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(12, 33, true);
      v.setUint32(14, crc, true); v.setUint32(18, data.length, true); v.setUint32(22, data.length, true); v.setUint16(26, name.length, true);
    });
    central.push(header(46, (v) => {
      v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); v.setUint16(6, 20, true); v.setUint16(14, 33, true);
      v.setUint32(16, crc, true); v.setUint32(20, data.length, true); v.setUint32(24, data.length, true); v.setUint16(28, name.length, true); v.setUint32(42, offset, true);
    }), name);
    parts.push(local, name, data);
    offset += local.length + name.length + data.length;
  }
  const dirSize = central.reduce((a, b) => a + b.length, 0);
  const end = header(22, (v) => {
    v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true);
    v.setUint32(12, dirSize, true); v.setUint32(16, offset, true);
  });
  return new Blob([...parts, ...central, end] as BlobPart[], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

const xml = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const column = (i: number): string => (i >= 26 ? column(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));

export function toXlsx(rows: Rows) {
  const widths = (rows[0] ?? []).map((_, c) => Math.min(50, Math.max(8, ...rows.map((r) => String(r[c] ?? "").length + 2))));
  const sheet = `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>` +
    rows.map((r, y) => `<row r="${y + 1}">${r.map((v, x) => `<c r="${column(x)}${y + 1}" t="inlineStr"><is><t xml:space="preserve">${xml(String(v))}</t></is></c>`).join("")}</row>`).join("") +
    `</sheetData></worksheet>`;
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const type = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  return zip([
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}.worksheet+xml"/></Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets><sheet name="Export" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
    ["xl/worksheets/sheet1.xml", sheet],
  ]);
}

// ---------- PDF ----------
async function toPdf(rows: Rows, title: string) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  // the built-in PDF fonts only cover Latin characters
  const plain = (v: string | number) => String(v).replace(/[‒-―]/g, "-").replace(/[^\x20-\x7E -ÿ]/g, "?");
  const doc = new jsPDF({ orientation: "landscape" });
  doc.setFontSize(13);
  doc.text(plain(title), 14, 14);
  const [head = [], ...body] = rows.map((r) => r.map(plain));
  autoTable(doc, { head: [head], body, startY: 19, styles: { fontSize: 8, cellPadding: 1.6 }, headStyles: { fillColor: [20, 20, 20] }, horizontalPageBreak: head.length > 12, horizontalPageBreakRepeat: 0 });
  return doc.output("blob");
}

type Format = "xlsx" | "csv" | "pdf";
const FORMATS: [Format, string][] = [["xlsx", "Excel (.xlsx)"], ["csv", "CSV (.csv)"], ["pdf", "PDF (.pdf)"]];

// Click Export, then pick a format.
export function ExportMenu({ name, title, rows }: { name: string; title: string; rows: () => Rows }) {
  const { toast } = useStore();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  const run = async (format: Format) => {
    setOpen(false);
    const data = rows();
    if (data.length < 2) return toast("Nothing to export with these filters");
    try {
      const blob = format === "csv" ? toCsv(data) : format === "xlsx" ? toXlsx(data) : await toPdf(data, title);
      save(blob, `${name}.${format}`);
      toast(`Exported ${name}.${format}`);
    } catch {
      toast("Export failed. Please try again.");
    }
  };

  return (
    <div className="filter" ref={box}>
      <button className="btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}><Download /> Export <ChevronDown /></button>
      {open && (
        <div className="menu" role="menu">
          {FORMATS.map(([f, label]) => <button key={f} role="menuitem" onClick={() => run(f)}>{label}</button>)}
        </div>
      )}
    </div>
  );
}
