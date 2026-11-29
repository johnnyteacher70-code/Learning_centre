import type { Metadata } from "next";
import { requireStudent } from "@/lib/auth";
import { ActionForm, SubmitButton } from "@/components/form";
import { Card, Field, Input, PageHeader } from "@/components/ui";
import { changeOwnPassword } from "../../(app)/settings/actions";

export const metadata: Metadata = { title: "Parol" };

export default async function MyPassword() {
  const profile = await requireStudent();
  return (
    <>
      <PageHeader title="Parolni o'zgartirish" back={{ href: "/me", label: "Kabinet" }} />
      <Card className="max-w-md">
        <ActionForm action={changeOwnPassword} resetOnSuccess className="space-y-4 p-4">
          <p className="text-sm text-zinc-500">
            Login: <span className="font-mono text-zinc-800">{profile.username}</span>
          </p>
          <Field label="Yangi parol">
            <Input name="password" type="password" minLength={6} required autoComplete="new-password" />
          </Field>
          <Field label="Parolni takrorlang">
            <Input name="confirm" type="password" minLength={6} required autoComplete="new-password" />
          </Field>
          <SubmitButton className="w-full">Saqlash</SubmitButton>
        </ActionForm>
      </Card>
    </>
  );
}
