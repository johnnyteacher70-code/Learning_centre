import { cache } from "react";
import { requireStudent } from "./auth";
import { createClient } from "./supabase/server";

export type MyGroup = {
  id: string;
  name: string;
  subject: string | null;
  weekdays: number[];
  start_time: string | null;
  teacher: string | null;
  joined_at: string;
  left_at: string | null;
};

/** Kabinet egasining o'quvchisi va guruhlari (RLS faqat o'z ma'lumotini beradi) */
export const getMyStudent = cache(async () => {
  const profile = await requireStudent();
  const supabase = await createClient();
  const [{ data: student }, { data: memberships }] = await Promise.all([
    supabase.from("students").select("id, full_name, status, parent_name, parent_phone").eq("id", profile.student_id).single(),
    supabase
      .from("group_students")
      .select("joined_at, left_at, group:groups(id, name, subject, weekdays, start_time, status, teacher:profiles(full_name))")
      .eq("student_id", profile.student_id),
  ]);

  type G = { id: string; name: string; subject: string | null; weekdays: number[]; start_time: string | null; status: string; teacher: { full_name: string } | null };
  const groups: MyGroup[] = (memberships ?? [])
    .map((m) => ({ m, g: m.group as unknown as G | null }))
    .filter(({ g }) => g)
    .map(({ m, g }) => ({
      id: g!.id,
      name: g!.name,
      subject: g!.subject,
      weekdays: g!.weekdays,
      start_time: g!.start_time,
      teacher: g!.teacher?.full_name ?? null,
      joined_at: m.joined_at,
      left_at: m.left_at,
    }));

  return { profile, student, groups, activeGroups: groups.filter((g) => !g.left_at) };
});
