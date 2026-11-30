import Link from "next/link";
import type { Metadata } from "next";
import { getProfile } from "@/lib/auth";
import { DateNav } from "@/components/date-nav";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { addDays, formatClock, formatDate, formatTime, isoWeekday, todayTashkent, WEEKDAYS } from "@/lib/format";

export const metadata: Metadata = { title: "Davomat" };

export default async function AttendancePage({ searchParams }: PageProps<"/attendance">) {
  const profile = await getProfile();
  const sp = await searchParams;
  const today = todayTashkent();
  let date = typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : today;
  if (date > today) date = today;
  const wd = isoWeekday(date);

  const supabase = await createClient();
  let gq = supabase
    .from("groups")
    .select("id, name, weekdays, start_time, teacher:profiles(full_name), group_students(left_at)")
    .eq("status", "active")
    .order("start_time", { nullsFirst: false });
  if (profile.role !== "admin") gq = gq.eq("teacher_id", profile.id);
  const { data: groups } = await gq;

  const ids = (groups ?? []).map((g) => g.id);
  const { data: lessons } = ids.length
    ? await supabase.from("lessons").select("group_id, status, started_at, ended_at, attendance(id)").eq("date", date).in("group_id", ids)
    : { data: [] };
  const lessonBy = new Map((lessons ?? []).map((l) => [l.group_id, l]));

  const rows = (groups ?? []).map((g) => {
    const l = lessonBy.get(g.id);
    return {
      ...g,
      teacherName: (g.teacher as unknown as { full_name: string } | null)?.full_name,
      count: g.group_students.filter((m) => !m.left_at).length,
      marked: !!l?.attendance?.length,
      cancelled: l?.status === "cancelled",
      startedAt: (l?.started_at as string | null) ?? null,
      endedAt: (l?.ended_at as string | null) ?? null,
    };
  });
  const { data: holiday } = await supabase.from("holidays").select("name").eq("date", date).maybeSingle();
  const scheduled = rows.filter((g) => g.weekdays.includes(wd));
  const others = rows.filter((g) => !g.weekdays.includes(wd));
  const isToday = date === today;
  const done = scheduled.filter((g) => g.cancelled || (isToday ? g.endedAt || (g.marked && !g.startedAt) : g.marked)).length;
  const live = scheduled.filter((g) => g.startedAt && !g.endedAt).length;

  return (
    <>
      <PageHeader title="Davomat" subtitle={`${formatDate(date)}, ${WEEKDAYS.find((w) => w.value === wd)?.long}${date === today ? " · bugun" : ""}`} />

      <div className="mb-4">
        <DateNav basePath={"/attendance"} date={date} today={today} prev={addDays(date, -1)} next={date < today ? addDays(date, 1) : null} />
      </div>

      {holiday && (
        <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
          <b>{holiday.name}</b> — bayram kuni. Darslar rejalashtirilmagan, davomat shart emas.
        </div>
      )}

      <Card>
        <CardHeader
          title={`Shu kungi darslar`}
          actions={
            scheduled.length > 0 && (
              <span className="text-sm text-zinc-500">
                {live > 0 && <span className="mr-2 font-medium text-emerald-700">● {live} ta dars davom etmoqda</span>}
                {done} / {scheduled.length} {isToday ? "tugadi" : "davomat qilindi"}
              </span>
            )
          }
        />
        {scheduled.length === 0 ? (
          <EmptyState title="Bu kunda dars yo'q" text="Guruhlarning dars kunlari bo'yicha shu sanada dars rejalashtirilmagan." />
        ) : (
          <ul className="divide-y divide-zinc-100">
            {scheduled.map((g) => (
              <GroupRow key={g.id} g={g} date={date} isToday={isToday} />
            ))}
          </ul>
        )}
      </Card>

      {others.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm font-medium text-zinc-600 hover:text-zinc-900">
            Boshqa guruhlar ({others.length}) — qo&apos;shimcha dars uchun
          </summary>
          <Card className="mt-3">
            <ul className="divide-y divide-zinc-100">
              {others.map((g) => (
                <GroupRow key={g.id} g={g} date={date} isToday={isToday} />
              ))}
            </ul>
          </Card>
        </details>
      )}
    </>
  );
}

function GroupRow({
  g,
  date,
  isToday,
}: {
  g: {
    id: string;
    name: string;
    start_time: string | null;
    teacherName?: string;
    count: number;
    marked: boolean;
    cancelled: boolean;
    startedAt: string | null;
    endedAt: string | null;
  };
  date: string;
  isToday: boolean;
}) {
  return (
    <li>
      <Link href={`/attendance/${g.id}?date=${date}`} className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-zinc-50">
        <div className="min-w-0">
          <p className="truncate font-medium text-zinc-900">
            {g.start_time && <span className="mr-2 tabular-nums text-zinc-500">{formatTime(g.start_time)}</span>}
            {g.name}
          </p>
          <p className="text-sm text-zinc-500">
            {g.count} o&apos;quvchi{g.teacherName ? ` · ${g.teacherName}` : ""}
          </p>
        </div>
        {g.cancelled ? (
          <Badge className="bg-zinc-100 text-zinc-600 ring-zinc-200">Bekor qilingan</Badge>
        ) : g.endedAt ? (
          <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">
            ✓ Tugadi {formatClock(g.startedAt)}–{formatClock(g.endedAt)}
          </Badge>
        ) : g.startedAt ? (
          <Badge className="bg-emerald-600 text-white ring-emerald-600">● Davom etmoqda</Badge>
        ) : g.marked ? (
          <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">✓ Qilingan</Badge>
        ) : isToday ? (
          <Badge className="bg-indigo-50 text-indigo-700 ring-indigo-200">▶ Boshlash</Badge>
        ) : (
          <Badge className="bg-amber-50 text-amber-700 ring-amber-200">Qilinmagan</Badge>
        )}
      </Link>
    </li>
  );
}
