import type { Metadata } from "next";
import { getMyStudent } from "@/lib/cabinet";
import { createClient } from "@/lib/supabase/server";
import { HOMEWORK_STATUS } from "@/lib/homework";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { addDays, formatDate, todayTashkent } from "@/lib/format";
import { FileButton } from "../../(app)/homework/[id]/file-button";

export const metadata: Metadata = { title: "Vazifalar" };

export default async function MyHomework() {
  const { profile, groups } = await getMyStudent();
  const supabase = await createClient();
  const today = todayTashkent();
  const groupIds = groups.map((g) => g.id);

  const [{ data: homeworks }, { data: results }] = await Promise.all([
    groupIds.length
      ? supabase
          .from("homeworks")
          .select("id, title, description, group_id, given_at, due_date, max_score, file_name")
          .in("group_id", groupIds)
          .gte("due_date", addDays(today, -90))
          .order("due_date", { ascending: false })
      : Promise.resolve({ data: [] as never[] }),
    supabase.from("homework_results").select("homework_id, status, score, is_late, comment").eq("student_id", profile.student_id),
  ]);

  const groupBy = new Map(groups.map((g) => [g.id, g]));
  const resultBy = new Map((results ?? []).map((r) => [r.homework_id, r]));
  // Guruhga qo'shilishdan oldingi yoki chiqqandan keyingi vazifalar ko'rsatilmaydi
  const list = (homeworks ?? []).filter((h) => {
    const g = groupBy.get(h.group_id);
    return g && g.joined_at <= h.due_date && (!g.left_at || g.left_at > h.given_at);
  });
  const checked = list.filter((h) => resultBy.has(h.id));
  const score = checked.reduce((s, h) => s + (resultBy.get(h.id)!.status === "done" ? 1 : resultBy.get(h.id)!.status === "partial" ? 0.5 : 0), 0);
  const pct = checked.length ? Math.round((score / checked.length) * 100) : null;

  return (
    <>
      <PageHeader title="Vazifalar" subtitle={pct === null ? "Oxirgi 3 oy" : `Oxirgi 3 oy · bajarish ${pct}%`} />
      {list.length === 0 ? (
        <Card>
          <EmptyState title="Vazifa yo'q" />
        </Card>
      ) : (
        <div className="space-y-3">
          {list.map((h) => {
            const r = resultBy.get(h.id);
            const open = h.due_date >= today;
            return (
              <Card key={h.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{h.title}</p>
                    <p className="text-xs text-zinc-500">
                      {groupBy.get(h.group_id)?.name} · muddat {h.due_date === today ? "bugun" : formatDate(h.due_date, false)}
                      {h.max_score && ` · maks. ${h.max_score} ball`}
                    </p>
                  </div>
                  {r ? (
                    <Badge className={HOMEWORK_STATUS[r.status].cls}>{HOMEWORK_STATUS[r.status].label}</Badge>
                  ) : open ? (
                    <Badge className="bg-amber-50 text-amber-700 ring-amber-200">Topshirish kerak</Badge>
                  ) : (
                    <Badge className="bg-zinc-50 text-zinc-600 ring-zinc-200">Tekshirilmoqda</Badge>
                  )}
                </div>
                {h.description && <p className="mt-2 whitespace-pre-wrap text-sm text-zinc-700">{h.description}</p>}
                {h.file_name && (
                  <div className="mt-3">
                    <FileButton homeworkId={h.id} fileName={h.file_name} />
                  </div>
                )}
                {r && (r.score !== null || r.comment || r.is_late) && (
                  <div className="mt-3 rounded-lg bg-zinc-50 px-3 py-2 text-sm text-zinc-700">
                    {r.score !== null && h.max_score && (
                      <span className="font-medium">
                        Ball: {r.score}/{h.max_score}
                      </span>
                    )}
                    {r.is_late && <span className="ml-2 text-amber-700">kech topshirilgan</span>}
                    {r.comment && <p className="mt-0.5 text-zinc-600">O&apos;qituvchi izohi: «{r.comment}»</p>}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
