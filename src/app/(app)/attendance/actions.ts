"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type AttendanceEntry = { student_id: string; status: "present" | "absent" | "late" | "excused" };

export async function saveAttendance(groupId: string, date: string, entries: AttendanceEntry[]) {
  const profile = await requireStaff();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Sana noto'g'ri" };
  const valid = new Set(["present", "absent", "late", "excused"]);
  if (!entries.length || entries.some((e) => !valid.has(e.status))) return { error: "Ma'lumot noto'g'ri" };

  const supabase = await createClient();
  const { data: lessonId, error: e1 } = await supabase.rpc("open_lesson", { p_group_id: groupId, p_date: date });
  if (e1 || !lessonId) return { error: e1?.message ?? "Darsni ochib bo'lmadi" };

  const now = new Date().toISOString();
  const { error: e2 } = await supabase.from("attendance").upsert(
    entries.map((e) => ({
      lesson_id: lessonId as string,
      student_id: e.student_id,
      status: e.status,
      marked_by: profile.id,
      marked_at: now,
    })),
    { onConflict: "lesson_id,student_id" },
  );
  if (e2) return { error: e2.message.includes("row-level security") ? "Bu sana uchun davomatni o'zgartirishga ruxsat yo'q" : e2.message };

  revalidatePath("/attendance");
  revalidatePath(`/groups/${groupId}`);
  revalidatePath("/");
  return { ok: true as const };
}

/** K-09: dars bo'lmadi (bekor qilish) yoki qayta tiklash */
export async function setLessonCancelled(groupId: string, date: string, cancelled: boolean) {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_lesson_cancelled", { p_group_id: groupId, p_date: date, p_cancelled: cancelled });
  if (error) return { error: error.message };
  revalidatePath("/attendance");
  revalidatePath(`/attendance/${groupId}`);
  revalidatePath(`/groups/${groupId}`);
  revalidatePath("/");
  return { ok: true as const };
}

function revalidateLesson(groupId: string) {
  revalidatePath("/attendance");
  revalidatePath(`/attendance/${groupId}`);
  revalidatePath(`/groups/${groupId}`);
  revalidatePath("/");
}

/** Darsni boshlash (faqat bugungi dars) */
export async function startLesson(groupId: string) {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_lesson_phase", { p_group_id: groupId, p_phase: "start" });
  if (error) return { error: error.message };
  revalidateLesson(groupId);
  return { ok: true as const };
}

/** Davomatni saqlab, darsni tugatish */
export async function finishLesson(groupId: string, entries: AttendanceEntry[]) {
  await requireStaff();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(new Date());
  const saved = await saveAttendance(groupId, today, entries);
  if ("error" in saved && saved.error) return saved;
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_lesson_phase", { p_group_id: groupId, p_phase: "finish" });
  if (error) return { error: error.message };
  revalidateLesson(groupId);
  return { ok: true as const };
}

/** Tugagan darsni qayta ochish (o'sha kuni) */
export async function reopenLesson(groupId: string) {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_lesson_phase", { p_group_id: groupId, p_phase: "reopen" });
  if (error) return { error: error.message };
  revalidateLesson(groupId);
  return { ok: true as const };
}
