import ExcelJS from "exceljs";

export type Column<T> = { header: string; width: number; value: (row: T) => string | number | null; money?: boolean; percent?: boolean };

/** Bitta varaqni sarlavha, kengliklar, filtr va qotirilgan birinchi qator bilan qo'shish */
export function addSheet<T>(wb: ExcelJS.Workbook, name: string, title: string, columns: Column<T>[], rows: T[]) {
  const ws = wb.addWorksheet(name.slice(0, 31), { views: [{ state: "frozen", ySplit: 3 }] });

  ws.mergeCells(1, 1, 1, columns.length);
  const t = ws.getCell(1, 1);
  t.value = title;
  t.font = { bold: true, size: 13 };

  const header = ws.getRow(3);
  columns.forEach((c, i) => {
    const cell = header.getCell(i + 1);
    cell.value = c.header;
    cell.font = { bold: true, color: { argb: "FF3F3F46" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F4F5" } };
    cell.border = { bottom: { style: "thin", color: { argb: "FFD4D4D8" } } };
    cell.alignment = { vertical: "middle", wrapText: true };
    ws.getColumn(i + 1).width = c.width;
  });
  header.height = 22;

  rows.forEach((r, ri) => {
    const row = ws.getRow(4 + ri);
    columns.forEach((c, ci) => {
      const cell = row.getCell(ci + 1);
      const v = c.value(r);
      cell.value = c.percent && typeof v === "number" ? v / 100 : v;
      if (c.money) cell.numFmt = '#,##0" so\'m"';
      if (c.percent) cell.numFmt = "0%";
    });
  });

  if (rows.length) ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3 + rows.length, column: columns.length } };
  return ws;
}

export async function workbookResponse(wb: ExcelJS.Workbook, filename: string) {
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "no-store",
    },
  });
}

export function newWorkbook() {
  const wb = new ExcelJS.Workbook();
  wb.creator = "O'quv markaz platformasi";
  wb.created = new Date();
  return wb;
}
