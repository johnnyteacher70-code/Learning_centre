import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { Card, PageHeader, buttonClass } from "@/components/ui";
import { Importer } from "./importer";

export const metadata: Metadata = { title: "Excel'dan yuklash" };

export default async function ImportStudentsPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader
        title="O'quvchilarni Excel'dan yuklash"
        back={{ href: "/students", label: "O'quvchilar" }}
        subtitle="Avval shablonni yuklab oling, to'ldiring va shu yerga yuklang."
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <Card>
          <Importer />
        </Card>
        <Card className="h-fit space-y-3 p-4 text-sm text-zinc-600">
          <p className="font-semibold text-zinc-900">Qanday ishlaydi</p>
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>Shablonni yuklab oling.</li>
            <li>Har bir o&apos;quvchini alohida qatorga yozing. Ism-familiya va ota-ona telefoni majburiy.</li>
            <li>Guruhni ro&apos;yxatdan tanlang (ixtiyoriy).</li>
            <li>Faylni yuklang — har bir qator tekshiriladi, keyin tasdiqlaysiz.</li>
          </ol>
          <p className="text-xs text-zinc-500">Bazada allaqachon bor o&apos;quvchilar (bir xil ism va ota-ona telefoni) qayta qo&apos;shilmaydi.</p>
          <a href="/students/import/template" download className={buttonClass("secondary", "w-full")}>
            ⬇ Shablonni yuklab olish
          </a>
        </Card>
      </div>
    </>
  );
}
