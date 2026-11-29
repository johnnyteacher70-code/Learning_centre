import type { Metadata } from "next";
import { getMyStudent } from "@/lib/cabinet";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, CardHeader, EmptyState, PageHeader, Stat, cn } from "@/components/ui";
import { CHARGE_STATUS, formatDate, formatMoney, formatMonth } from "@/lib/format";

export const metadata: Metadata = { title: "To'lovlar" };

export default async function MyPayments() {
  const { profile, groups } = await getMyStudent();
  const supabase = await createClient();
  const [{ data: balance }, { data: charges }, { data: payments }] = await Promise.all([
    supabase.from("student_balances").select("debt, total_paid, unpaid_months").eq("student_id", profile.student_id).maybeSingle(),
    supabase.from("charge_status").select("id, group_id, month, amount, paid_amount, remaining, status").eq("student_id", profile.student_id).order("month", { ascending: false }),
    supabase.from("payments").select("id, amount, paid_at, method, is_cancelled").eq("student_id", profile.student_id).order("paid_at", { ascending: false }),
  ]);
  const groupName = new Map(groups.map((g) => [g.id, g.name]));
  const debt = balance?.debt ?? 0;

  return (
    <>
      <PageHeader title="To'lovlar" subtitle="To'lovlar markaz administratoriga qilinadi" />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4">
        <Stat
          label={debt < 0 ? "Oldindan to'lov" : "To'lanishi kerak"}
          value={formatMoney(Math.abs(debt))}
          tone={debt > 0 ? "danger" : "good"}
          hint={debt > 0 ? `${balance?.unpaid_months ?? 0} oy to'liq to'lanmagan` : "Qarz yo'q"}
        />
        <Stat label="Jami to'langan" value={formatMoney(balance?.total_paid ?? 0)} />
      </div>
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Oylik hisob" />
          {!charges?.length ? (
            <EmptyState title="Hisob yo'q" />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {charges.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="min-w-0">
                    <span className="block font-medium">{formatMonth(c.month)}</span>
                    <span className="block truncate text-xs text-zinc-500">{groupName.get(c.group_id) ?? ""}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block tabular-nums">{formatMoney(c.amount)}</span>
                    <Badge className={CHARGE_STATUS[c.status].cls}>{CHARGE_STATUS[c.status].label}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="To'lovlar tarixi" />
          {!payments?.length ? (
            <EmptyState title="To'lov yo'q" />
          ) : (
            <ul className="divide-y divide-zinc-100">
              {payments.map((p) => (
                <li key={p.id} className={cn("flex items-center justify-between gap-3 px-4 py-3 text-sm", p.is_cancelled && "text-zinc-400")}>
                  <span>
                    {formatDate(p.paid_at)} · {p.method === "card" ? "Karta" : "Naqd"}
                    {p.is_cancelled && " · bekor qilingan"}
                  </span>
                  <span className={cn("font-medium tabular-nums", p.is_cancelled && "line-through")}>{formatMoney(p.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
