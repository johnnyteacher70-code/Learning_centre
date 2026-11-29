import Link from "next/link";
import type { Metadata } from "next";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { homeworkProgress } from "@/lib/homework";
import { AutoSelect } from "@/components/form";
import { Badge, Card, EmptyState, LinkButton, PageHeader, cn } from "@/components/ui";
import { formatDate, todayTashkent } from "@/lib/format";

export const metadata: Metadata = { title: "Vazifalar" };

export default async function HomeworkListPage({ searchParams }: PageProps<"/homework">) {
  const profile = await getProfile();
  const isAdmin = profile.role === "admin";
  const sp = await searchParams;
  const groupId = typeof sp.group === "string" ? sp.group : "";
  const show = sp.show === "unchecked" ? "unchecked" : "all";
  const today = todayTashkent();

  const supabase = await createClient();
  let gq = supabase.from("groups").select("id, name").eq("status", "active").order("name");
  if (!isAdmin) gq = gq.eq("teacher_id", profile.id);
  const { data: groups } = await gq;

  let hq = supabase
    .from("homeworks")
    .select("id, title, group_id, given_at, due_date, max_score, file_name, group:groups!inner(name, status)")
    .order("due_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(200);
  if (groupId) hq = hq.eq("group_id", groupId);
  if (!isAdmin) hq = hq.in("group_id", (groups ?? []).map((g) => g.id).concat("00000000-0000-0000-0000-000000000000"));
  const { data: homeworksRaw } = await hq;
  const homeworks = (homeworksRaw ?? []).map((h) => ({ ...h, groupName: (h.group as unknown as { name: string }).name }));

  const progress = await homeworkProgress(supabase, homeworks);
  const list = show === "unchecked" ? homeworks.filter((h) => {
    const p = progress.get(h.id);
    return p && p.checked < p.assigned;
  }) : homeworks;
  const uncheckedCount = homeworks.filter((h) => {
    const p = progress.get(h.id);
    return p && p.checked < p.assigned && h.due_date <= today;
  }).length;

  const newHref = groupId ? `/homework/new?group=${groupId}` : "/homework/new";

  return (
    <>
      <PageHeader
        title="Vazifalar"
        subtitle={uncheckedCount ? `${uncheckedCount} ta vazifa tekshirilishi kerak` : "Uy vazifalari va ularning natijalari"}
        actions={(groups?.length ?? 0) > 0 && <LinkButton href={newHref}>+ Yangi vazifa</LinkButton>}
      />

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
          <AutoSelect name="show" defaultValue={show === "all" ? "" : show} aria-label="Ko'rsatish">
            <option value="">Hammasi</option>
            <option value="unchecked">Tekshirilmaganlar</option>
          </AutoSelect>
        </div>

        {list.length === 0 ? (
          <EmptyState
            title={show === "unchecked" ? "Tekshirilmagan vazifa yo'q" : "Hali vazifa berilmagan"}
            text={show === "unchecked" ? "Barcha vazifalar tekshirilgan." : "Guruhga birinchi vazifani bering."}
            action={show === "all" && (groups?.length ?? 0) > 0 && <LinkButton href={newHref}>+ Yangi vazifa</LinkButton>}
          />
        ) : (
          <ul>
            {list.map((h) => {
              const p = progress.get(h.id) ?? { assigned: 0, checked: 0, done: 0 };
              const overdue = h.due_date < today;
              const complete = p.assigned > 0 && p.checked >= p.assigned;
              const pct = p.assigned ? Math.round((p.checked / p.assigned) * 100) : 0;
              return (
                <li key={h.id} className="border-b border-zinc-100 last:border-b-0">
                  <Link href={`/homework/${h.id}`} className="flex items-center gap-4 px-4 py-3.5 hover:bg-zinc-50">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-zinc-900">
                        {h.title}
                        {h.file_name && <span className="ml-1.5 text-zinc-400" title="Fayl biriktirilgan">📎</span>}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-zinc-500">
                        {h.groupName} · muddat {formatDate(h.due_date, false)}
                        {h.due_date === today && <span className="font-medium text-amber-700"> · bugun</span>}
                      </p>
                      <div className="mt-2 flex items-center gap-2 sm:hidden">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
                          <div className={cn("h-full rounded-full", complete ? "bg-emerald-500" : "bg-indigo-500")} style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-xs tabular-nums text-zinc-500">
                          {p.checked}/{p.assigned}
                        </span>
                      </div>
                    </div>
                    <div className="hidden w-40 sm:block">
                      <div className="mb-1 flex justify-between text-xs text-zinc-500">
                        <span>Tekshirildi</span>
                        <span className="tabular-nums">
                          {p.checked}/{p.assigned}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100">
                        <div className={cn("h-full rounded-full", complete ? "bg-emerald-500" : "bg-indigo-500")} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    {complete ? (
                      <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">Tekshirilgan</Badge>
                    ) : overdue || h.due_date === today ? (
                      <Badge className="bg-amber-50 text-amber-700 ring-amber-200">Tekshirish kerak</Badge>
                    ) : (
                      <Badge className="bg-zinc-50 text-zinc-600 ring-zinc-200">Jarayonda</Badge>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
