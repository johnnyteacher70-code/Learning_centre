import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AutoSelect } from "@/components/form";
import { Badge, Card, EmptyState, PageHeader, buttonClass, cn } from "@/components/ui";
import { ATTENDANCE_STATUS, formatMoney, formatMonth, formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "O'zgarishlar tarixi" };

const PAGE = 50;
const TABLES: Record<string, string> = { payments: "To'lov", monthly_charges: "Oylik hisob", attendance: "Davomat" };
const ACTIONS: Record<string, { label: string; cls: string }> = {
  insert: { label: "Qo'shildi", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  update: { label: "O'zgardi", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
  delete: { label: "O'chirildi", cls: "bg-red-50 text-red-700 ring-red-200" },
};

type Row = Record<string, unknown> | null;

function describe(table: string, action: string, oldV: Row, newV: Row, students: Map<string, string>) {
  const v = (newV ?? oldV ?? {}) as Record<string, unknown>;
  const who = students.get(String(v.student_id ?? "")) ?? "o'quvchi";
  if (table === "payments") {
    if (action === "update" && newV?.is_cancelled && !oldV?.is_cancelled) return `${who}: ${formatMoney(Number(v.amount))} to'lov bekor qilindi («${newV.cancel_reason ?? ""}»)`;
    return `${who}: ${formatMoney(Number(v.amount))} to'lov, ${formatDate(String(v.paid_at ?? ""))}`;
  }
  if (table === "monthly_charges") {
    const month = v.month ? formatMonth(String(v.month)) : "";
    if (action === "update" && oldV && newV) return `${who}: ${month} hisobi ${formatMoney(Number(oldV.amount))} → ${formatMoney(Number(newV.amount))}`;
    return `${who}: ${month} hisobi ${formatMoney(Number(v.amount))}`;
  }
  if (table === "attendance") {
    const st = (s: unknown) => ATTENDANCE_STATUS[String(s)]?.label ?? String(s);
    if (action === "update" && oldV && newV && oldV.status !== newV.status) return `${who}: ${st(oldV.status)} → ${st(newV.status)}`;
    return `${who}: ${st(v.status)}`;
  }
  return "";
}

export default async function AuditPage({ searchParams }: PageProps<"/settings/audit">) {
  await requireAdmin();
  const sp = await searchParams;
  const table = typeof sp.table === "string" && sp.table in TABLES ? sp.table : "";
  const page = Math.max(1, Number(typeof sp.page === "string" ? sp.page : 1) || 1);
  const supabase = await createClient();

  let q = supabase
    .from("audit_log")
    .select("id, table_name, action, old_value, new_value, user_id, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (table) q = q.eq("table_name", table);
  // Davomatdagi oddiy kiritishlar juda ko'p — standart ko'rinishda faqat pul va o'zgartirishlar
  else q = q.or("table_name.neq.attendance,action.neq.insert");
  const from = (page - 1) * PAGE;
  const { data: logs, count } = await q.range(from, from + PAGE - 1);

  const userIds = [...new Set((logs ?? []).map((l) => l.user_id).filter(Boolean))] as string[];
  const studentIds = [
    ...new Set(
      (logs ?? []).map((l) => String(((l.new_value ?? l.old_value) as Record<string, unknown> | null)?.student_id ?? "")).filter(Boolean),
    ),
  ];
  const [{ data: users }, { data: students }] = await Promise.all([
    userIds.length ? supabase.from("profiles").select("id, full_name").in("id", userIds) : Promise.resolve({ data: [] as { id: string; full_name: string }[] }),
    studentIds.length ? supabase.from("students").select("id, full_name").in("id", studentIds) : Promise.resolve({ data: [] as { id: string; full_name: string }[] }),
  ]);
  const userName = new Map((users ?? []).map((u) => [u.id, u.full_name]));
  const studentName = new Map((students ?? []).map((s) => [s.id, s.full_name]));
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const href = (p: number) => `/settings/audit?${new URLSearchParams({ ...(table ? { table } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;

  return (
    <>
      <PageHeader title="O'zgarishlar tarixi" subtitle="To'lovlar, oylik hisoblar va davomatdagi har bir o'zgarish" back={{ href: "/settings", label: "Sozlamalar" }} />
      <Card>
        <div className="border-b border-zinc-100 p-3 sm:max-w-xs sm:p-4">
          <AutoSelect name="table" defaultValue={table} aria-label="Bo'lim">
            <option value="">Pul va o&apos;zgartirishlar</option>
            <option value="payments">To&apos;lovlar</option>
            <option value="monthly_charges">Oylik hisoblar</option>
            <option value="attendance">Davomat (hammasi)</option>
          </AutoSelect>
        </div>
        {!logs?.length ? (
          <EmptyState title="Yozuv yo'q" />
        ) : (
          <ul>
            {logs.map((l) => (
              <li key={l.id} className="border-b border-zinc-100 px-4 py-3 text-sm last:border-b-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-zinc-50 text-zinc-700 ring-zinc-200">{TABLES[l.table_name] ?? l.table_name}</Badge>
                  <Badge className={ACTIONS[l.action]?.cls ?? ""}>{ACTIONS[l.action]?.label ?? l.action}</Badge>
                  <span className="text-xs text-zinc-500">
                    {new Date(l.created_at).toLocaleString("uz-UZ", { timeZone: "Asia/Tashkent", dateStyle: "medium", timeStyle: "short" })}
                    {" · "}
                    {l.user_id ? (userName.get(l.user_id) ?? "Foydalanuvchi") : "Tizim (avtomatik)"}
                  </span>
                </div>
                <p className="mt-1 text-zinc-800">{describe(l.table_name, l.action, l.old_value as Row, l.new_value as Row, studentName)}</p>
              </li>
            ))}
          </ul>
        )}
        {pages > 1 && (
          <nav className="flex items-center justify-between gap-2 border-t border-zinc-100 px-4 py-3 text-sm">
            <Link href={href(page - 1)} className={cn(buttonClass("secondary"), page <= 1 && "pointer-events-none opacity-40")}>
              ← Yangiroq
            </Link>
            <span className="text-zinc-500">
              {page} / {pages}
            </span>
            <Link href={href(page + 1)} className={cn(buttonClass("secondary"), page >= pages && "pointer-events-none opacity-40")}>
              Eskiroq →
            </Link>
          </nav>
        )}
      </Card>
    </>
  );
}
