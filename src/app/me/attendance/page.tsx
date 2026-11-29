import type { Metadata } from "next";
import { getMyStudent } from "@/lib/cabinet";
import { createClient } from "@/lib/supabase/server";
import { Card, EmptyState, PageHeader, PeriodNav, Stat, cn } from "@/components/ui";
import { ATTENDANCE_STATUS, formatDate, formatMonth, monthEnd, monthStart, shiftMonth, todayTashkent } from "@/lib/format";

export const metadata: Metadata = { title: "Davomat" };

export default async function MyAttendance({ searchParams }: PageProps<"/me/attendance">) {
  const { profile, groups } = await getMyStudent();
  const sp = await searchParams;
  const thisMonth = monthStart(todayTashkent());
  const month = typeof sp.month === "string" && /^\d{4}-\d{2}-01$/.test(sp.month) && sp.month <= thisMonth ? sp.month : thisMonth;

  const supabase = await createClient();
  const { data } = await supabase
    .from("attendance")
    .select("status, lesson:lessons!inner(date, group_id, status)")
    .eq("student_id", profile.student_id)
    .gte("lesson.date", month)
    .lte("lesson.date", monthEnd(month));

  type A = { status: string; lesson: { date: string; group_id: string; status: string } };
  const rows = ((data ?? []) as unknown as A[]).filter((a) => a.lesson.status !== "cancelled").sort((a, b) => b.lesson.date.localeCompare(a.lesson.date));
  const groupName = new Map(groups.map((g) => [g.id, g.name]));
  const counted = rows.filter((a) => a.status !== "excused");
  const pct = counted.length ? Math.round((counted.filter((a) => a.status === "present" || a.status === "late").length / counted.length) * 100) : null;
  const count = (s: string) => rows.filter((a) => a.status === s).length;

  return (
    <>
      <PageHeader title="Davomat" />
      <Card className="mb-4">
        <PeriodNav prev={`/me/attendance?month=${shiftMonth(month, -1)}`} next={month < thisMonth ? `/me/attendance?month=${shiftMonth(month, 1)}` : null} label={formatMonth(month)} />
      </Card>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <Stat label="Davomat" value={pct === null ? "—" : `${pct}%`} tone={pct !== null && pct < 70 ? "danger" : "good"} />
        <Stat label="Keldi" value={count("present")} />
        <Stat label="Kechikdi" value={count("late")} tone={count("late") ? "warning" : "default"} />
        <Stat label="Kelmadi" value={count("absent")} tone={count("absent") ? "danger" : "default"} />
      </div>
      <Card>
        {rows.length === 0 ? (
          <EmptyState title="Bu oyda dars yo'q" />
        ) : (
          <ul className="divide-y divide-zinc-100">
            {rows.map((a, i) => (
              <li key={i} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span>
                  <span className="font-medium">{formatDate(a.lesson.date, false)}</span>
                  <span className="ml-2 text-zinc-500">{groupName.get(a.lesson.group_id)}</span>
                </span>
                <span className={cn("rounded px-2 py-0.5 text-xs font-medium", ATTENDANCE_STATUS[a.status].cls)}>{ATTENDANCE_STATUS[a.status].label}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
