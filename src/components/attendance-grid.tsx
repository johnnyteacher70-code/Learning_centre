import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ATTENDANCE_STATUS, formatMonth, monthEnd, monthStart, shiftMonth, todayTashkent } from "@/lib/format";
import { cn, EmptyState, PeriodNav } from "./ui";

/** Oylik davomat jadvali (D-06): qatorlarda o'quvchilar, ustunlarda dars sanalari. */
export async function AttendanceGrid({
  groupId,
  month,
  basePath,
}: {
  groupId: string;
  month: string;
  basePath: string;
}) {
  const from = monthStart(month);
  const to = monthEnd(month);
  const supabase = await createClient();

  const [{ data: lessons }, { data: members }] = await Promise.all([
    supabase
      .from("lessons")
      .select("id, date, status, attendance(student_id, status)")
      .eq("group_id", groupId)
      .gte("date", from)
      .lte("date", to)
      .order("date"),
    supabase
      .from("group_students")
      .select("joined_at, left_at, student:students(id, full_name)")
      .eq("group_id", groupId)
      .lte("joined_at", to),
  ]);

  const students = (members ?? [])
    .filter((m) => !m.left_at || m.left_at >= from)
    .map((m) => m.student as unknown as { id: string; full_name: string })
    .filter(Boolean)
    .sort((a, b) => a.full_name.localeCompare(b.full_name));

  const held = (lessons ?? []).filter((l) => l.status !== "cancelled");
  const marks = new Map<string, string>();
  for (const l of held) for (const a of l.attendance) marks.set(`${l.id}:${a.student_id}`, a.status);

  const thisMonth = monthStart(todayTashkent());
  const nav = (
    <PeriodNav
      prev={`${basePath}&month=${shiftMonth(from, -1)}`}
      next={from < thisMonth ? `${basePath}&month=${shiftMonth(from, 1)}` : null}
      label={formatMonth(from)}
    />
  );

  if (!held.length || !students.length) {
    return (
      <>
        {nav}
        <EmptyState title="Bu oyda davomat yo'q" text="Davomat qilingan darslar shu yerda jadval ko'rinishida chiqadi." />
      </>
    );
  }

  return (
    <>
      {nav}
      <p className="px-4 pb-2 text-xs text-zinc-400 sm:hidden">Jadvalni yonga suring →</p>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 border-b border-zinc-200 bg-zinc-50 px-3 py-2 sm:px-4 text-left text-xs font-medium text-zinc-500">
                O&apos;quvchi
              </th>
              {held.map((l) => (
                <th key={l.id} className="border-b border-zinc-200 bg-zinc-50 px-1 py-2 text-center text-xs font-medium tabular-nums text-zinc-500">
                  {Number(l.date.slice(8))}
                </th>
              ))}
              <th className="border-b border-zinc-200 bg-zinc-50 px-3 py-2 text-right text-xs font-medium text-zinc-500">%</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => {
              let counted = 0;
              let present = 0;
              const cells = held.map((l) => {
                const st = marks.get(`${l.id}:${s.id}`);
                if (st) {
                  counted += st === "excused" ? 0 : 1;
                  present += st === "present" || st === "late" ? 1 : 0;
                }
                return { id: l.id, st };
              });
              const pct = counted ? Math.round((present / counted) * 100) : null;
              return (
                <tr key={s.id}>
                  <td className="sticky left-0 z-10 max-w-[9rem] truncate border-b border-zinc-100 bg-white px-3 py-2 shadow-[1px_0_0_#f4f4f5] sm:max-w-none sm:px-4">
                    <Link href={`/students/${s.id}`} className="hover:text-indigo-700">
                      {s.full_name}
                    </Link>
                  </td>
                  {cells.map((c) => (
                    <td key={c.id} className="border-b border-zinc-100 px-1 py-2 text-center">
                      {c.st ? (
                        <span
                          title={ATTENDANCE_STATUS[c.st].label}
                          className={cn("inline-flex h-6 w-6 items-center justify-center rounded text-xs font-semibold", ATTENDANCE_STATUS[c.st].cls)}
                        >
                          {ATTENDANCE_STATUS[c.st].short}
                        </span>
                      ) : (
                        <span className="text-zinc-300">·</span>
                      )}
                    </td>
                  ))}
                  <td
                    className={cn(
                      "border-b border-zinc-100 px-3 py-2 text-right font-medium tabular-nums",
                      pct === null ? "text-zinc-400" : pct < 70 ? "text-red-600" : pct < 85 ? "text-amber-600" : "text-emerald-700",
                    )}
                  >
                    {pct === null ? "—" : `${pct}%`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-3 px-4 py-3 text-xs text-zinc-500">
        {Object.entries(ATTENDANCE_STATUS).map(([k, v]) => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <span className={cn("inline-flex h-4 w-4 items-center justify-center rounded text-[10px] font-semibold", v.cls)}>{v.short}</span>
            {v.label}
          </span>
        ))}
        <span>· Sababli qoldirilgan darslar foizga kirmaydi</span>
      </div>
    </>
  );
}
