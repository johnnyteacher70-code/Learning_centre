import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProfile } from "@/lib/auth";
import { DateNav } from "@/components/date-nav";
import { createClient } from "@/lib/supabase/server";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { addDays, formatClock, formatDate, formatDuration, formatTime, formatWeekdays, isoWeekday, todayTashkent, WEEKDAYS } from "@/lib/format";
import { AttendanceSheet } from "./sheet";
import { LessonToggle } from "./lesson-toggle";
import { LiveBanner, ReopenButton, StartLessonCard } from "./lesson-flow";

export async function generateMetadata({ params }: PageProps<"/attendance/[groupId]">): Promise<Metadata> {
  const { groupId } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("groups").select("name").eq("id", groupId).maybeSingle();
  return { title: data ? `Davomat · ${data.name}` : "Davomat" };
}

export default async function MarkAttendancePage({ params, searchParams }: PageProps<"/attendance/[groupId]">) {
  const profile = await getProfile();
  const isAdmin = profile.role === "admin";
  const { groupId } = await params;
  const sp = await searchParams;
  const today = todayTashkent();
  let date = typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : today;
  if (date > today) date = today;

  const supabase = await createClient();
  const { data: group } = await supabase.from("groups").select("id, name, weekdays, start_time, status").eq("id", groupId).single();
  if (!group) notFound();

  const [{ data: members }, { data: lesson }, { data: holiday }] = await Promise.all([
    supabase
      .from("group_students")
      .select("joined_at, left_at, student:students(id, full_name, status)")
      .eq("group_id", groupId)
      .lte("joined_at", date),
    supabase
      .from("lessons")
      .select("id, status, started_at, ended_at, attendance(student_id, status)")
      .eq("group_id", groupId)
      .eq("date", date)
      .maybeSingle(),
    supabase.from("holidays").select("name").eq("date", date).maybeSingle(),
  ]);

  type S = { id: string; full_name: string; status: string };
  const initial = Object.fromEntries((lesson?.attendance ?? []).map((a) => [a.student_id, a.status]));
  const students = (members ?? [])
    .filter((m) => !m.left_at || m.left_at > date)
    .map((m) => m.student as unknown as S)
    .filter((s) => s && (s.status === "active" || initial[s.id]))
    .sort((a, b) => a.full_name.localeCompare(b.full_name));

  const readOnly = group.status !== "active" || (!isAdmin && date < addDays(today, -2));
  const scheduled = group.weekdays.includes(isoWeekday(date));
  const weekdayName = WEEKDAYS.find((w) => w.value === isoWeekday(date))?.long;
  const cancelled = lesson?.status === "cancelled";
  const hasAttendance = !!lesson?.attendance?.length;

  // Bugungi dars jarayoni: boshlanmagan → davom etmoqda → tugagan
  const isToday = date === today && group.status === "active";
  const phase: "not_started" | "live" | "finished" | "plain" = !isToday
    ? "plain"
    : lesson?.ended_at
      ? "finished"
      : lesson?.started_at
        ? "live"
        : hasAttendance
          ? "plain"
          : "not_started";

  const presentCount = (lesson?.attendance ?? []).filter((a) => a.status === "present" || a.status === "late").length;

  return (
    <>
      <PageHeader
        back={{ href: `/attendance?date=${date}`, label: "Davomat" }}
        title={group.name}
        subtitle={`${formatWeekdays(group.weekdays)} ${formatTime(group.start_time)}`}
      />

      <div className="mb-4">
        <DateNav basePath={`/attendance/${groupId}`} date={date} today={today} prev={addDays(date, -1)} next={date < today ? addDays(date, 1) : null} />
      </div>

      <p className="mb-3 text-sm text-zinc-600">
        <span className="font-semibold text-zinc-900">
          {formatDate(date)}, {weekdayName}
        </span>
        {date === today && " · bugun"}
        {!scheduled && <span className="ml-2 text-amber-700">· Bu kun guruhning dars kuni emas</span>}
        {cancelled && <span className="ml-2 text-red-600">· Dars bekor qilingan</span>}
        {holiday && <span className="ml-2 text-sky-700">· Bayram: {holiday.name}</span>}
      </p>

      {cancelled ? (
        <Card className="space-y-3 p-5 text-center">
          <p className="font-medium">Bu kuni dars bo&apos;lmagan (bekor qilingan)</p>
          <p className="text-sm text-zinc-500">Bekor qilingan dars davomat va hisobotlarda hisobga olinmaydi.</p>
          {!readOnly && <LessonToggle groupId={groupId} date={date} cancelled />}
        </Card>
      ) : students.length === 0 ? (
        <Card>
          <EmptyState title="Bu sanada guruhda o'quvchi yo'q" />
        </Card>
      ) : phase === "not_started" ? (
        <StartLessonCard groupId={groupId} studentCount={students.length} plannedTime={group.start_time ? formatTime(group.start_time) : null} />
      ) : (
        <>
          {phase === "live" && lesson?.started_at && <LiveBanner startedAt={lesson.started_at} />}
          {phase === "finished" && lesson?.started_at && lesson.ended_at && (
            <div className="mb-4 flex flex-col gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 sm:flex-row sm:items-center sm:justify-between">
              <span>
                <b>✓ Dars tugadi</b> · {formatClock(lesson.started_at)}–{formatClock(lesson.ended_at)} ({formatDuration(lesson.started_at, lesson.ended_at)}) · keldi {presentCount} / {students.length}
              </span>
              <ReopenButton groupId={groupId} />
            </div>
          )}
          <Card>
            <AttendanceSheet
              key={`${groupId}-${date}-${phase}`}
              groupId={groupId}
              date={date}
              students={students.map(({ id, full_name }) => ({ id, full_name }))}
              initial={initial}
              readOnly={readOnly}
              alreadySaved={hasAttendance}
              live={phase === "live"}
            />
          </Card>
        </>
      )}

      {!cancelled && !readOnly && phase !== "finished" && (
        <div className="mt-4 text-center">
          <LessonToggle groupId={groupId} date={date} cancelled={false} />
        </div>
      )}
    </>
  );
}
