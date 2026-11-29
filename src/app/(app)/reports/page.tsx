import Link from "next/link";
import type { Metadata } from "next";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { resolveReportScope } from "@/lib/report-scope";
import { attendanceReport, debtReport, homeworkReport } from "@/lib/reports";
import { AutoSelect } from "@/components/form";
import { Card, EmptyState, Input, PageHeader, Stat, Table, Tabs, buttonClass, cn, td, th } from "@/components/ui";
import { formatDate, formatMoney, formatMonth, monthEnd, monthStart, shiftMonth, todayTashkent } from "@/lib/format";

export const metadata: Metadata = { title: "Hisobotlar" };

function pctTone(p: number | null) {
  if (p === null) return "text-zinc-400";
  if (p < 70) return "text-red-600";
  if (p < 85) return "text-amber-600";
  return "text-emerald-700";
}

export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  const profile = await getProfile();
  const sp = await searchParams;
  const supabase = await createClient();
  const scope = await resolveReportScope(supabase, profile, sp);
  const { type, from, to, groupId, groups, isAdmin } = scope;

  const qs = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ type, from, to, ...(groupId ? { group: groupId } : {}), ...patch });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `?${p}`;
  };
  const today = todayTashkent();
  const thisM = monthStart(today);
  const prevM = shiftMonth(thisM, -1);
  const presets = [
    { label: "Bu oy", from: thisM, to: monthEnd(thisM) },
    { label: "O'tgan oy", from: prevM, to: monthEnd(prevM) },
    { label: "3 oy", from: shiftMonth(thisM, -2), to: monthEnd(thisM) },
  ];

  const tabs = [
    { key: "attendance", label: "Davomat", href: `/reports${qs({ type: "attendance" })}` },
    { key: "homework", label: "Vazifalar", href: `/reports${qs({ type: "homework" })}` },
    ...(isAdmin ? [{ key: "debts", label: "Qarzdorlik", href: `/reports${qs({ type: "debts" })}` }] : []),
  ];

  return (
    <>
      <PageHeader
        title="Hisobotlar"
        subtitle={`${formatDate(from)} — ${formatDate(to)}`}
        actions={
          <a href={`/reports/export${qs({})}`} className={buttonClass("secondary")} download>
            ⬇ Excel&apos;ga yuklab olish
          </a>
        }
      />
      <Tabs tabs={tabs} active={type} />

      <Card className="mb-4 space-y-3 p-3 sm:p-4">
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => {
            const active = p.from === from && p.to === to;
            return (
              <Link
                key={p.label}
                href={`/reports${qs({ from: p.from, to: p.to })}`}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm",
                  active ? "border-indigo-600 bg-indigo-600 text-white" : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50",
                )}
              >
                {p.label}
              </Link>
            );
          })}
        </div>
        <div className="grid min-w-0 gap-2 lg:grid-cols-[1fr_auto] lg:gap-3">
          <AutoSelect name="group" defaultValue={groupId} aria-label="Guruh">
            <option value="">Hamma guruhlar</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
                {g.status === "archived" ? " (arxiv)" : ""}
              </option>
            ))}
          </AutoSelect>
          <form className="grid min-w-0 grid-cols-2 gap-2 sm:flex sm:items-center">
            <input type="hidden" name="type" value={type} />
            {groupId && <input type="hidden" name="group" value={groupId} />}
            <Input type="date" name="from" defaultValue={from} aria-label="Boshlanish" className="min-w-0 sm:w-40" />
            <Input type="date" name="to" defaultValue={to} aria-label="Tugash" className="min-w-0 sm:w-40" />
            <button className={buttonClass("secondary", "col-span-2 shrink-0")}>Ko&apos;rsatish</button>
          </form>
        </div>
      </Card>

      {type === "attendance" && <AttendanceTab scope={scope} />}
      {type === "homework" && <HomeworkTab scope={scope} />}
      {type === "debts" && isAdmin && <DebtsTab scope={scope} />}
    </>
  );
}

type Scope = Awaited<ReturnType<typeof resolveReportScope>>;

