"use server";

import ExcelJS from "exceljs";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { todayTashkent } from "@/lib/format";

export type ImportRow = {
  row: number;
  full_name: string;
  phone: string | null;
  parent_name: string | null;
  parent_phone: string;
  birth_date: string | null;
  group_name: string | null;
  group_id: string | null;
  note: string | null;
  errors: string[];
  warnings: string[];
};

function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("text" in v && typeof v.text === "string") return v.text;
    if ("result" in v) return cellText(v.result as ExcelJS.CellValue);
    return "";
  }
  return String(v).trim();
}

function parseDate(v: ExcelJS.CellValue): { value: string | null; error?: string } {
  if (v === null || v === undefined || v === "") return { value: null };
  if (v instanceof Date) return { value: v.toISOString().slice(0, 10) };
  if (typeof v === "number") {
    // Excel seriya raqami
    const d = new Date(Math.round((v - 25569) * 864e5));
    return { value: d.toISOString().slice(0, 10) };
  }
  const s = cellText(v);
  let m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (m) return { value: `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` };
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return { value: s };
  return { value: null, error: `Sana noto'g'ri: «${s}» (KK.OO.YYYY ko'rinishida yozing)` };
}

function normPhone(s: string) {
  const digits = s.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 9) return `+998 ${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 7)} ${digits.slice(7)}`;
  if (digits.length === 12 && digits.startsWith("998"))
    return `+998 ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8, 10)} ${digits.slice(10)}`;
  return s.trim();
}

/** 1-qadam: faylni o'qib, har bir qatorni tekshirish (bazaga hech narsa yozilmaydi) */
export async function previewImport(formData: FormData): Promise<{ error?: string; rows?: ImportRow[] }> {
  await requireAdmin();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Faylni tanlang" };
  if (file.size > 4 * 1024 * 1024) return { error: "Fayl 4 MB dan katta bo'lmasligi kerak" };
  if (!/\.xlsx$/i.test(file.name)) return { error: "Faqat .xlsx formatidagi Excel fayl qabul qilinadi" };

  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(await file.arrayBuffer());
  } catch {
    return { error: "Faylni o'qib bo'lmadi. U haqiqiy .xlsx fayl ekanini tekshiring." };
  }
  const ws = wb.worksheets[0];
  if (!ws) return { error: "Faylda varaq yo'q" };

  // Sarlavha qatorini topish: "Ism" so'zi bor birinchi qator
  let headerRow = 1;
  for (let r = 1; r <= Math.min(ws.rowCount, 10); r++) {
    if (/ism/i.test(cellText(ws.getRow(r).getCell(1).value))) {
      headerRow = r;
      break;
    }
  }

  const supabase = await createClient();
  const [{ data: groups }, { data: existing }] = await Promise.all([
    supabase.from("groups").select("id, name").eq("status", "active"),
    fetchAll((a, b) => supabase.from("students").select("id, full_name, parent_phone").order("id").range(a, b)).then((data) => ({ data })),
  ]);
  const groupByName = new Map((groups ?? []).map((g) => [g.name.trim().toLowerCase(), g.id]));
  const existingKeys = new Set((existing ?? []).map((s) => `${s.full_name.trim().toLowerCase()}|${s.parent_phone.replace(/\D/g, "")}`));
  const seen = new Set<string>();

  const rows: ImportRow[] = [];
  for (let r = headerRow + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const vals = [1, 2, 3, 4, 5, 6, 7].map((c) => row.getCell(c).value);
    if (vals.every((v) => cellText(v) === "")) continue;
    if (rows.length >= 1000) return { error: "Bir martada 1000 tadan ko'p qator yuklab bo'lmaydi" };

    const errors: string[] = [];
    const warnings: string[] = [];
    const full_name = cellText(vals[0]).replace(/\s+/g, " ");
    // Shablondagi namuna qatori yuklanmaydi (K-03)
    if (/^namuna\b/i.test(full_name)) continue;
    const parent_phone = normPhone(cellText(vals[3]));
    const date = parseDate(vals[4]);
    const group_name = cellText(vals[5]) || null;
    const group_id = group_name ? (groupByName.get(group_name.toLowerCase()) ?? null) : null;

    if (!full_name) errors.push("Ism-familiya yo'q");
    if (!parent_phone) errors.push("Ota-ona telefoni yo'q");
    if (date.error) errors.push(date.error);
    if (group_name && !group_id) warnings.push(`«${group_name}» guruhi topilmadi — guruhsiz qo'shiladi`);

    const key = `${full_name.toLowerCase()}|${parent_phone.replace(/\D/g, "")}`;
    if (full_name && parent_phone) {
      if (existingKeys.has(key)) errors.push("Bu o'quvchi bazada allaqachon bor");
      else if (seen.has(key)) errors.push("Faylda takrorlangan");
      seen.add(key);
    }

    rows.push({
      row: r,
      full_name,
      phone: normPhone(cellText(vals[1])) || null,
      parent_name: cellText(vals[2]) || null,
      parent_phone,
      birth_date: date.value,
      group_name,
      group_id,
      note: cellText(vals[6]) || null,
      errors,
      warnings,
    });
  }
  if (!rows.length) return { error: "Faylda o'quvchi topilmadi. Shablondagi ustunlar tartibida to'ldiring." };
  return { rows };
}

/** 2-qadam: xatosiz qatorlarni bazaga yozish */
export async function commitImport(rows: ImportRow[]): Promise<{ error?: string; inserted?: number }> {
  await requireAdmin();
  const valid = rows.filter((r) => r.errors.length === 0 && r.full_name && r.parent_phone);
  if (!valid.length) return { error: "Yuklash uchun to'g'ri qator yo'q" };

  const supabase = await createClient();
  const withIds = valid.map((r) => ({ ...r, id: crypto.randomUUID() }));
  const { data: inserted, error } = await supabase
    .from("students")
    .insert(
      withIds.map((r) => ({
        id: r.id,
        full_name: r.full_name,
        phone: r.phone,
        parent_name: r.parent_name,
        parent_phone: r.parent_phone,
        birth_date: r.birth_date,
        note: r.note,
      })),
    )
    .select("id");
  if (error || !inserted) return { error: error?.message ?? "Saqlab bo'lmadi" };

  const today = todayTashkent();
  const memberships = withIds
    .map((r) => (r.group_id ? { group_id: r.group_id, student_id: r.id, joined_at: today } : null))
    .filter((m): m is { group_id: string; student_id: string; joined_at: string } => m !== null);
  if (memberships.length) {
    const { error: e2 } = await supabase.from("group_students").insert(memberships);
    if (e2) return { error: `O'quvchilar qo'shildi, lekin guruhlarga biriktirishda xato: ${e2.message}`, inserted: inserted.length };
    await supabase.rpc("generate_monthly_charges", { p_month: today });
  }

  revalidatePath("/students");
  revalidatePath("/");
  return { inserted: inserted.length };
}
