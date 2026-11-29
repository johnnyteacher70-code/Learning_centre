"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getProfile, requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { str, todayTashkent } from "@/lib/format";
import type { FormState } from "@/components/form";

export type HomeworkInput = {
  group_id: string;
  title: string;
  description: string | null;
  given_at: string;
  due_date: string;
  max_score: number | null;
  file_path: string | null;
  file_name: string | null;
};

function validate(h: HomeworkInput) {
  if (!h.group_id) return "Guruhni tanlang";
  if (!h.title.trim()) return "Vazifa sarlavhasini kiriting";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(h.due_date)) return "Topshirish muddatini kiriting";
  if (h.due_date < h.given_at) return "Muddat berilgan sanadan oldin bo'lishi mumkin emas";
  if (h.max_score !== null && !(h.max_score >= 1 && h.max_score <= 1000)) return "Maksimal ball 1 dan 1000 gacha bo'lishi kerak";
  return null;
}

/** V-01: vazifa yaratish (fayl brauzerdan to'g'ridan-to'g'ri Storage'ga yuklanadi) */
export async function createHomework(input: HomeworkInput): Promise<{ error?: string; id?: string }> {
  await requireStaff();
  const h = { ...input, title: input.title.trim(), given_at: input.given_at || todayTashkent() };
  const err = validate(h);
  if (err) return { error: err };
  const supabase = await createClient();
  const { data, error } = await supabase.from("homeworks").insert(h).select("id").single();
  if (error) return { error: error.message.includes("row-level security") ? "Bu guruhga vazifa berishga ruxsat yo'q" : error.message };
  revalidatePath("/homework");
  revalidatePath(`/groups/${h.group_id}`);
  return { id: data.id };
}

export async function updateHomework(id: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireStaff();
  const maxRaw = str(formData.get("max_score"));
  const patch = {
    title: String(formData.get("title") ?? "").trim(),
    description: str(formData.get("description")),
    due_date: String(formData.get("due_date") ?? ""),
    max_score: maxRaw ? Number(maxRaw) : null,
  };
  if (!patch.title) return { error: "Sarlavhani kiriting" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(patch.due_date)) return { error: "Muddatni kiriting" };
  if (patch.max_score !== null && !(patch.max_score >= 1 && patch.max_score <= 1000)) return { error: "Maksimal ball 1 dan 1000 gacha" };
  const supabase = await createClient();
  const { error } = await supabase.from("homeworks").update(patch).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath(`/homework/${id}`);
  return { ok: "Saqlandi" };
}

export async function deleteHomework(id: string) {
  await requireStaff();
  const supabase = await createClient();
  const { data: hw } = await supabase.from("homeworks").select("group_id, file_path").eq("id", id).single();
  if (!hw) return;
  if (hw.file_path) await supabase.storage.from("homework").remove([hw.file_path]);
  await supabase.from("homeworks").delete().eq("id", id);
  revalidatePath("/homework");
  revalidatePath(`/groups/${hw.group_id}`);
  redirect("/homework");
}

export type ResultEntry = {
  student_id: string;
  status: "done" | "partial" | "missed" | null;
  score: number | null;
  is_late: boolean;
  comment: string | null;
};

/** V-03: natijalarni saqlash. status=null — tekshirilmagan (natija o'chiriladi). */
export async function saveResults(homeworkId: string, entries: ResultEntry[]) {
  const profile = await requireStaff();
  const supabase = await createClient();
  const { data: hw } = await supabase.from("homeworks").select("id, group_id, max_score").eq("id", homeworkId).single();
  if (!hw) return { error: "Vazifa topilmadi" };

  for (const e of entries) {
    if (e.score !== null && (e.score < 0 || (hw.max_score !== null && e.score > hw.max_score))) {
      return { error: `Ball 0 dan ${hw.max_score ?? "∞"} gacha bo'lishi kerak` };
    }
  }

  const toSave = entries.filter((e) => e.status);
  const toClear = entries.filter((e) => !e.status).map((e) => e.student_id);
  const now = new Date().toISOString();

  if (toSave.length) {
    const { error } = await supabase.from("homework_results").upsert(
      toSave.map((e) => ({
        homework_id: homeworkId,
        student_id: e.student_id,
        status: e.status!,
        score: e.score,
        is_late: e.is_late,
        comment: e.comment?.trim() || null,
        checked_by: profile.id,
        checked_at: now,
      })),
      { onConflict: "homework_id,student_id" },
    );
    if (error) return { error: error.message.includes("row-level security") ? "Ruxsat yo'q" : error.message };
  }
  if (toClear.length) {
    await supabase.from("homework_results").delete().eq("homework_id", homeworkId).in("student_id", toClear);
  }

  revalidatePath(`/homework/${homeworkId}`);
  revalidatePath("/homework");
  revalidatePath(`/groups/${hw.group_id}`);
  revalidatePath("/");
  return { ok: true as const };
}

/** Faylni yuklab olish uchun vaqtinchalik havola */
export async function getHomeworkFileUrl(homeworkId: string) {
  await getProfile();
  const supabase = await createClient();
  const { data: hw } = await supabase.from("homeworks").select("file_path, file_name").eq("id", homeworkId).single();
  if (!hw?.file_path) return { error: "Fayl yo'q" };
  const { data, error } = await supabase.storage.from("homework").createSignedUrl(hw.file_path, 60 * 10, { download: hw.file_name ?? true });
  if (error || !data) return { error: "Faylni ochib bo'lmadi" };
  return { url: data.signedUrl };
}
