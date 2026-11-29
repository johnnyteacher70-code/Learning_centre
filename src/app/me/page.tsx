import Link from "next/link";
import { getMyStudent } from "@/lib/cabinet";
import { createClient } from "@/lib/supabase/server";
import { HOMEWORK_STATUS } from "@/lib/homework";
import { Badge, Card, CardHeader, EmptyState, Stat, cn } from "@/components/ui";
import { ATTENDANCE_STATUS, addDays, formatDate, formatMoney, formatTime, formatWeekdays, todayTashkent } from "@/lib/format";

export default async function CabinetHome() {
  const { student, activeGroups, profile } = await getMyStudent();
  const supabase = await createClient();
  const today = todayTashkent();
  const groupIds = activeGroups.map((g) => g.id);

  const [{ data: balance }, { data: attendance }, { data: homeworks }, { data: results }] = await Promise.all([
    supabase.from("student_balances").select("debt, unpaid_months").eq("student_id", profile.student_id).maybeSingle(),
    supabase
      .from("attendance")
      .select("status, lesson:lessons!inner(date, group_id, status)")
      .eq("student_id", profile.student_id)
      .gte("lesson.date", addDays(today, -30)),
    groupIds.length
      ? supabase.from("homeworks").select("id, title, group_id, due_date").in("group_id", groupIds).gte("due_date", addDays(today, -14)).order("due_date")
      : Promise.resolve({ data: [] as { id: string; title: string; group_id: string; due_date: string }[] }),
    supabase.from("homework_results").select("homework_id, status, score").eq("student_id", profile.student_id),
  ]);

  type A = { status: string; lesson: { date: string; group_id: string; status: string } };
  const att = ((attendance ?? []) as unknown as A[]).filter((a) => a.lesson.status !== "cancelled");
  const counted = att.filter((a) => a.status !== "excused");
  const pct = counted.length ? Math.round((counted.filter((a) => a.status === "present" || a.status === "late").length / counted.length) * 100) : null;
  const recent = [...att].sort((a, b) => b.lesson.date.localeCompare(a.lesson.date)).slice(0, 5);
  const groupName = new Map(activeGroups.map((g) => [g.id, g.name]));
  const resultBy = new Map((results ?? []).map((r) => [r.homework_id, r]));
  const upcoming = (homeworks ?? []).filter((h) => h.due_date >= today);
  const debt = balance?.debt ?? 0;

  return (
    <>
      <div className="mb-5">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{student?.full_name}</h1>
        <p className="mt-1 text-sm text-zinc-500">{formatDate(today)}</p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Stat
          label={debt < 0 ? "Oldindan to'lov" : "To'lanishi kerak"}
          value={formatMoney(Math.abs(debt))}
          tone={debt > 0 ? "danger" : "good"}
          hint={debt > 0 ? `${balance?.unpaid_months ?? 0} oy to'liq to'lanmagan` : "Qarz yo'q"}
          href="/me/payments"
        />
        <Stat label="Davomat (30 kun)" value={pct === null ? "—" : `${pct}%`} tone={pct !== null && pct < 70 ? "danger" : "default"} href="/me/attendance" />
        <Stat label="Topshirilishi kerak" value={`${upcoming.filter((h) => !resultBy.has(h.id)).length} vazifa`} href="/me/homework" />
      </div>

      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Guruhlar va dars jadvali" />
          {activeGroups.length === 0 ? (
            <EmptyState title="Hozircha guruhda emas" />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {activeGroups.map((g) => (
                <li key={g.id} className="px-4 py-3 text-sm">
                  <p className="font-medium">{g.name}</p>
                  <p className="text-xs text-zinc-500">
                    {formatWeekdays(g.weekdays)} {formatTime(g.start_time)}
                    {g.teacher && ` · ${g.teacher}`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Yaqin vazifalar" actions={<Link href="/me/homework" className="text-sm text-indigo-700 hover:underline">Hammasi</Link>} />
          {upcoming.length === 0 ? (
            <EmptyState title="Muddati kelayotgan vazifa yo'q" />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {upcoming.slice(0, 5).map((h) => {
                const r = resultBy.get(h.id);
                return (
                  <li key={h.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{h.title}</span>
                      <span className="text-xs text-zinc-500">
                        {groupName.get(h.group_id)} · {h.due_date === today ? "bugun" : formatDate(h.due_date, false)}
                      </span>
                    </span>
                    {r ? (
                      <Badge className={HOMEWORK_STATUS[r.status].cls}>{HOMEWORK_STATUS[r.status].label}</Badge>
                    ) : (
                      <Badge className="bg-amber-50 text-amber-700 ring-amber-200">Topshirish kerak</Badge>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Oxirgi darslar" actions={<Link href="/me/attendance" className="text-sm text-indigo-700 hover:underline">Hammasi</Link>} />
          {recent.length === 0 ? (
            <EmptyState title="Oxirgi 30 kunda dars yo'q" />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {recent.map((a, i) => (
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
      </div>
    </>
  );
}
