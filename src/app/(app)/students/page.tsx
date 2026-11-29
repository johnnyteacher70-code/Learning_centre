import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AutoSelect } from "@/components/form";
import { Badge, Card, EmptyState, Input, LinkButton, ListRow, PageHeader, Table, buttonClass, cn, td, th } from "@/components/ui";
import { STUDENT_STATUS, formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "O'quvchilar" };

const PAGE_SIZE = 50;

function DebtCell({ debt }: { debt: number }) {
  if (debt === 0) return <span className="text-zinc-400">—</span>;
  if (debt < 0) return <span className="text-emerald-700">+{formatMoney(-debt)}</span>;
  return <span className="font-medium text-red-600">{formatMoney(debt)}</span>;
}

export default async function StudentsPage({ searchParams }: PageProps<"/students">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const status = typeof sp.status === "string" ? sp.status : "active";
  const groupId = typeof sp.group === "string" ? sp.group : "";
  const page = Math.max(1, Number(typeof sp.page === "string" ? sp.page : 1) || 1);

  const supabase = await createClient();
  const { data: groups } = await supabase.from("groups").select("id, name").eq("status", "active").order("name");

  // Guruh bo'yicha filtr bazada bajariladi (sahifalash to'g'ri ishlashi uchun)
  const select = groupId
    ? "id, full_name, phone, parent_phone, status, filter:group_students!inner(group_id, left_at), group_students(group_id, left_at, group:groups(name))"
    : "id, full_name, phone, parent_phone, status, group_students(group_id, left_at, group:groups(name))";
  let query = supabase.from("students").select(select, { count: "exact" }).order("full_name").order("id");
  if (status !== "all") query = query.eq("status", status);
  if (groupId) query = query.eq("filter.group_id", groupId).is("filter.left_at", null);
  if (q) {
    const safe = q.replace(/[%,()]/g, " ");
    query = query.or(`full_name.ilike.%${safe}%,phone.ilike.%${safe}%,parent_phone.ilike.%${safe}%`);
  }
  const from = (page - 1) * PAGE_SIZE;
  const { data: studentsRaw, count } = await query.range(from, from + PAGE_SIZE - 1);
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  type M = { group_id: string; left_at: string | null; group: { name: string } | null };
  type S = { id: string; full_name: string; phone: string | null; parent_phone: string; status: string; group_students: M[] };
  const students = ((studentsRaw ?? []) as unknown as S[]).map((s) => ({
    ...s,
    groups: s.group_students.filter((m) => !m.left_at),
  }));

  const ids = students.map((s) => s.id);
  const { data: balances } = ids.length
    ? await supabase.from("student_balances").select("student_id, debt").in("student_id", ids)
    : { data: [] };
  const debtBy = new Map((balances ?? []).map((b) => [b.student_id, b.debt as number]));
  const filtered = Boolean(q || groupId || status !== "active");

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (groupId) params.set("group", groupId);
    if (status !== "active") params.set("status", status);
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return `/students${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="O'quvchilar"
        subtitle={`${total} ta o'quvchi`}
        actions={
          <>
            <LinkButton href="/students/new">+ Yangi o&apos;quvchi</LinkButton>
            <LinkButton href="/students/import" variant="secondary">
              Excel&apos;dan yuklash
            </LinkButton>
          </>
        }
      />

      <Card>
        <div className="space-y-2 border-b border-zinc-100 p-3 sm:grid sm:grid-cols-[2fr_1fr_1fr] sm:gap-3 sm:space-y-0 sm:p-4">
          <form role="search">
            {groupId && <input type="hidden" name="group" value={groupId} />}
            {status !== "active" && <input type="hidden" name="status" value={status} />}
            <Input name="q" type="search" defaultValue={q} placeholder="Ism yoki telefon bo'yicha qidirish…" aria-label="Qidirish" />
          </form>
          <div className="grid grid-cols-2 gap-2 sm:contents">
            <AutoSelect name="group" defaultValue={groupId} aria-label="Guruh">
              <option value="">Hamma guruhlar</option>
              {(groups ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </AutoSelect>
            <AutoSelect name="status" defaultValue={status === "active" ? "" : status} aria-label="Holat">
              <option value="">Faol</option>
              <option value="paused">To&apos;xtatgan</option>
              <option value="left">Ketgan</option>
              <option value="all">Hammasi</option>
            </AutoSelect>
          </div>
        </div>

        {students.length === 0 ? (
          <EmptyState
            title={filtered ? "Hech narsa topilmadi" : "Hali o'quvchi yo'q"}
            text={filtered ? "Qidiruv shartlarini o'zgartirib ko'ring." : "Birinchi o'quvchini qo'shing."}
            action={
              filtered ? (
                <Link href="/students" className="text-sm font-medium text-indigo-700 hover:underline">
                  Filtrlarni tozalash
                </Link>
              ) : (
                <LinkButton href="/students/new">+ Yangi o&apos;quvchi</LinkButton>
              )
            }
          />
        ) : (
          <>
            <ul className="md:hidden">
              {students.map((s) => (
                <ListRow
                  key={s.id}
                  href={`/students/${s.id}`}
                  title={s.full_name}
                  subtitle={
                    <>
                      {s.groups.length ? s.groups.map((g) => g.group?.name).join(", ") : "Guruhsiz"}
                      {s.status !== "active" && ` · ${STUDENT_STATUS[s.status].label}`}
                    </>
                  }
                  right={
                    <span className="text-sm tabular-nums">
                      <DebtCell debt={debtBy.get(s.id) ?? 0} />
                    </span>
                  }
                />
              ))}
            </ul>

            <div className="hidden md:block">
              <Table>
                <thead>
                  <tr>
                    <th className={th}>O&apos;quvchi</th>
                    <th className={th}>Ota-ona telefoni</th>
                    <th className={th}>Guruhlar</th>
                    <th className={th}>Holat</th>
                    <th className={`${th} text-right`}>Qarz</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => (
                    <tr key={s.id} className="hover:bg-zinc-50">
                      <td className={td}>
                        <Link href={`/students/${s.id}`} className="font-medium text-zinc-900 hover:text-indigo-700">
                          {s.full_name}
                        </Link>
                        {s.phone && <div className="text-xs text-zinc-500">{s.phone}</div>}
                      </td>
                      <td className={`${td} whitespace-nowrap`}>{s.parent_phone}</td>
                      <td className={td}>
                        {s.groups.length ? (
                          <div className="flex flex-wrap gap-1">
                            {s.groups.map((g) => (
                              <Badge key={g.group_id} className="bg-zinc-50 text-zinc-700 ring-zinc-200">
                                {g.group?.name}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <span className="text-zinc-400">—</span>
                        )}
                      </td>
                      <td className={td}>
                        <Badge className={STUDENT_STATUS[s.status].cls}>{STUDENT_STATUS[s.status].label}</Badge>
                      </td>
                      <td className={`${td} whitespace-nowrap text-right tabular-nums`}>
                        <DebtCell debt={debtBy.get(s.id) ?? 0} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>

            {pages > 1 && (
              <nav className="flex items-center justify-between gap-2 border-t border-zinc-100 px-4 py-3 text-sm" aria-label="Sahifalar">
                <Link
                  href={pageHref(page - 1)}
                  aria-disabled={page <= 1}
                  className={cn(buttonClass("secondary"), page <= 1 && "pointer-events-none opacity-40")}
                >
                  ← Oldingi
                </Link>
                <span className="text-zinc-500">
                  {from + 1}–{Math.min(from + PAGE_SIZE, total)} / {total}
                </span>
                <Link
                  href={pageHref(page + 1)}
                  aria-disabled={page >= pages}
                  className={cn(buttonClass("secondary"), page >= pages && "pointer-events-none opacity-40")}
                >
                  Keyingi →
                </Link>
              </nav>
            )}
          </>
        )}
      </Card>
    </>
  );
}
