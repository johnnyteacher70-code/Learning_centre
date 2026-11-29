import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ActionForm, ConfirmButton, MoneyInput, SubmitButton } from "@/components/form";
import { Modal } from "@/components/modal";
import { AttendanceGrid } from "@/components/attendance-grid";
import { Badge, Card, CardHeader, EmptyState, Field, Input, LinkButton, ListRow, PageHeader, PeriodNav, Select, Tabs } from "@/components/ui";
import { homeworkProgress } from "@/lib/homework";
import { CHARGE_STATUS, formatDate, formatMoney, formatMonth, formatTime, formatWeekdays, monthStart, shiftMonth, todayTashkent } from "@/lib/format";
import { addStudentToGroup, removeFromGroup, setGroupStatus, transferStudent, updateMembership } from "../actions";

export async function generateMetadata({ params }: PageProps<"/groups/[id]">): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("groups").select("name").eq("id", id).maybeSingle();
  return { title: data?.name ?? "Guruh" };
}

export default async function GroupPage({ params, searchParams }: PageProps<"/groups/[id]">) {
  const profile = await getProfile();
  const isAdmin = profile.role === "admin";
  const { id } = await params;
  const sp = await searchParams;
  const tab = (["students", "attendance", "homework", "debts"] as const).find((t) => t === sp.tab) ?? "students";
  const month = typeof sp.month === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.month) ? sp.month : todayTashkent();

  const supabase = await createClient();
  const { data: group } = await supabase.from("groups").select("*, teacher:profiles(full_name)").eq("id", id).single();
  if (!group) notFound();
  const teacher = (group.teacher as { full_name: string } | null)?.full_name;
  const base = `/groups/${id}`;

  const tabs = [
    { key: "students", label: "O'quvchilar", href: base },
    { key: "attendance", label: "Davomat", href: `${base}?tab=attendance` },
    { key: "homework", label: "Vazifalar", href: `${base}?tab=homework` },
    ...(isAdmin ? [{ key: "debts", label: "Qarzdorlik", href: `${base}?tab=debts` }] : []),
  ];

  return (
    <>
      <PageHeader
        back={{ href: "/groups", label: "Guruhlar" }}
        title={
          <span className="flex flex-wrap items-center gap-2">
            {group.name}
            {group.status === "archived" && <Badge className="bg-zinc-100 text-zinc-600 ring-zinc-200">Arxiv</Badge>}
          </span>
        }
        subtitle={
          <span className="flex flex-wrap gap-x-3 gap-y-1">
            {group.subject && <span>{group.subject}</span>}
            <span>{teacher ?? "O'qituvchi yo'q"}</span>
            <span>
              {formatWeekdays(group.weekdays)} {formatTime(group.start_time)}
            </span>
            {isAdmin && <span>{formatMoney(group.monthly_price)} / oy</span>}
          </span>
        }
        actions={
          <>
            {group.status === "active" && <LinkButton href={`/attendance/${id}`}>Davomat qilish</LinkButton>}
            {isAdmin && (
              <>
                <LinkButton variant="secondary" href={`${base}/edit`}>
                  Tahrirlash
                </LinkButton>
                <form action={setGroupStatus.bind(null, id, group.status === "active" ? "archived" : "active")}>
                  <ConfirmButton
                    message={
                      group.status === "active"
                        ? "Guruhni arxivlaysizmi? Arxivdagi guruhga davomat yozilmaydi va oylik hisob tushmaydi."
                        : "Guruhni qayta faollashtirasizmi?"
                    }
                  >
                    {group.status === "active" ? "Arxivlash" : "Faollashtirish"}
                  </ConfirmButton>
                </form>
              </>
            )}
          </>
        }
      />
      <Tabs tabs={tabs} active={tab} />

      {tab === "students" && <StudentsTab groupId={id} isAdmin={isAdmin} />}
      {tab === "attendance" && (
        <Card>
          <AttendanceGrid groupId={id} month={month} basePath={`${base}?tab=attendance`} />
        </Card>
      )}
      {tab === "homework" && <HomeworkTab groupId={id} active={group.status === "active"} />}
      {tab === "debts" && isAdmin && <DebtsTab groupId={id} month={month} />}
    </>
  );
}

