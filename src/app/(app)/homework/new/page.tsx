import type { Metadata } from "next";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { todayTashkent } from "@/lib/format";
import { HomeworkForm } from "../homework-form";

export const metadata: Metadata = { title: "Yangi vazifa" };

export default async function NewHomeworkPage({ searchParams }: PageProps<"/homework/new">) {
  const profile = await getProfile();
  const sp = await searchParams;
  const supabase = await createClient();
  let q = supabase.from("groups").select("id, name").eq("status", "active").order("name");
  if (profile.role !== "admin") q = q.eq("teacher_id", profile.id);
  const { data: groups } = await q;
  const groupId = typeof sp.group === "string" && groups?.some((g) => g.id === sp.group) ? sp.group : undefined;

  return (
    <>
      <PageHeader title="Yangi vazifa" back={groupId ? { href: `/groups/${groupId}?tab=homework`, label: "Guruh" } : { href: "/homework", label: "Vazifalar" }} />
      <Card className="max-w-3xl p-4 sm:p-5">
        {groups?.length ? (
          <HomeworkForm groups={groups} defaultGroupId={groupId} today={todayTashkent()} />
        ) : (
          <EmptyState title="Faol guruh yo'q" text="Vazifa berish uchun avval guruh kerak." />
        )}
      </Card>
    </>
  );
}
