import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, PageHeader } from "@/components/ui";
import { GroupForm } from "../../group-form";
import { updateGroup } from "../../actions";

export default async function EditGroupPage({ params }: PageProps<"/groups/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: group }, { data: teachers }] = await Promise.all([
    supabase.from("groups").select("*").eq("id", id).single(),
    supabase.from("profiles").select("id, full_name").eq("is_active", true).order("full_name"),
  ]);
  if (!group) notFound();

  return (
    <>
      <PageHeader title="Guruhni tahrirlash" back={{ href: `/groups/${id}`, label: group.name }} />
      <Card className="max-w-3xl p-5">
        <GroupForm action={updateGroup.bind(null, id)} teachers={teachers ?? []} values={group} submitLabel="Saqlash" />
      </Card>
    </>
  );
}
