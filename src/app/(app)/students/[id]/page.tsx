import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ActionForm, MoneyInput, SubmitButton } from "@/components/form";
import { Modal } from "@/components/modal";
import { Badge, Card, CardHeader, EmptyState, Field, Input, LinkButton, PageHeader, Select, Stat, cn } from "@/components/ui";
import { ATTENDANCE_STATUS, CHARGE_STATUS, STUDENT_STATUS, addDays, formatDate, formatMoney, formatMonth, todayTashkent } from "@/lib/format";
import { HOMEWORK_STATUS } from "@/lib/homework";
import { setStudentStatus } from "../actions";
import { CabinetAccess } from "./cabinet-access";
import { addPayment, cancelPayment, updateCharge } from "../../debts/actions";

export async function generateMetadata({ params }: PageProps<"/students/[id]">): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("students").select("full_name").eq("id", id).maybeSingle();
  return { title: data?.full_name ?? "O'quvchi" };
}

function PaymentForm({ studentId }: { studentId: string }) {
  return (
    <ActionForm action={addPayment.bind(null, studentId)} resetOnSuccess className="space-y-4">
      <Field label="Summa">
        <MoneyInput name="amount" required placeholder="600000" autoFocus />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Sana">
          <Input type="date" name="paid_at" defaultValue={todayTashkent()} max={todayTashkent()} />
        </Field>
        <Field label="Usul">
          <Select name="method" defaultValue="cash">
            <option value="cash">Naqd</option>
            <option value="card">Karta</option>
          </Select>
        </Field>
      </div>
      <Field label="Izoh (ixtiyoriy)">
        <Input name="note" />
      </Field>
      <SubmitButton className="w-full py-2.5">To&apos;lovni saqlash</SubmitButton>
      <p className="text-center text-xs text-zinc-500">To&apos;lov avval eng eski qarzni yopadi.</p>
    </ActionForm>
  );
}

