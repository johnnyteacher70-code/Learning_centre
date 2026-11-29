import type { SupabaseClient } from "@supabase/supabase-js";
import { chunk, fetchAll } from "./supabase/fetch-all";

export const HOMEWORK_STATUS: Record<string, { label: string; short: string; cls: string; on: string }> = {
  done: { label: "Bajardi", short: "✓", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200", on: "bg-emerald-600 text-white border-emerald-600" },
  partial: { label: "Qisman", short: "½", cls: "bg-amber-50 text-amber-700 ring-amber-200", on: "bg-amber-500 text-white border-amber-500" },
  missed: { label: "Bajarmadi", short: "✕", cls: "bg-red-50 text-red-700 ring-red-200", on: "bg-red-600 text-white border-red-600" },
};

type Member = { group_id: string; student_id: string; joined_at: string; left_at: string | null };

/** Vazifa kimlarga tegishli: berilgan paytda guruhda bo'lgan va muddatgacha qo'shilganlar */
export function isAssigned(m: Member, hw: { group_id: string; given_at: string; due_date: string }) {
  return m.group_id === hw.group_id && m.joined_at <= hw.due_date && (!m.left_at || m.left_at > hw.given_at);
}

/** Vazifalar ro'yxati uchun: nechta o'quvchiga tegishli va nechtasi tekshirilgan */
export async function homeworkProgress(
  supabase: SupabaseClient,
  homeworks: { id: string; group_id: string; given_at: string; due_date: string }[],
) {
  const groupIds = [...new Set(homeworks.map((h) => h.group_id))];
  const ids = homeworks.map((h) => h.id);
  if (!ids.length) return new Map<string, { assigned: number; checked: number; done: number }>();

  const [members, resultChunks] = await Promise.all([
    fetchAll((a, b) =>
      supabase.from("group_students").select("id, group_id, student_id, joined_at, left_at, student:students!inner(status)").in("group_id", groupIds).order("id").range(a, b),
    ),
    Promise.all(
      chunk(ids).map((part) =>
        fetchAll((a, b) => supabase.from("homework_results").select("id, homework_id, student_id, status").in("homework_id", part).order("id").range(a, b)),
      ),
    ),
  ]);
  const results = resultChunks.flat();

  const byHw = new Map<string, { student_id: string; status: string }[]>();
  for (const r of results ?? []) byHw.set(r.homework_id, [...(byHw.get(r.homework_id) ?? []), r]);

  const out = new Map<string, { assigned: number; checked: number; done: number }>();
  for (const h of homeworks) {
    const assignedIds = new Set(
      ((members ?? []) as unknown as (Member & { student: { status: string } })[])
        .filter((m) => isAssigned(m, h) && m.student.status === "active")
        .map((m) => m.student_id),
    );
    const res = byHw.get(h.id) ?? [];
    for (const r of res) assignedIds.add(r.student_id);
    out.set(h.id, {
      assigned: assignedIds.size,
      checked: res.length,
      done: res.filter((r) => r.status === "done").length,
    });
  }
  return out;
}

export type HomeworkAlert = { studentId: string; name: string; groupName: string; missed: number };

/** V-07: oxirgi N ta vazifani bajarmagan o'quvchilar */
export async function getHomeworkAlerts(supabase: SupabaseClient, threshold: number, groupIds?: string[]): Promise<HomeworkAlert[]> {
  const since = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
  const data = await fetchAll((a, b) => {
    let q = supabase
      .from("homework_results")
      .select("id, student_id, status, homework:homeworks!inner(due_date, group_id, group:groups!inner(name, status)), student:students!inner(full_name, status)")
      .gte("homework.due_date", since)
      .eq("homework.group.status", "active")
      .eq("student.status", "active");
    if (groupIds) q = q.in("homework.group_id", groupIds.length ? groupIds : ["00000000-0000-0000-0000-000000000000"]);
    return q.order("id").range(a, b);
  });

  type Row = {
    student_id: string;
    status: string;
    homework: { due_date: string; group_id: string; group: { name: string } };
    student: { full_name: string };
  };
  const rows = ((data ?? []) as unknown as Row[]).sort((a, b) => b.homework.due_date.localeCompare(a.homework.due_date));
  const streak = new Map<string, HomeworkAlert & { broken: boolean }>();
  for (const r of rows) {
    const key = `${r.student_id}:${r.homework.group_id}`;
    let s = streak.get(key);
    if (!s) {
      s = { studentId: r.student_id, name: r.student.full_name, groupName: r.homework.group.name, missed: 0, broken: false };
      streak.set(key, s);
    }
    if (s.broken) continue;
    if (r.status === "missed") s.missed++;
    else s.broken = true;
  }
  return [...streak.values()]
    .filter((s) => s.missed >= threshold)
    .sort((a, b) => b.missed - a.missed)
    .map((s) => ({ studentId: s.studentId, name: s.name, groupName: s.groupName, missed: s.missed }));
}
