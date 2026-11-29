import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { ActionForm, AutoSelect, SubmitButton } from "@/components/form";
import { Badge, Card, EmptyState, ListRow, PageHeader, Stat, Table, td, th } from "@/components/ui";
import { formatMoney, formatMonth, monthStart, todayTashkent } from "@/lib/format";
import { generateCharges } from "./actions";

export const metadata: Metadata = { title: "Qarzdorlik" };

export default async function DebtsPage({ searchParams }: PageProps<"/debts">) {
  await requireAdmin();
  const sp = await searchParams;
  const groupId = typeof sp.group === "string" ? sp.group : "";
  const sort = sp.sort === "months" ? "months" : sp.sort === "name" ? "name" : "debt";
  const thisMonth = monthStart(todayTashkent());

  const supabase = await createClient();
  const [balances, { data: groups }, memberships, monthCharges, monthPayments, { data: settings }] = await Promise.all([
    fetchAll((a, b) => supabase.from("student_balances").select("*").gt("debt", 0).order("student_id").range(a, b)),
    supabase.from("groups").select("id, name").order("name"),
    fetchAll((a, b) => supabase.from("group_students").select("id, student_id, group_id, left_at").is("left_at", null).order("id").range(a, b)),
    fetchAll((a, b) => supabase.from("monthly_charges").select("id, amount").eq("month", thisMonth).order("id").range(a, b)),
    fetchAll((a, b) => supabase.from("payments").select("id, amount").eq("is_cancelled", false).gte("paid_at", thisMonth).order("id").range(a, b)),
    supabase.from("settings").select("debt_months_threshold").single(),
  ]);

  const groupName = new Map((groups ?? []).map((g) => [g.id, g.name]));
  const groupsOf = new Map<string, string[]>();
  for (const m of memberships ?? []) {
    if (m.left_at) continue;
    groupsOf.set(m.student_id, [...(groupsOf.get(m.student_id) ?? []), m.group_id]);
  }

  let rows = balances ?? [];
  if (groupId) rows = rows.filter((b) => groupsOf.get(b.student_id)?.includes(groupId));
  rows.sort((a, b) =>
    sort === "name" ? a.full_name.localeCompare(b.full_name) : sort === "months" ? b.unpaid_months - a.unpaid_months || b.debt - a.debt : b.debt - a.debt,
  );

  const totalDebt = rows.reduce((s, r) => s + r.debt, 0);
  const charged = (monthCharges ?? []).reduce((s, r) => s + r.amount, 0);
  const paid = (monthPayments ?? []).reduce((s, r) => s + r.amount, 0);
  const threshold = settings?.debt_months_threshold ?? 2;
  const monthsBadge = (n: number) => (n >= threshold ? "bg-red-50 text-red-700 ring-red-200" : "bg-amber-50 text-amber-700 ring-amber-200");
  const groupNames = (id: string) => (groupsOf.get(id) ?? []).map((g) => groupName.get(g)).join(", ");

  return (
    <>
      <PageHeader
        title="Qarzdorlik"
        subtitle="Qarz = yozilgan oylik hisoblar − to'lovlar"
        actions={
          <ActionForm action={generateCharges} className="space-y-2">
            <input type="hidden" name="month" value={todayTashkent()} />
            <SubmitButton variant="secondary" pendingText="Tekshirilmoqda…" className="w-full">
              {formatMonth(thisMonth)} hisoblarini tekshirish
            </SubmitButton>
          </ActionForm>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Umumiy qarz" value={formatMoney(totalDebt)} tone={totalDebt > 0 ? "danger" : "default"} />
        <Stat label="Qarzdorlar soni" value={rows.length} />
        <Stat label={`${formatMonth(thisMonth)}: hisoblangan`} value={formatMoney(charged)} />
        <Stat label={`${formatMonth(thisMonth)}: to'langan`} value={formatMoney(paid)} tone="good" />
      </div>

      <Card>
        <div className="grid grid-cols-2 gap-2 border-b border-zinc-100 p-3 sm:max-w-xl sm:gap-3 sm:p-4">
          <AutoSelect name="group" defaultValue={groupId} aria-label="Guruh">
            <option value="">Hamma guruhlar</option>
            {(groups ?? []).map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </AutoSelect>
          <AutoSelect name="sort" defaultValue={sort === "debt" ? "" : sort} aria-label="Saralash">
            <option value="">Summa bo&apos;yicha</option>
            <option value="months">Oylar bo&apos;yicha</option>
            <option value="name">Ism bo&apos;yicha</option>
          </AutoSelect>
        </div>

        {rows.length === 0 ? (
          <EmptyState title="Qarzdor yo'q" text={groupId ? "Bu guruhda qarzdor yo'q." : "Barcha o'quvchilar hisoblarini to'lagan."} />
        ) : (
          <>
            <ul className="md:hidden">
              {rows.map((r) => (
                <ListRow
                  key={r.student_id}
                  href={`/students/${r.student_id}`}
                  title={r.full_name}
                  subtitle={groupNames(r.student_id) || "Guruhsiz"}
                  right={
                    <>
                      <div className="text-sm font-semibold tabular-nums text-red-600">{formatMoney(r.debt)}</div>
                      <Badge className={`mt-1 ${monthsBadge(r.unpaid_months)}`}>{r.unpaid_months} oy</Badge>
                    </>
                  }
                />
              ))}
            </ul>

            <div className="hidden md:block">
              <Table>
                <thead>
                  <tr>
                    <th className={th}>O&apos;quvchi</th>
                    <th className={th}>Guruh</th>
                    <th className={th}>Ota-ona telefoni</th>
                    <th className={th}>Qarz oylari</th>
                    <th className={`${th} text-right`}>Qarz</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.student_id} className="hover:bg-zinc-50">
                      <td className={td}>
                        <Link href={`/students/${r.student_id}`} className="font-medium hover:text-indigo-700">
                          {r.full_name}
                        </Link>
                        {r.status !== "active" && <div className="text-xs text-zinc-500">{r.status === "left" ? "Ketgan" : "To'xtatgan"}</div>}
                      </td>
                      <td className={`${td} text-zinc-600`}>{groupNames(r.student_id) || "—"}</td>
                      <td className={`${td} whitespace-nowrap`}>
                        <a href={`tel:${r.parent_phone}`} className="hover:text-indigo-700">
                          {r.parent_phone}
                        </a>
                      </td>
                      <td className={td}>
                        <Badge className={monthsBadge(r.unpaid_months)}>
                          {r.unpaid_months} oy{r.oldest_unpaid_month ? ` · ${formatMonth(r.oldest_unpaid_month)} dan` : ""}
                        </Badge>
                      </td>
                      <td className={`${td} whitespace-nowrap text-right font-semibold tabular-nums text-red-600`}>{formatMoney(r.debt)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          </>
        )}
      </Card>
    </>
  );
}
