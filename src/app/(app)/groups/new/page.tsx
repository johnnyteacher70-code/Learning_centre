import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, PageHeader } from "@/components/ui";
import { GroupForm } from "../group-form";
import { createGroup } from "../actions";

export const metadata: Metadata = { title: "Yangi guruh" };

export default async function NewGroupPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data: teachers } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("is_active", true)
    .order("full_name");

  return (
    <>
      <PageHeader title="Yangi guruh" back={{ href: "/groups", label: "Guruhlar" }} />
      <Card className="max-w-3xl p-5">
        <GroupForm action={createGroup} teachers={teachers ?? []} submitLabel="Guruhni yaratish" />
      </Card>
    </>
  );
}
