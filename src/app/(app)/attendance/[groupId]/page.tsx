import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProfile } from "@/lib/auth";
import { DateNav } from "@/components/date-nav";
import { createClient } from "@/lib/supabase/server";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { addDays, formatDate, formatTime, formatWeekdays, isoWeekday, todayTashkent, WEEKDAYS } from "@/lib/format";
import { AttendanceSheet } from "./sheet";
import { LessonToggle } from "./lesson-toggle";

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

  const [{ data: members }, { data: lesson }] = await Promise.all([
    supabase
      .from("group_students")
      .select("joined_at, left_at, student:students(id, full_name, status)")
      .eq("group_id", groupId)
      .lte("joined_at", date),
    supabase.from("lessons").select("id, status, attendance(student_id, status)").eq("group_id", groupId).eq("date", date).maybeSingle(),
  ]);

  type S = { id: string; full_name: string; status: string };
  const initial = Object.fromEntries((lesson?.attendance ?? []).map((a) => [a.student_id, a.status]));
  const students = (members ?? [])
    .filter((m) => !m.left_at || m.left_at > date)
    .map((m) => m.student as unknown as S)
    .filter((s) => s && (s.status === "active" || initial[s.id]))
    .sort((a, b) => a.full_name.localeCompare(b.full_name));

  const { data: holiday } = await supabase.from("holidays").select("name").eq("date", date).maybeSingle();
  const readOnly = group.status !== "active" || (!isAdmin && date < addDays(today, -2));
  const scheduled = group.weekdays.includes(isoWeekday(date));
  const weekdayName = WEEKDAYS.find((w) => w.value === isoWeekday(date))?.long;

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
        {lesson?.status === "cancelled" && <span className="ml-2 text-red-600">· Dars bekor qilingan</span>}
        {holiday && <span className="ml-2 text-sky-700">· Bayram: {holiday.name}</span>}
      </p>

      {lesson?.status === "cancelled" ? (
        <Card className="space-y-3 p-5 text-center">
          <p className="font-medium">Bu kuni dars bo&apos;lmagan (bekor qilingan)</p>
          <p className="text-sm text-zinc-500">Bekor qilingan dars davomat va hisobotlarda hisobga olinmaydi.</p>
          {!readOnly && <LessonToggle groupId={groupId} date={date} cancelled />}
        </Card>
      ) : (
      <Card>
        {students.length === 0 ? (
          <EmptyState title="Bu sanada guruhda o'quvchi yo'q" />
        ) : (
          <AttendanceSheet
            key={`${groupId}-${date}`}
            groupId={groupId}
            date={date}
            students={students.map(({ id, full_name }) => ({ id, full_name }))}
            initial={initial}
            readOnly={readOnly}
            alreadySaved={!!lesson?.attendance?.length}
          />
        )}
      </Card>
      )}
      {lesson?.status !== "cancelled" && !readOnly && (
        <div className="mt-4 text-center">
          <LessonToggle groupId={groupId} date={date} cancelled={false} />
        </div>
      )}
    </>
  );
}
