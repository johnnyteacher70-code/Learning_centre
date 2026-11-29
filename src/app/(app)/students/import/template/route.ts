import { createClient } from "@/lib/supabase/server";
import { newWorkbook, workbookResponse } from "@/lib/excel";

const HEADERS = [
  { header: "Ism-familiya *", width: 28 },
  { header: "Telefon", width: 18 },
  { header: "Ota-ona ismi", width: 20 },
  { header: "Ota-ona telefoni *", width: 20 },
  { header: "Tug'ilgan sana", width: 16 },
  { header: "Guruh", width: 28 },
  { header: "Izoh", width: 30 },
];

/** O-06: o'quvchilarni yuklash uchun Excel shablon */
export async function GET() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return new Response("Kirish talab qilinadi", { status: 401 });
  const { data: me } = await supabase.from("profiles").select("role").eq("id", userId).single();
  if (me?.role !== "admin") return new Response("Ruxsat yo'q", { status: 403 });
  const { data: groups } = await supabase.from("groups").select("name").eq("status", "active").order("name");

  const wb = newWorkbook();
  const ws = wb.addWorksheet("O'quvchilar", { views: [{ state: "frozen", ySplit: 1 }] });
  HEADERS.forEach((h, i) => {
    const cell = ws.getRow(1).getCell(i + 1);
    cell.value = h.header;
    cell.font = { bold: true };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEF2FF" } };
    ws.getColumn(i + 1).width = h.width;
  });
  ws.getColumn(2).numFmt = "@";
  ws.getColumn(4).numFmt = "@";
  ws.getColumn(5).numFmt = "@";
  ws.addRow(["Namuna: Ali Valiyev", "+998 90 123 45 67", "Vali aka", "+998 91 765 43 21", "15.03.2012", groups?.[0]?.name ?? "", "Bu qatorni o'chiring"]);
  ws.getRow(2).font = { italic: true, color: { argb: "FF71717A" } };

  // Guruh ustunida ro'yxatdan tanlash
  if (groups?.length) {
    const list = wb.addWorksheet("Guruhlar");
    list.getColumn(1).width = 32;
    groups.forEach((g, i) => (list.getCell(i + 1, 1).value = g.name));
    for (let r = 2; r <= 1000; r++) {
      ws.getCell(r, 6).dataValidation = {
        type: "list",
        allowBlank: true,
        formulae: [`Guruhlar!$A$1:$A$${groups.length}`],
        showErrorMessage: false,
      };
    }
  }

  const help = wb.addWorksheet("Yo'riqnoma");
  help.getColumn(1).width = 100;
  [
    "O'quvchilarni yuklash bo'yicha yo'riqnoma",
    "",
    "1. «O'quvchilar» varag'ini to'ldiring. Har bir qator — bitta o'quvchi.",
    "2. * belgili ustunlar majburiy: Ism-familiya va Ota-ona telefoni.",
    "3. Tug'ilgan sana: KK.OO.YYYY (masalan, 15.03.2012).",
    "4. Guruh: ro'yxatdan tanlang yoki platformadagi nom bilan aynan bir xil yozing. Bo'sh qoldirsangiz, o'quvchi guruhsiz qo'shiladi.",
    "5. Namuna qatorini (2-qator) o'chiring yoki o'rniga o'z ma'lumotingizni yozing.",
    "6. Platformada: O'quvchilar → Excel'dan yuklash → faylni tanlang. Yuklashdan oldin har bir qator tekshirib ko'rsatiladi.",
  ].forEach((line, i) => {
    help.getCell(i + 1, 1).value = line;
    if (i === 0) help.getCell(i + 1, 1).font = { bold: true, size: 13 };
  });

  return workbookResponse(wb, "oquvchilar_shablon.xlsx");
}