async function AttendanceTab({ scope }: { scope: Scope }) {
  const supabase = await createClient();
  const rows = await attendanceReport(supabase, scope);
  if (!rows.length) return <Card><EmptyState title="Bu davrda davomat yo'q" /></Card>;
  const totalLessons = rows.reduce((s, r) => s + r.lessons - r.excused, 0);
  const attended = rows.reduce((s, r) => s + r.present + r.late, 0);
  const avg = totalLessons ? Math.round((attended / totalLessons) * 100) : null;
  const low = rows.filter((r) => r.pct !== null && r.pct < 70).length;

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Stat label="O'rtacha davomat" value={avg === null ? "—" : `${avg}%`} tone={avg !== null && avg < 80 ? "warning" : "good"} />
        <Stat label="Qoldirilgan darslar" value={rows.reduce((s, r) => s + r.absent, 0)} />
        <Stat label="Davomati 70% dan past" value={`${low} o'quvchi`} tone={low ? "danger" : "default"} />
      </div>
      <Card>
        <ul className="md:hidden">
          {rows.map((r) => (
            <li key={`${r.studentId}-${r.group}`} className="border-b border-zinc-100 px-4 py-3 last:border-b-0">
              <div className="flex items-start justify-between gap-3">
                <Link href={`/students/${r.studentId}`} className="min-w-0">
                  <span className="block truncate font-medium">{r.name}</span>
                  <span className="block truncate text-xs text-zinc-500">{r.group}</span>
                </Link>
                <span className={cn("text-lg font-semibold tabular-nums", pctTone(r.pct))}>{r.pct === null ? "—" : `${r.pct}%`}</span>
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                {r.lessons} dars · keldi {r.present} · kechikdi {r.late} · kelmadi <b className={r.absent ? "text-red-600" : ""}>{r.absent}</b> · sababli {r.excused}
              </p>
            </li>
          ))}
        </ul>
        <div className="hidden md:block">
          <Table>
            <thead>
              <tr>
                <th className={th}>O&apos;quvchi</th>
                <th className={th}>Guruh</th>
                <th className={`${th} text-right`}>Darslar</th>
                <th className={`${th} text-right`}>Keldi</th>
                <th className={`${th} text-right`}>Kechikdi</th>
                <th className={`${th} text-right`}>Kelmadi</th>
                <th className={`${th} text-right`}>Sababli</th>
                <th className={`${th} text-right`}>Davomat</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.studentId}-${r.group}`} className="hover:bg-zinc-50">
                  <td className={td}>
                    <Link href={`/students/${r.studentId}`} className="font-medium hover:text-indigo-700">
                      {r.name}
                    </Link>
                  </td>
                  <td className={`${td} text-zinc-600`}>{r.group}</td>
                  <td className={`${td} text-right tabular-nums`}>{r.lessons}</td>
                  <td className={`${td} text-right tabular-nums`}>{r.present}</td>
                  <td className={`${td} text-right tabular-nums`}>{r.late}</td>
                  <td className={`${td} text-right tabular-nums ${r.absent ? "font-medium text-red-600" : ""}`}>{r.absent}</td>
                  <td className={`${td} text-right tabular-nums`}>{r.excused}</td>
                  <td className={`${td} text-right font-semibold tabular-nums ${pctTone(r.pct)}`}>{r.pct === null ? "—" : `${r.pct}%`}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      </Card>
    </>
  );
}

async function HomeworkTab({ scope }: { scope: Scope }) {
  const supabase = await createClient();
  const rows = await homeworkReport(supabase, scope);
  if (!rows.length) return <Card><EmptyState title="Bu davrda muddati tugaydigan vazifa yo'q" /></Card>;
  const checked = rows.reduce((s, r) => s + r.done + r.partial + r.missed, 0);
  const score = rows.reduce((s, r) => s + r.done + r.partial * 0.5, 0);
  const avg = checked ? Math.round((score / checked) * 100) : null;
  const unchecked = rows.reduce((s, r) => s + r.unchecked, 0);

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Stat label="O'rtacha bajarish" value={avg === null ? "—" : `${avg}%`} tone={avg !== null && avg < 70 ? "warning" : "good"} />
        <Stat label="Bajarilmagan" value={rows.reduce((s, r) => s + r.missed, 0)} />
        <Stat label="Tekshirilmagan" value={unchecked} tone={unchecked ? "warning" : "default"} />
      </div>
      <Card>
        <ul className="md:hidden">
          {rows.map((r) => (
            <li key={`${r.studentId}-${r.group}`} className="border-b border-zinc-100 px-4 py-3 last:border-b-0">
              <div className="flex items-start justify-between gap-3">
                <Link href={`/students/${r.studentId}`} className="min-w-0">
                  <span className="block truncate font-medium">{r.name}</span>
                  <span className="block truncate text-xs text-zinc-500">{r.group}</span>
                </Link>
                <span className={cn("text-lg font-semibold tabular-nums", pctTone(r.pct))}>{r.pct === null ? "—" : `${r.pct}%`}</span>
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                {r.assigned} vazifa · bajardi {r.done} · qisman {r.partial} · bajarmadi <b className={r.missed ? "text-red-600" : ""}>{r.missed}</b>
                {r.avgScore !== null && ` · o'rtacha ball ${r.avgScore}%`}
              </p>
            </li>
          ))}
        </ul>
        <div className="hidden md:block">
          <Table>
            <thead>
              <tr>
                <th className={th}>O&apos;quvchi</th>
                <th className={th}>Guruh</th>
                <th className={`${th} text-right`}>Vazifalar</th>
                <th className={`${th} text-right`}>Bajardi</th>
                <th className={`${th} text-right`}>Qisman</th>
                <th className={`${th} text-right`}>Bajarmadi</th>
                <th className={`${th} text-right`}>Kech</th>
                <th className={`${th} text-right`}>O&apos;rt. ball</th>
                <th className={`${th} text-right`}>Bajarish</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.studentId}-${r.group}`} className="hover:bg-zinc-50">
                  <td className={td}>
                    <Link href={`/students/${r.studentId}`} className="font-medium hover:text-indigo-700">
                      {r.name}
                    </Link>
                  </td>
                  <td className={`${td} text-zinc-600`}>{r.group}</td>
                  <td className={`${td} text-right tabular-nums`}>
                    {r.assigned}
                    {r.unchecked > 0 && <span className="ml-1 text-xs text-amber-700">({r.unchecked} tekshirilmagan)</span>}
                  </td>
                  <td className={`${td} text-right tabular-nums`}>{r.done}</td>
                  <td className={`${td} text-right tabular-nums`}>{r.partial}</td>
                  <td className={`${td} text-right tabular-nums ${r.missed ? "font-medium text-red-600" : ""}`}>{r.missed}</td>
                  <td className={`${td} text-right tabular-nums`}>{r.late}</td>
                  <td className={`${td} text-right tabular-nums`}>{r.avgScore === null ? "—" : `${r.avgScore}%`}</td>
                  <td className={`${td} text-right font-semibold tabular-nums ${pctTone(r.pct)}`}>{r.pct === null ? "—" : `${r.pct}%`}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
        <p className="border-t border-zinc-100 px-4 py-2 text-xs text-zinc-500">Bajarish foizi: «bajardi» = 1, «qisman» = 0.5, tekshirilmaganlar hisobga olinmaydi.</p>
      </Card>
    </>
  );
}

async function DebtsTab({ scope }: { scope: Scope }) {
  const supabase = await createClient();
  const { months, debtors } = await debtReport(supabase, scope);
  const total = debtors.reduce((s, d) => s + d.debt, 0);
  const charged = months.reduce((s, m) => s + m.charged, 0);
  const collected = months.reduce((s, m) => s + m.collected, 0);

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <Stat label="Hisoblangan" value={formatMoney(charged)} />
        <Stat label="Tushum" value={formatMoney(collected)} tone="good" />
        <Stat label="Joriy umumiy qarz" value={formatMoney(total)} tone={total ? "danger" : "default"} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="border-b border-zinc-100 px-4 py-3 text-sm font-semibold">Oylar bo&apos;yicha</div>
          <ul>
            {months.map((m) => {
              const pct = m.charged ? Math.round((m.paid / m.charged) * 100) : null;
              return (
                <li key={m.month} className="border-b border-zinc-100 px-4 py-3 last:border-b-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{formatMonth(m.month)}</span>
                    <span className={cn("text-sm font-semibold tabular-nums", pctTone(pct))}>{pct === null ? "—" : `${pct}% yig'ildi`}</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct ?? 0}%` }} />
                  </div>
                  <p className="mt-1.5 text-xs text-zinc-500">
                    Hisob {formatMoney(m.charged)} · to&apos;langan {formatMoney(m.paid)} · qoldiq <b className={m.remaining ? "text-red-600" : ""}>{formatMoney(m.remaining)}</b> · shu oydagi tushum {formatMoney(m.collected)}
                  </p>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card>
          <div className="border-b border-zinc-100 px-4 py-3 text-sm font-semibold">Qarzdorlar ({debtors.length})</div>
          {debtors.length === 0 ? (
            <EmptyState title="Qarzdor yo'q" />
          ) : (
            <ul>
              {debtors.map((d) => (
                <li key={d.studentId} className="border-b border-zinc-100 last:border-b-0">
                  <Link href={`/students/${d.studentId}`} className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-zinc-50">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{d.name}</span>
                      <span className="block truncate text-xs text-zinc-500">
                        {d.groups || "—"} · {d.months} oy
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-red-600">{formatMoney(d.debt)}</span>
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
