import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, PageHeader } from "@/components/ui";
import { StudentForm } from "../../student-form";
import { updateStudent } from "../../actions";

export default async function EditStudentPage({ params }: PageProps<"/students/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();
  const { data: student } = await supabase.from("students").select("*").eq("id", id).single();
  if (!student) notFound();
  return (
    <>
      <PageHeader title="O'quvchini tahrirlash" back={{ href: `/students/${id}`, label: student.full_name }} />
      <Card className="max-w-3xl p-5">
        <StudentForm action={updateStudent.bind(null, id)} values={student} submitLabel="Saqlash" />
      </Card>
    </>
  );
}
