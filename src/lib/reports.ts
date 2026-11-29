import type { SupabaseClient } from "@supabase/supabase-js";
import { chunk, fetchAll } from "./supabase/fetch-all";
import { isAssigned } from "./homework";
import { monthStart, shiftMonth } from "./format";

export type ReportFilter = { groupIds: string[]; from: string; to: string };

const NONE = "00000000-0000-0000-0000-000000000000";
const ids = (a: string[]) => (a.length ? a : [NONE]);

export type AttendanceRow = {
  studentId: string;
  name: string;
  group: string;
  lessons: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
  pct: number | null;
};

/** Davomat hisoboti: o'quvchi × guruh kesimida */
export async function attendanceReport(supabase: SupabaseClient, f: ReportFilter): Promise<AttendanceRow[]> {
  const data = await fetchAll((a, b) =>
    supabase
      .from("attendance")
      .select("id, student_id, status, lesson:lessons!inner(date, group_id, status, group:groups!inner(name)), student:students!inner(full_name)")
      .gte("lesson.date", f.from)
      .lte("lesson.date", f.to)
      .in("lesson.group_id", ids(f.groupIds))
      .order("id")
      .range(a, b),
  );

  type R = { student_id: string; status: string; lesson: { group_id: string; status: string; group: { name: string } }; student: { full_name: string } };
  const map = new Map<string, AttendanceRow>();
  for (const r of (data ?? []) as unknown as R[]) {
    if (r.lesson.status === "cancelled") continue;
    const key = `${r.student_id}:${r.lesson.group_id}`;
    let row = map.get(key);
    if (!row) {
      row = { studentId: r.student_id, name: r.student.full_name, group: r.lesson.group.name, lessons: 0, present: 0, late: 0, absent: 0, excused: 0, pct: null };
      map.set(key, row);
    }
    row.lessons++;
    if (r.status === "present") row.present++;
    else if (r.status === "late") row.late++;
    else if (r.status === "absent") row.absent++;
    else row.excused++;
  }
  for (const row of map.values()) {
    const counted = row.lessons - row.excused;
    row.pct = counted ? Math.round(((row.present + row.late) / counted) * 100) : null;
  }
  return [...map.values()].sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
}

export type HomeworkRow = {
  studentId: string;
  name: string;
  group: string;
  assigned: number;
  done: number;
  partial: number;
  missed: number;
  unchecked: number;
  late: number;
  pct: number | null;
  avgScore: number | null;
};

/** V-06: vazifalar hisoboti — bajarish foizi va o'rtacha ball (maksimalga nisbatan %) */
export async function homeworkReport(supabase: SupabaseClient, f: ReportFilter): Promise<HomeworkRow[]> {
  const homeworks = await fetchAll((a, b) =>
    supabase
      .from("homeworks")
      .select("id, group_id, given_at, due_date, max_score, group:groups(name)")
      .in("group_id", ids(f.groupIds))
      .gte("due_date", f.from)
      .lte("due_date", f.to)
      .order("id")
      .range(a, b),
  );
  if (!homeworks.length) return [];

  const [members, resultChunks] = await Promise.all([
    fetchAll((a, b) =>
      supabase
        .from("group_students")
        .select("id, group_id, student_id, joined_at, left_at, student:students!inner(full_name, status)")
        .in("group_id", [...new Set(homeworks.map((h) => h.group_id))])
        .order("id")
        .range(a, b),
    ),
    Promise.all(
      chunk(homeworks.map((h) => h.id)).map((part) =>
        fetchAll((a, b) =>
          supabase.from("homework_results").select("id, homework_id, student_id, status, score, is_late").in("homework_id", part).order("id").range(a, b),
        ),
      ),
    ),
  ]);
  const results = resultChunks.flat();

  type M = { group_id: string; student_id: string; joined_at: string; left_at: string | null; student: { full_name: string; status: string } };
  const res = new Map((results ?? []).map((r) => [`${r.homework_id}:${r.student_id}`, r]));
  const map = new Map<string, HomeworkRow & { scoreSum: number; scoreN: number }>();

  for (const h of homeworks) {
    const groupName = (h.group as unknown as { name: string }).name;
    for (const m of (members ?? []) as unknown as M[]) {
      const r = res.get(`${h.id}:${m.student_id}`);
      if (!isAssigned(m, h) || (!r && m.student.status !== "active")) continue;
      const key = `${m.student_id}:${h.group_id}`;
      let row = map.get(key);
      if (!row) {
        row = { studentId: m.student_id, name: m.student.full_name, group: groupName, assigned: 0, done: 0, partial: 0, missed: 0, unchecked: 0, late: 0, pct: null, avgScore: null, scoreSum: 0, scoreN: 0 };
        map.set(key, row);
      }
      row.assigned++;
      if (!r) row.unchecked++;
      else {
        if (r.status === "done") row.done++;
        else if (r.status === "partial") row.partial++;
        else row.missed++;
        if (r.is_late) row.late++;
        if (r.score !== null && h.max_score) {
          row.scoreSum += (r.score / h.max_score) * 100;
          row.scoreN++;
        }
      }
    }
  }
  return [...map.values()]
    .map(({ scoreSum, scoreN, ...row }) => {
      const checked = row.done + row.partial + row.missed;
      return {
        ...row,
        pct: checked ? Math.round(((row.done + row.partial * 0.5) / checked) * 100) : null,
        avgScore: scoreN ? Math.round(scoreSum / scoreN) : null,
      };
    })
    .sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
}

