import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAll } from "./supabase/fetch-all";
import { addDays, isoWeekday, todayTashkent } from "./format";

export type AbsenceAlert = { studentId: string; name: string; groupId: string; groupName: string; streak: number };
export type UnmarkedLesson = { groupId: string; groupName: string; startTime: string | null; teacher?: string };

/**
 * D-07: ketma-ket N ta darsni sababsiz qoldirgan o'quvchilar.
 * Har bir guruh bo'yicha oxirgi davomatlardan boshlab "absent" ketma-ketligi sanaladi.
 */
export async function getAbsenceAlerts(
  supabase: SupabaseClient,
  threshold: number,
  groupIds?: string[],
): Promise<AbsenceAlert[]> {
  const since = addDays(todayTashkent(), -60);
  const data = await fetchAll((a, b) => {
    let q = supabase
      .from("attendance")
      .select("id, student_id, status, lesson:lessons!inner(date, group_id, status, group:groups!inner(name, status)), student:students!inner(full_name, status)")
      .gte("lesson.date", since)
      .eq("lesson.group.status", "active")
      .eq("student.status", "active");
    if (groupIds) q = q.in("lesson.group_id", groupIds.length ? groupIds : ["00000000-0000-0000-0000-000000000000"]);
    return q.order("id").range(a, b);
  });

  type Row = {
    student_id: string;
    status: string;
    lesson: { date: string; group_id: string; status: string; group: { name: string } };
    student: { full_name: string };
  };
  const rows = ((data ?? []) as unknown as Row[]).filter((r) => r.lesson.status !== "cancelled");
  rows.sort((a, b) => b.lesson.date.localeCompare(a.lesson.date));

  const streaks = new Map<string, AbsenceAlert & { broken: boolean }>();
  for (const r of rows) {
    const key = `${r.student_id}:${r.lesson.group_id}`;
    let s = streaks.get(key);
    if (!s) {
      s = { studentId: r.student_id, name: r.student.full_name, groupId: r.lesson.group_id, groupName: r.lesson.group.name, streak: 0, broken: false };
      streaks.set(key, s);
    }
    if (s.broken) continue;
    if (r.status === "absent") s.streak++;
    else if (r.status !== "excused") s.broken = true;
  }
  return [...streaks.values()]
    .filter((s) => s.streak >= threshold)
    .sort((a, b) => b.streak - a.streak)
    .map((s) => ({ studentId: s.studentId, name: s.name, groupId: s.groupId, groupName: s.groupName, streak: s.streak }));
}

/** D-08: bugun dars bo'lishi kerak, lekin davomat qilinmagan guruhlar */
export async function getUnmarkedToday(supabase: SupabaseClient, teacherId?: string): Promise<{ scheduled: number; unmarked: UnmarkedLesson[] }> {
  const today = todayTashkent();
  const wd = isoWeekday(today);
  const { data: holiday } = await supabase.from("holidays").select("date").eq("date", today).maybeSingle();
  if (holiday) return { scheduled: 0, unmarked: [] };
  let q = supabase
    .from("groups")
    .select("id, name, start_time, weekdays, teacher:profiles(full_name)")
    .eq("status", "active")
    .contains("weekdays", [wd]);
  if (teacherId) q = q.eq("teacher_id", teacherId);
  const { data: groups } = await q;
  const ids = (groups ?? []).map((g) => g.id);
  if (!ids.length) return { scheduled: 0, unmarked: [] };
  const { data: lessons } = await supabase.from("lessons").select("group_id, status, attendance(id)").eq("date", today).in("group_id", ids);
  const done = new Set((lessons ?? []).filter((l) => l.status === "cancelled" || l.attendance.length).map((l) => l.group_id));
  const unmarked = (groups ?? [])
    .filter((g) => !done.has(g.id))
    .map((g) => ({
      groupId: g.id,
      groupName: g.name,
      startTime: g.start_time,
      teacher: (g.teacher as unknown as { full_name: string } | null)?.full_name,
    }))
    .sort((a, b) => (a.startTime ?? "").localeCompare(b.startTime ?? ""));
  return { scheduled: ids.length, unmarked };
}
