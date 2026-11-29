import Link from "next/link";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { getAbsenceAlerts, getUnmarkedToday } from "@/lib/alerts";
import { getHomeworkAlerts, homeworkProgress, type HomeworkAlert } from "@/lib/homework";
import { Badge, Card, CardHeader, EmptyState, LinkButton, PageHeader, Stat } from "@/components/ui";
import { formatDate, formatMoney, formatMonth, formatTime, monthStart, todayTashkent } from "@/lib/format";

export default async function Dashboard() {
  const profile = await getProfile();
  return profile.role === "admin" ? <AdminDashboard name={profile.full_name} /> : <TeacherDashboard id={profile.id} name={profile.full_name} />;
}

async function AdminDashboard({ name }: { name: string }) {
  const supabase = await createClient();
  const today = todayTashkent();
  const thisMonth = monthStart(today);

  const { data: settings } = await supabase.from("settings").select("absence_threshold, debt_months_threshold").single();
  const absenceThreshold = settings?.absence_threshold ?? 3;
  const debtMonths = settings?.debt_months_threshold ?? 2;

  const [{ count: studentCount }, { count: groupCount }, { data: debtors }, { data: monthPayments }, unmarked, absences, hwAlerts] = await Promise.all([
    supabase.from("students").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("groups").select("id", { count: "exact", head: true }).eq("status", "active"),
    fetchAll((a, b) =>
      supabase.from("student_balances").select("student_id, full_name, debt, unpaid_months, parent_phone").gt("debt", 0).order("debt", { ascending: false }).order("student_id").range(a, b),
    ).then((data) => ({ data })),
    fetchAll((a, b) => supabase.from("payments").select("id, amount").eq("is_cancelled", false).gte("paid_at", thisMonth).order("id").range(a, b)).then((data) => ({ data })),
    getUnmarkedToday(supabase),
    getAbsenceAlerts(supabase, absenceThreshold),
    getHomeworkAlerts(supabase, 3),
  ]);

  const totalDebt = (debtors ?? []).reduce((s, d) => s + d.debt, 0);
  const paid = (monthPayments ?? []).reduce((s, p) => s + p.amount, 0);
  const longDebtors = (debtors ?? []).filter((d) => d.unpaid_months >= debtMonths);

  return (
    <>
      <PageHeader title={`Assalomu alaykum, ${name.split(" ")[0]}`} subtitle={formatDate(today)} />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Faol o'quvchilar" value={studentCount ?? 0} href="/students" />
        <Stat label="Faol guruhlar" value={groupCount ?? 0} href="/groups" />
        <Stat label="Umumiy qarz" value={formatMoney(totalDebt)} hint={`${debtors?.length ?? 0} ta qarzdor`} tone={totalDebt > 0 ? "danger" : "default"} href="/debts" />
        <Stat label={`${formatMonth(thisMonth)} to'lovlari`} value={formatMoney(paid)} tone="good" />
      </div>

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">E&apos;tibor talab qiladi</h2>
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <UnmarkedCard unmarked={unmarked.unmarked} scheduled={unmarked.scheduled} showTeacher />
        <AbsenceCard alerts={absences} threshold={absenceThreshold} />
        <HomeworkAlertCard alerts={hwAlerts} />
        <Card>
          <CardHeader
            title={`${debtMonths}+ oy qarzdorlar`}
            actions={<Link href="/debts?sort=months" className="text-sm text-indigo-700 hover:underline">Hammasi</Link>}
          />
          {longDebtors.length === 0 ? (
            <EmptyState title="Uzoq muddatli qarzdor yo'q" />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {longDebtors.slice(0, 8).map((d) => (
                <li key={d.student_id}>
                  <Link href={`/students/${d.student_id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-zinc-50">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{d.full_name}</span>
                      <span className="text-xs text-zinc-500">{d.unpaid_months} oy</span>
                    </span>
                    <span className="font-semibold tabular-nums text-red-600">{formatMoney(d.debt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

async function TeacherDashboard({ id, name }: { id: string; name: string }) {
  const supabase = await createClient();
  const { data: settings } = await supabase.from("settings").select("absence_threshold").single();
  const threshold = settings?.absence_threshold ?? 3;
  const { data: groups } = await supabase.from("groups").select("id").eq("teacher_id", id).eq("status", "active");
  const ids = (groups ?? []).map((g) => g.id);
  const today = todayTashkent();
  const [unmarked, absences, hwAlerts, { data: homeworks }] = await Promise.all([
    getUnmarkedToday(supabase, id),
    getAbsenceAlerts(supabase, threshold, ids),
    getHomeworkAlerts(supabase, 3, ids),
    supabase
      .from("homeworks")
      .select("id, title, group_id, given_at, due_date, group:groups(name)")
      .in("group_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"])
      .lte("due_date", today)
      .order("due_date", { ascending: false })
      .limit(40),
  ]);
  const progress = await homeworkProgress(supabase, homeworks ?? []);
  const toCheck = (homeworks ?? []).filter((h) => {
    const p = progress.get(h.id);
    return p && p.checked < p.assigned;
  });

  return (
    <>
      <PageHeader
        title={`Assalomu alaykum, ${name.split(" ")[0]}`}
        subtitle={formatDate(today)}
        actions={<LinkButton href="/attendance">Bugungi davomat</LinkButton>}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Mening guruhlarim" value={ids.length} href="/groups" />
        <Stat label="Bugungi darslar" value={unmarked.scheduled} href="/attendance" />
        <Stat label="Davomat qilinmagan" value={unmarked.unmarked.length} tone={unmarked.unmarked.length ? "warning" : "good"} href="/attendance" />
        <Stat label="Tekshirilmagan vazifa" value={toCheck.length} tone={toCheck.length ? "warning" : "good"} href="/homework?show=unchecked" />
      </div>
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <UnmarkedCard unmarked={unmarked.unmarked} scheduled={unmarked.scheduled} />
        <Card>
          <CardHeader
            title="Tekshirilmagan vazifalar"
            actions={<Link href="/homework/new" className="text-sm text-indigo-700 hover:underline">+ Yangi</Link>}
          />
          {toCheck.length === 0 ? (
            <EmptyState title="Hammasi tekshirilgan ✓" />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {toCheck.slice(0, 6).map((h) => {
                const p = progress.get(h.id)!;
                return (
                  <li key={h.id}>
                    <Link href={`/homework/${h.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-zinc-50">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{h.title}</span>
                        <span className="text-xs text-zinc-500">
                          {(h.group as unknown as { name: string }).name} · {formatDate(h.due_date, false)}
                        </span>
                      </span>
                      <Badge className="bg-amber-50 text-amber-700 ring-amber-200">
                        {p.checked}/{p.assigned}
                      </Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <AbsenceCard alerts={absences} threshold={threshold} />
        <HomeworkAlertCard alerts={hwAlerts} />
      </div>
    </>
  );
}

function UnmarkedCard({
  unmarked,
  scheduled,
  showTeacher,
}: {
  unmarked: Awaited<ReturnType<typeof getUnmarkedToday>>["unmarked"];
  scheduled: number;
  showTeacher?: boolean;
}) {
  return (
    <Card>
      <CardHeader
        title="Bugun davomat qilinmagan"
        actions={<Link href="/attendance" className="text-sm text-indigo-700 hover:underline">Davomat</Link>}
      />
      {scheduled === 0 ? (
        <EmptyState title="Bugun dars yo'q" />
      ) : unmarked.length === 0 ? (
        <EmptyState title="Hammasi davomat qilindi ✓" />
      ) : (
        <ul className="divide-y divide-zinc-100">
          {unmarked.map((u) => (
            <li key={u.groupId}>
              <Link href={`/attendance/${u.groupId}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-zinc-50">
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {u.startTime && <span className="mr-1.5 tabular-nums text-zinc-500">{formatTime(u.startTime)}</span>}
                    {u.groupName}
                  </span>
                  {showTeacher && u.teacher && <span className="text-xs text-zinc-500">{u.teacher}</span>}
                </span>
                <Badge className="bg-amber-50 text-amber-700 ring-amber-200">Qilinmagan</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function AbsenceCard({ alerts, threshold }: { alerts: Awaited<ReturnType<typeof getAbsenceAlerts>>; threshold: number }) {
  return (
    <Card>
      <CardHeader title={`Ketma-ket ${threshold}+ dars qoldirganlar`} />
      {alerts.length === 0 ? (
        <EmptyState title="Bunday o'quvchi yo'q" />
      ) : (
        <ul className="divide-y divide-zinc-100">
          {alerts.slice(0, 8).map((a) => (
            <li key={`${a.studentId}-${a.groupId}`}>
              <Link href={`/students/${a.studentId}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-zinc-50">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{a.name}</span>
                  <span className="text-xs text-zinc-500">{a.groupName}</span>
                </span>
                <Badge className="bg-red-50 text-red-700 ring-red-200">{a.streak} dars</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function HomeworkAlertCard({ alerts }: { alerts: HomeworkAlert[] }) {
  return (
    <Card>
      <CardHeader title="Oxirgi 3+ vazifani bajarmaganlar" />
      {alerts.length === 0 ? (
        <EmptyState title="Bunday o'quvchi yo'q" />
      ) : (
        <ul className="divide-y divide-zinc-100">
          {alerts.slice(0, 8).map((a) => (
            <li key={`${a.studentId}-${a.groupName}`}>
              <Link href={`/students/${a.studentId}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-zinc-50">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{a.name}</span>
                  <span className="text-xs text-zinc-500">{a.groupName}</span>
                </span>
                <Badge className="bg-red-50 text-red-700 ring-red-200">{a.missed} vazifa</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
