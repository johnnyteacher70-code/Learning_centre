import Link from "next/link";
import type { Metadata } from "next";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, EmptyState, LinkButton, PageHeader, Tabs } from "@/components/ui";
import { formatMoney, formatTime, formatWeekdays } from "@/lib/format";

export const metadata: Metadata = { title: "Guruhlar" };

export default async function GroupsPage({ searchParams }: PageProps<"/groups">) {
  const profile = await getProfile();
  const isAdmin = profile.role === "admin";
  const sp = await searchParams;
  const status = sp.status === "archived" ? "archived" : "active";

  const supabase = await createClient();
  let query = supabase
    .from("groups")
    .select("id, name, subject, weekdays, start_time, monthly_price, status, teacher:profiles(full_name), group_students(id, left_at)")
    .eq("status", status)
    .order("name");
  if (!isAdmin) query = query.eq("teacher_id", profile.id);
  const { data: groups } = await query;

  return (
    <>
      <PageHeader
        title="Guruhlar"
        subtitle={isAdmin ? "Markazdagi barcha guruhlar" : "Sizga biriktirilgan guruhlar"}
        actions={isAdmin && <LinkButton href="/groups/new">+ Yangi guruh</LinkButton>}
      />
      {isAdmin && (
        <Tabs
          active={status}
          tabs={[
            { key: "active", label: "Faol", href: "/groups" },
            { key: "archived", label: "Arxiv", href: "/groups?status=archived" },
          ]}
        />
      )}

      {!groups?.length ? (
        <Card>
          <EmptyState
            title={status === "archived" ? "Arxivda guruh yo'q" : "Hali guruh yo'q"}
            text={isAdmin ? "Birinchi guruhni yarating va unga o'quvchilarni qo'shing." : "Sizga hali guruh biriktirilmagan."}
            action={isAdmin && status === "active" && <LinkButton href="/groups/new">+ Yangi guruh</LinkButton>}
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {groups.map((g) => {
            const count = g.group_students.filter((m) => !m.left_at).length;
            const teacher = (g.teacher as unknown as { full_name: string } | null)?.full_name;
            return (
              <Link key={g.id} href={`/groups/${g.id}`}>
                <Card className="h-full p-4 transition-colors hover:border-indigo-300">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold text-zinc-900">{g.name}</h3>
                      {g.subject && <p className="text-sm text-zinc-500">{g.subject}</p>}
                    </div>
                    <Badge className="bg-indigo-50 text-indigo-700 ring-indigo-200">{count} o&apos;quvchi</Badge>
                  </div>
                  <dl className="mt-4 space-y-1.5 text-sm">
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">O&apos;qituvchi</dt>
                      <dd className="truncate text-zinc-800">{teacher ?? "—"}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-zinc-500">Kunlar</dt>
                      <dd className="text-zinc-800">
                        {formatWeekdays(g.weekdays)} {formatTime(g.start_time)}
                      </dd>
                    </div>
                    {isAdmin && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-zinc-500">Oylik narx</dt>
                        <dd className="tabular-nums text-zinc-800">{formatMoney(g.monthly_price)}</dd>
                      </div>
                    )}
                  </dl>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