export default async function StudentPage({ params }: PageProps<"/students/[id]">) {
  const profile = await getProfile();
  const isAdmin = profile.role === "admin";
  const { id } = await params;
  const supabase = await createClient();

  const { data: student } = await supabase.from("students").select("*").eq("id", id).single();
  if (!student) notFound();

  const since = addDays(todayTashkent(), -30);
  const [{ data: memberships }, { data: attendance }, { data: hwResults }] = await Promise.all([
    supabase
      .from("group_students")
      .select("id, joined_at, left_at, group:groups(id, name, teacher_id)")
      .eq("student_id", id)
      .order("joined_at", { ascending: false }),
    supabase
      .from("attendance")
      .select("status, lesson:lessons!inner(date, group_id, status)")
      .eq("student_id", id)
      .gte("lesson.date", since)
      .order("marked_at", { ascending: false }),
    supabase
      .from("homework_results")
      .select("status, score, is_late, comment, homework:homeworks!inner(id, title, due_date, max_score)")
      .eq("student_id", id)
      .order("checked_at", { ascending: false })
      .limit(10),
  ]);
  type HR = { status: string; score: number | null; is_late: boolean; comment: string | null; homework: { id: string; title: string; due_date: string; max_score: number | null } };
  const homework = ((hwResults ?? []) as unknown as HR[]).sort((a, b) => b.homework.due_date.localeCompare(a.homework.due_date));

  type G = { id: string; name: string; teacher_id: string | null };
  const groups = (memberships ?? []).map((m) => ({ ...m, group: m.group as unknown as G }));
  type A = { status: string; lesson: { date: string; group_id: string; status: string } };
  const att = (attendance ?? []) as unknown as A[];
  const counted = att.filter((a) => a.status !== "excused");
  const present = counted.filter((a) => a.status === "present" || a.status === "late").length;
  const pct = counted.length ? Math.round((present / counted.length) * 100) : null;
  const absences = att.filter((a) => a.status === "absent").length;
  const recent = [...att].sort((a, b) => b.lesson.date.localeCompare(a.lesson.date)).slice(0, 10);
  const groupName = new Map(groups.map((g) => [g.group.id, g.group.name]));

  return (
    <>
      <PageHeader
        back={{ href: isAdmin ? "/students" : "/groups", label: isAdmin ? "O'quvchilar" : "Guruhlar" }}
        title={
          <span className="flex flex-wrap items-center gap-2">
            {student.full_name}
            <Badge className={STUDENT_STATUS[student.status].cls}>{STUDENT_STATUS[student.status].label}</Badge>
          </span>
        }
        subtitle={
          <span className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-x-4">
            {student.phone && (
              <a href={`tel:${student.phone}`} className="hover:text-indigo-700">
                Tel: {student.phone}
              </a>
            )}
            <a href={`tel:${student.parent_phone}`} className="hover:text-indigo-700">
              Ota-ona: {student.parent_name ? `${student.parent_name}, ` : ""}
              {student.parent_phone}
            </a>
            {student.birth_date && <span>Tug&apos;ilgan: {formatDate(student.birth_date)}</span>}
          </span>
        }
        actions={
          isAdmin && (
            <>
              <Modal trigger="+ To'lov" title="To'lov kiritish" description={student.full_name} variant="primary">
                <PaymentForm studentId={id} />
              </Modal>
              <LinkButton variant="secondary" href={`/students/${id}/edit`}>
                Tahrirlash
              </LinkButton>
              <CabinetAccess studentId={id} fullName={student.full_name} parentPhone={student.parent_phone} />
              <Modal trigger="Holat" title="O'quvchi holati" description={student.full_name}>
                <ActionForm action={setStudentStatus.bind(null, id)} className="space-y-4">
                  <Field label="Holat">
                    <Select name="status" defaultValue={student.status}>
                      <option value="active">Faol</option>
                      <option value="paused">To&apos;xtatgan (hisob yozilmaydi)</option>
                      <option value="left">Ketgan</option>
                    </Select>
                  </Field>
                  <div className="rounded-lg bg-zinc-50 p-3 text-sm text-zinc-600">
                    «Ketgan» tanlansa, quyidagilarni to&apos;ldiring. O&apos;quvchi barcha guruhlardan chiqariladi, tarix saqlanadi.
                  </div>
                  <Field label="Ketgan sana">
                    <Input type="date" name="left_at" defaultValue={student.left_at ?? todayTashkent()} />
                  </Field>
                  <Field label="Ketish sababi">
                    <Input name="left_reason" defaultValue={student.left_reason ?? ""} />
                  </Field>
                  <SubmitButton className="w-full">Saqlash</SubmitButton>
                </ActionForm>
              </Modal>
            </>
          )
        }
      />

      {student.status === "left" && (
        <p className="mb-4 rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-600">
          {formatDate(student.left_at)} da ketgan. Sabab: {student.left_reason ?? "—"}
        </p>
      )}
      {student.note && !/^DEMO/.test(student.note) && (
        <p className="mb-4 rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-600">{student.note}</p>
      )}

      {isAdmin ? (
        <DebtSummary studentId={id} pct={pct} absences={absences} />
      ) : (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4">
          <Stat label="Davomat (30 kun)" value={pct === null ? "—" : `${pct}%`} tone={pct !== null && pct < 70 ? "danger" : "default"} />
          <Stat label="Qoldirgan (30 kun)" value={`${absences} dars`} tone={absences >= 3 ? "warning" : "default"} />
        </div>
      )}

      {isAdmin && <DebtDetails studentId={id} groupName={groupName} />}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Guruhlari" />
          {groups.length === 0 ? (
            <EmptyState title="Hech qaysi guruhda emas" />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {groups.map((m) => (
                <li key={m.id}>
                  <Link href={`/groups/${m.group.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-zinc-50">
                    <span className={cn("font-medium", m.left_at && "text-zinc-400")}>{m.group.name}</span>
                    <span className="shrink-0 text-xs text-zinc-500">
                      {m.left_at ? `${formatDate(m.joined_at, false)} — ${formatDate(m.left_at, false)}` : `${formatDate(m.joined_at)} dan`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:order-last lg:col-span-2">
          <CardHeader title="Oxirgi vazifalar" />
          {homework.length === 0 ? (
            <EmptyState title="Hali vazifa natijasi yo'q" />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {homework.map((h) => (
                <li key={h.homework.id}>
                  <Link href={`/homework/${h.homework.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-zinc-50">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{h.homework.title}</span>
                      <span className="block truncate text-xs text-zinc-500">
                        {formatDate(h.homework.due_date, false)}
                        {h.is_late && " · kech topshirgan"}
                        {h.comment && ` · «${h.comment}»`}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {h.score !== null && h.homework.max_score && (
                        <span className="text-xs tabular-nums text-zinc-500">
                          {h.score}/{h.homework.max_score}
                        </span>
                      )}
                      <Badge className={HOMEWORK_STATUS[h.status].cls}>{HOMEWORK_STATUS[h.status].label}</Badge>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Oxirgi darslar" />
          {recent.length === 0 ? (
            <EmptyState title="Oxirgi 30 kunda davomat yo'q" />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {recent.map((a, i) => (
                <li key={i} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="font-medium">{formatDate(a.lesson.date, false)}</span>
                    <span className="ml-2 truncate text-zinc-500">{groupName.get(a.lesson.group_id)}</span>
                  </span>
                  <span className={cn("shrink-0 rounded px-2 py-0.5 text-xs font-medium", ATTENDANCE_STATUS[a.status].cls)}>
                    {ATTENDANCE_STATUS[a.status].label}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

async function DebtSummary({ studentId, pct, absences }: { studentId: string; pct: number | null; absences: number }) {
  const supabase = await createClient();
  const { data: b } = await supabase.from("student_balances").select("*").eq("student_id", studentId).single();
  const debt = b?.debt ?? 0;
  return (
    <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <Stat
        label={debt < 0 ? "Oldindan to'lov" : "Joriy qarz"}
        value={formatMoney(Math.abs(debt))}
        tone={debt > 0 ? "danger" : debt < 0 ? "good" : "default"}
        hint={b?.unpaid_months ? `${b.unpaid_months} oy to'lanmagan` : "Qarz yo'q"}
      />
      <Stat label="Jami to'langan" value={formatMoney(b?.total_paid ?? 0)} />
      <Stat label="Davomat (30 kun)" value={pct === null ? "—" : `${pct}%`} tone={pct !== null && pct < 70 ? "danger" : "default"} />
      <Stat label="Qoldirgan (30 kun)" value={`${absences} dars`} tone={absences >= 3 ? "warning" : "default"} />
    </div>
  );
}

async function DebtDetails({ studentId, groupName }: { studentId: string; groupName: Map<string, string> }) {
  const supabase = await createClient();
  const [{ data: charges }, { data: payments }, { data: allGroups }] = await Promise.all([
    supabase.from("charge_status").select("*").eq("student_id", studentId).order("month", { ascending: false }),
    supabase.from("payments").select("*").eq("student_id", studentId).order("paid_at", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("groups").select("id, name"),
  ]);
  const names = new Map([...(allGroups ?? []).map((g) => [g.id, g.name] as const), ...groupName]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <Card>
        <CardHeader title="Oyma-oy hisob" />
        {!charges?.length ? (
          <EmptyState title="Hali hisob yozilmagan" text="Oylik hisob har oyning 1-sanasida avtomatik yoziladi." />
        ) : (
          <ul className="divide-y divide-zinc-100">
            {charges.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{formatMonth(c.month)}</span>
                    <Badge className={CHARGE_STATUS[c.status].cls}>{CHARGE_STATUS[c.status].label}</Badge>
                  </div>
                  <div className="mt-0.5 truncate text-xs text-zinc-500">
                    {names.get(c.group_id) ?? "—"}
                    {c.is_manual && " · qo'lda o'zgartirilgan"}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <Modal
                    variant="plain"
                    triggerClassName="text-sm font-medium tabular-nums underline decoration-zinc-300 decoration-dotted underline-offset-4 hover:text-indigo-700"
                    trigger={formatMoney(c.amount)}
                    title="Hisob summasini o'zgartirish"
                    description={`${formatMonth(c.month)} · ${names.get(c.group_id) ?? ""}`}
                  >
                    <ActionForm action={updateCharge.bind(null, studentId, c.id)} className="space-y-4">
                      <Field label="Yangi summa">
                        <MoneyInput name="amount" defaultValue={c.amount} required autoFocus />
                      </Field>
                      <SubmitButton className="w-full">Saqlash</SubmitButton>
                    </ActionForm>
                  </Modal>
                  {c.remaining > 0 && c.remaining !== c.amount && (
                    <div className="text-xs tabular-nums text-red-600">qoldiq {formatMoney(c.remaining)}</div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader
          title="To'lovlar tarixi"
          actions={
            <Modal trigger="+ Qo'shish" title="To'lov kiritish" variant="link">
              <PaymentForm studentId={studentId} />
            </Modal>
          }
        />
        {!payments?.length ? (
          <EmptyState title="To'lov yo'q" />
        ) : (
          <ul className="divide-y divide-zinc-100">
            {payments.map((p) => (
              <li key={p.id} className={cn("flex items-start justify-between gap-3 px-4 py-3 text-sm", p.is_cancelled && "text-zinc-400")}>
                <div className="min-w-0">
                  <p className={cn("font-medium tabular-nums", p.is_cancelled && "line-through")}>{formatMoney(p.amount)}</p>
                  <p className="text-xs text-zinc-500">
                    {formatDate(p.paid_at)} · {p.method === "card" ? "Karta" : "Naqd"}
                    {p.note ? ` · ${p.note}` : ""}
                  </p>
                  {p.is_cancelled && <p className="text-xs text-red-600">Bekor qilingan: {p.cancel_reason}</p>}
                </div>
                {!p.is_cancelled && (
                  <Modal
                    variant="plain"
                    triggerClassName="shrink-0 rounded-lg px-2 py-1 text-xs text-zinc-500 hover:bg-red-50 hover:text-red-600"
                    trigger="Bekor qilish"
                    title="To'lovni bekor qilish"
                    description={`${formatMoney(p.amount)} · ${formatDate(p.paid_at)}`}
                  >
                    <ActionForm action={cancelPayment.bind(null, studentId, p.id)} className="space-y-4">
                      <p className="text-sm text-zinc-600">To&apos;lov o&apos;chirilmaydi, «bekor qilingan» deb belgilanadi va qarz qayta hisoblanadi.</p>
                      <Field label="Sabab">
                        <Input name="reason" required autoFocus />
                      </Field>
                      <SubmitButton variant="danger" className="w-full">
                        To&apos;lovni bekor qilish
                      </SubmitButton>
                    </ActionForm>
                  </Modal>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
