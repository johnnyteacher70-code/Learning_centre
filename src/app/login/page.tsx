import type { Metadata } from "next";
import { ActionForm, SubmitButton } from "@/components/form";
import { Field, Input } from "@/components/ui";
import { Logo } from "@/components/logo";
import { getBranding } from "@/lib/branding";
import { login } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { centerName } = await getBranding();
  return { title: `Kirish · ${centerName}` };
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const { centerName, logoUrl } = await getBranding();
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <Logo url={logoUrl} className="mx-auto h-14 w-14" />
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">{centerName}</h1>
          <p className="mt-1 text-sm text-zinc-500">Guruhlar, davomat, vazifalar va to&apos;lovlar</p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          {sp.blocked && (
            <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Akkauntingiz bloklangan. Administratorga murojaat qiling.
            </p>
          )}
          <ActionForm action={login} className="space-y-4">
            <Field label="Login yoki telefon raqami">
              <Input name="username" autoComplete="username" autoCapitalize="none" required autoFocus placeholder="admin yoki +998 90 123 45 67" />
            </Field>
            <Field label="Parol">
              <Input name="password" type="password" autoComplete="current-password" required />
            </Field>
            <SubmitButton className="w-full" pendingText="Kirilmoqda…">
              Kirish
            </SubmitButton>
          </ActionForm>
          <p className="mt-4 text-center text-xs text-zinc-500">Parolni unutdingizmi? Markaz administratoriga murojaat qiling.</p>
        </div>
      </div>
    </main>
  );
}