async function StudentsTab({ groupId, isAdmin }: { groupId: string; isAdmin: boolean }) {
  const supabase = await createClient();
  const [{ data: members }, { data: allStudents }, { data: otherGroups }] = await Promise.all([
    supabase
      .from("group_students")
      .select("id, joined_at, left_at, custom_price, discount_percent, student:students(id, full_name, phone, parent_phone, status)")
      .eq("group_id", groupId)
      .order("joined_at"),
    isAdmin
      ? supabase.from("students").select("id, full_name, phone").eq("status", "active").order("full_name")
      : Promise.resolve({ data: [] as { id: string; full_name: string; phone: string | null }[] }),
    isAdmin
      ? supabase.from("groups").select("id, name").eq("status", "active").neq("id", groupId).order("name")
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ]);

  type Student = { id: string; full_name: string; phone: string | null; parent_phone: string; status: string };
  const rows = (members ?? []).map((m) => ({ ...m, student: m.student as unknown as Student }));
  const active = rows.filter((m) => !m.left_at).sort((a, b) => a.student.full_name.localeCompare(b.student.full_name));
  const left = rows.filter((m) => m.left_at);
  const inGroup = new Set(active.map((m) => m.student.id));
  const candidates = (allStudents ?? []).filter((s) => !inGroup.has(s.id));

  const addButton = isAdmin && (
    <Modal trigger="+ Qo'shish" title="Guruhga o'quvchi qo'shish" variant="link">
      {candidates.length === 0 ? (
        <p className="text-sm text-zinc-600">
          Qo&apos;shish uchun faol o&apos;quvchi yo&apos;q.{" "}
          <Link href="/students/new" className="font-medium text-indigo-700 hover:underline">
            Yangi o&apos;quvchi yaratish
          </Link>
        </p>
      ) : (
        <ActionForm action={addStudentToGroup.bind(null, groupId)} resetOnSuccess closeOnSuccess={false} className="space-y-4">
          <Field label="O'quvchi">
            <Select name="student_id" required defaultValue="">
              <option value="" disabled>
                Tanlang…
              </option>
              {candidates.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name}
                  {s.phone ? ` · ${s.phone}` : ""}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Qo'shilgan sana" hint="Oy o'rtasida qo'shilsa, birinchi oy uchun qolgan darslarga mutanosib summa yoziladi">
            <Input type="date" name="joined_at" defaultValue={todayTashkent()} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Shaxsiy narx">
              <MoneyInput name="custom_price" placeholder="Guruh narxi" />
            </Field>
            <Field label="Chegirma, %">
              <Input name="discount_percent" type="number" min={0} max={100} defaultValue={0} />
            </Field>
          </div>
          <SubmitButton className="w-full">Qo&apos;shish</SubmitButton>
          <p className="text-center text-xs text-zinc-500">Bir nechta o&apos;quvchini ketma-ket qo&apos;shishingiz mumkin.</p>
        </ActionForm>
      )}
    </Modal>
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title={`Guruhdagi o'quvchilar (${active.length})`} actions={addButton} />
        {active.length === 0 ? (
          <EmptyState title="Guruhda o'quvchi yo'q" text={isAdmin ? "«+ Qo'shish» tugmasi orqali o'quvchi qo'shing." : undefined} />
        ) : (
          <ul>
            {active.map((m) => {
              const price =
                m.custom_price !== null || m.discount_percent > 0
                  ? `${m.custom_price !== null ? formatMoney(m.custom_price) : "Guruh narxi"}${m.discount_percent > 0 ? ` −${m.discount_percent}%` : ""}`
                  : null;
              return (
                <li key={m.id} className="flex items-center justify-between gap-3 border-b border-zinc-100 px-4 py-3 last:border-b-0">
                  <Link href={`/students/${m.student.id}`} className="min-w-0 flex-1">
                    <span className="block truncate font-medium hover:text-indigo-700">{m.student.full_name}</span>
                    <span className="block truncate text-xs text-zinc-500">
                      {m.student.parent_phone} · {formatDate(m.joined_at)} dan
                      {isAdmin && price && <span className="text-emerald-700"> · {price}</span>}
                    </span>
                  </Link>
                  {isAdmin && (
                    <Modal
                      variant="plain"
                      triggerClassName="shrink-0 rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-50"
                      trigger="Amallar"
                      title={m.student.full_name}
                      description="Guruhdagi sozlamalar"
                    >
                      <div className="space-y-6">
                        <ActionForm action={updateMembership.bind(null, groupId, m.id)} className="space-y-3">
                          <p className="text-sm font-semibold">Narx va chegirma</p>
                          <div className="grid grid-cols-2 gap-3">
                            <Field label="Shaxsiy narx">
                              <MoneyInput name="custom_price" placeholder="Guruh narxi" defaultValue={m.custom_price} />
                            </Field>
                            <Field label="Chegirma, %">
                              <Input name="discount_percent" type="number" min={0} max={100} defaultValue={m.discount_percent} />
                            </Field>
                          </div>
                          <SubmitButton variant="secondary" className="w-full">
                            Saqlash
                          </SubmitButton>
                        </ActionForm>

                        {otherGroups && otherGroups.length > 0 && (
                          <ActionForm action={transferStudent.bind(null, groupId, m.id)} className="space-y-3 border-t border-zinc-100 pt-5">
                            <p className="text-sm font-semibold">Boshqa guruhga o&apos;tkazish</p>
                            <Select name="target_group_id" required defaultValue="" aria-label="Yangi guruh">
                              <option value="" disabled>
                                Guruhni tanlang…
                              </option>
                              {otherGroups.map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.name}
                                </option>
                              ))}
                            </Select>
                            <SubmitButton variant="secondary" className="w-full">
                              O&apos;tkazish
                            </SubmitButton>
                          </ActionForm>
                        )}

                        <form action={removeFromGroup.bind(null, groupId, m.id)} className="space-y-3 border-t border-zinc-100 pt-5">
                          <p className="text-sm font-semibold">Guruhdan chiqarish</p>
                          <Field label="Chiqqan sana" hint="Tarix saqlanib qoladi">
                            <Input type="date" name="left_at" defaultValue={todayTashkent()} />
                          </Field>
                          <ConfirmButton variant="danger" className="w-full" message={`${m.student.full_name} guruhdan chiqarilsinmi?`}>
                            Guruhdan chiqarish
                          </ConfirmButton>
                        </form>
                      </div>
                    </Modal>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {left.length > 0 && (
        <Card>
          <CardHeader title={`Guruhdan chiqqanlar (${left.length})`} />
          <ul>
            {left.map((m) => (
              <ListRow
                key={m.id}
                href={`/students/${m.student.id}`}
                title={<span className="text-zinc-500">{m.student.full_name}</span>}
                subtitle={`${formatDate(m.joined_at)} — ${formatDate(m.left_at)}`}
              />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

async function DebtsTab({ groupId, month }: { groupId: string; month: string }) {
  const m = monthStart(month);
  const supabase = await createClient();
  const { data: charges } = await supabase
    .from("charge_status")
    .select("id, amount, paid_amount, remaining, status, student:students(id, full_name, parent_phone)")
    .eq("group_id", groupId)
    .eq("month", m);

  type S = { id: string; full_name: string; parent_phone: string };
  const rows = (charges ?? [])
    .map((c) => ({ ...c, student: c.student as unknown as S }))
    .sort((a, b) => b.remaining - a.remaining || a.student.full_name.localeCompare(b.student.full_name));
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const paid = rows.reduce((s, r) => s + r.paid_amount, 0);
  const base = `/groups/${groupId}?tab=debts`;
  const thisMonth = monthStart(todayTashkent());

  return (
    <Card>
      <PeriodNav
        prev={`${base}&month=${shiftMonth(m, -1)}`}
        next={m < thisMonth ? `${base}&month=${shiftMonth(m, 1)}` : null}
        label={formatMonth(m)}
      />
      {rows.length === 0 ? (
        <EmptyState title="Bu oy uchun hisob yo'q" text="Oylik hisoblar har oyning 1-sanasida avtomatik yoziladi." />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2 border-y border-zinc-100 bg-zinc-50 px-4 py-3 text-xs sm:text-sm">
            <div>
              <p className="text-zinc-500">Hisoblangan</p>
              <p className="font-semibold tabular-nums">{formatMoney(total)}</p>
            </div>
            <div>
              <p className="text-zinc-500">To&apos;langan</p>
              <p className="font-semibold tabular-nums text-emerald-700">{formatMoney(paid)}</p>
            </div>
            <div>
              <p className="text-zinc-500">Qoldiq</p>
              <p className="font-semibold tabular-nums text-red-600">{formatMoney(total - paid)}</p>
            </div>
          </div>
          <p className="border-b border-zinc-100 px-4 py-2 text-xs text-zinc-500">
            To&apos;lovlar o&apos;quvchining hamma guruhlari bo&apos;yicha eng eski hisobdan boshlab yopiladi. Bir nechta guruhda o&apos;qiydiganlar uchun aniq holatni o&apos;quvchi kartasida ko&apos;ring.
          </p>
          <ul>
            {rows.map((r) => (
              <ListRow
                key={r.id}
                href={`/students/${r.student.id}`}
                title={r.student.full_name}
                subtitle={`Hisob ${formatMoney(r.amount)} · to'langan ${formatMoney(r.paid_amount)}`}
                right={
                  <>
                    <div className={`text-sm font-semibold tabular-nums ${r.remaining > 0 ? "text-red-600" : "text-zinc-400"}`}>
                      {r.remaining > 0 ? formatMoney(r.remaining) : "—"}
                    </div>
                    <Badge className={`mt-1 ${CHARGE_STATUS[r.status].cls}`}>{CHARGE_STATUS[r.status].label}</Badge>
                  </>
                }
              />
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

async function HomeworkTab({ groupId, active }: { groupId: string; active: boolean }) {
  const supabase = await createClient();
  const { data: homeworks } = await supabase
    .from("homeworks")
    .select("id, title, group_id, given_at, due_date, file_name")
    .eq("group_id", groupId)
    .order("due_date", { ascending: false })
    .limit(100);
  const progress = await homeworkProgress(supabase, homeworks ?? []);
  const today = todayTashkent();

  return (
    <Card>
      <CardHeader
        title={`Vazifalar (${homeworks?.length ?? 0})`}
        actions={
          active && (
            <Link href={`/homework/new?group=${groupId}`} className="text-sm font-medium text-indigo-700 hover:underline">
              + Yangi vazifa
            </Link>
          )
        }
      />
      {!homeworks?.length ? (
        <EmptyState title="Hali vazifa berilmagan" />
      ) : (
        <ul>
          {homeworks.map((h) => {
            const p = progress.get(h.id) ?? { assigned: 0, checked: 0, done: 0 };
            const complete = p.assigned > 0 && p.checked >= p.assigned;
            return (
              <ListRow
                key={h.id}
                href={`/homework/${h.id}`}
                title={
                  <>
                    {h.title}
                    {h.file_name && <span className="ml-1.5 text-zinc-400">📎</span>}
                  </>
                }
                subtitle={`Muddat ${formatDate(h.due_date, false)} · bajardi ${p.done}/${p.assigned}`}
                right={
                  complete ? (
                    <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">Tekshirilgan</Badge>
                  ) : h.due_date <= today ? (
                    <Badge className="bg-amber-50 text-amber-700 ring-amber-200">
                      {p.checked}/{p.assigned}
                    </Badge>
                  ) : (
                    <Badge className="bg-zinc-50 text-zinc-600 ring-zinc-200">Jarayonda</Badge>
                  )
                }
              />
            );
          })}
        </ul>
      )}
    </Card>
  );
}