export type DebtMonthRow = { month: string; charged: number; paid: number; remaining: number; collected: number };
export type DebtorRow = { studentId: string; name: string; groups: string; parentPhone: string; months: number; debt: number };

/** Qarzdorlik hisoboti: oylar bo'yicha va qarzdorlar ro'yxati (faqat admin — RLS) */
export async function debtReport(supabase: SupabaseClient, f: ReportFilter) {
  const from = monthStart(f.from);
  const to = monthStart(f.to);
  const [charges, payments, balances, memberships] = await Promise.all([
    fetchAll((a, b) =>
      supabase
        .from("charge_status")
        .select("id, student_id, group_id, month, amount, paid_amount, remaining")
        .in("group_id", ids(f.groupIds))
        .gte("month", from)
        .lte("month", to)
        .order("id")
        .range(a, b),
    ),
    fetchAll((a, b) =>
      supabase.from("payments").select("id, student_id, amount, paid_at").eq("is_cancelled", false).gte("paid_at", f.from).lte("paid_at", f.to).order("id").range(a, b),
    ),
    fetchAll((a, b) =>
      supabase.from("student_balances").select("student_id, full_name, parent_phone, debt, unpaid_months").gt("debt", 0).order("student_id").range(a, b),
    ),
    fetchAll((a, b) =>
      supabase.from("group_students").select("id, student_id, group_id, left_at, group:groups(name)").in("group_id", ids(f.groupIds)).order("id").range(a, b),
    ),
  ]);

  const inScope = new Set((memberships ?? []).map((m) => m.student_id));
  const months: DebtMonthRow[] = [];
  for (let m = from; m <= to; m = shiftMonth(m, 1)) {
    const cs = (charges ?? []).filter((c) => c.month === m);
    const ps = (payments ?? []).filter((p) => p.paid_at.slice(0, 7) === m.slice(0, 7) && inScope.has(p.student_id));
    months.push({
      month: m,
      charged: cs.reduce((s, c) => s + c.amount, 0),
      paid: cs.reduce((s, c) => s + c.paid_amount, 0),
      remaining: cs.reduce((s, c) => s + c.remaining, 0),
      collected: ps.reduce((s, p) => s + p.amount, 0),
    });
  }

  const groupsOf = new Map<string, string[]>();
  for (const m of memberships ?? []) {
    if (m.left_at) continue;
    groupsOf.set(m.student_id, [...(groupsOf.get(m.student_id) ?? []), (m.group as unknown as { name: string }).name]);
  }
  const debtors: DebtorRow[] = (balances ?? [])
    .filter((b) => inScope.has(b.student_id))
    .map((b) => ({
      studentId: b.student_id,
      name: b.full_name,
      groups: (groupsOf.get(b.student_id) ?? []).join(", "),
      parentPhone: b.parent_phone,
      months: b.unpaid_months,
      debt: b.debt,
    }))
    .sort((a, b) => b.debt - a.debt);

  return { months, debtors };
}
