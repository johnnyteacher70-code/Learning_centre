import { createClient } from "@/lib/supabase/server";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/form";
import { Modal } from "@/components/modal";
import { Badge, Field, Input } from "@/components/ui";
import { createStudentAccount, resetStudentPassword, setStudentAccountActive } from "../actions";

function suggestUsername(fullName: string) {
  const map: Record<string, string> = { "o'": "o", "g'": "g", sh: "sh", ch: "ch" };
  const base = fullName
    .toLowerCase()
    .replace(/[ʻʼ'`]/g, "'")
    .replace(/o'|g'/g, (m) => map[m])
    .replace(/[^a-z\s]/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join(".");
  return (base || "oquvchi").slice(0, 24);
}

function suggestPassword() {
  const c = "abcdefghjkmnpqrstuvwxyz23456789";
  let s = "";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  for (const b of bytes) s += c[b % c.length];
  return s;
}

/** Admin uchun: o'quvchi / ota-ona kabinetini boshqarish */
export async function CabinetAccess({ studentId, fullName, parentPhone }: { studentId: string; fullName: string; parentPhone: string }) {
  const supabase = await createClient();
  const { data: account } = await supabase.from("profiles").select("id, username, is_active").eq("student_id", studentId).maybeSingle();

  return (
    <Modal trigger={account ? "Kabinet" : "+ Kabinet"} title="O'quvchi / ota-ona kabineti" description={fullName}>
      {!account ? (
        <ActionForm action={createStudentAccount.bind(null, studentId)} closeOnSuccess={false} className="space-y-4">
          <p className="text-sm text-zinc-600">
            Kabinetda o&apos;quvchi va ota-ona davomat, vazifalar, baholar va to&apos;lovlarni ko&apos;radi. Hech narsani o&apos;zgartira olmaydi.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Login">
              <Input name="username" required defaultValue={suggestUsername(fullName)} autoCapitalize="none" pattern="[a-zA-Z0-9._\-]{3,32}" />
            </Field>
            <Field label="Parol">
              <Input name="password" required minLength={6} defaultValue={suggestPassword()} autoComplete="off" />
            </Field>
          </div>
          <p className="text-xs text-zinc-500">Ota-ona telefon raqami ({parentPhone}) bilan ham kirish mumkin bo&apos;ladi.</p>
          <SubmitButton className="w-full">Kabinetni ochish</SubmitButton>
        </ActionForm>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-3 rounded-lg bg-zinc-50 p-3 text-sm">
            <span>
              Login: <span className="font-mono font-medium">{account.username}</span>
            </span>
            {account.is_active ? (
              <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">Faol</Badge>
            ) : (
              <Badge className="bg-zinc-100 text-zinc-600 ring-zinc-200">Bloklangan</Badge>
            )}
          </div>
          <ActionForm action={resetStudentPassword.bind(null, studentId, account.id)} closeOnSuccess={false} className="space-y-3">
            <p className="text-sm font-semibold">Yangi parol</p>
            <Input name="password" required minLength={6} defaultValue={suggestPassword()} autoComplete="off" aria-label="Yangi parol" />
            <SubmitButton variant="secondary" className="w-full">
              Parolni o&apos;rnatish
            </SubmitButton>
          </ActionForm>
          <form action={setStudentAccountActive.bind(null, studentId, account.id, !account.is_active)} className="border-t border-zinc-100 pt-5">
            <ConfirmButton
              variant={account.is_active ? "danger" : "secondary"}
              className="w-full"
              message={account.is_active ? "Kabinet bloklansinmi? Ota-ona tizimga kira olmaydi." : "Kabinet qayta ochilsinmi?"}
            >
              {account.is_active ? "Kabinetni bloklash" : "Blokdan chiqarish"}
            </ConfirmButton>
          </form>
        </div>
      )}
    </Modal>
  );
}
