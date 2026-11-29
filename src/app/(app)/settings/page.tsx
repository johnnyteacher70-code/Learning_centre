import type { Metadata } from "next";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/form";
import { Modal } from "@/components/modal";
import { Badge, Card, CardHeader, Field, Input, PageHeader, Select } from "@/components/ui";
import { addHoliday, addStandardHolidays, changeOwnPassword, createStaff, deleteHoliday, resetPassword, setStaffActive, updateSettings, updateStaff } from "./actions";
import { formatDate, todayTashkent } from "@/lib/format";
import { LogoUpload } from "./logo-upload";
import Link from "next/link";

export const metadata: Metadata = { title: "Sozlamalar" };

export default async function SettingsPage() {
  const profile = await getProfile();
  const isAdmin = profile.role === "admin";
  const supabase = await createClient();

  const today = todayTashkent();
  const year = Number(today.slice(0, 4));
  const [{ data: settings }, { data: staff }, { data: holidays }] = await Promise.all([
    supabase.from("settings").select("*").single(),
    isAdmin ? supabase.from("profiles").select("*").in("role", ["admin", "teacher"]).order("role").order("full_name") : Promise.resolve({ data: [] }),
    supabase.from("holidays").select("date, name").gte("date", `${year}-01-01`).order("date"),
  ]);
  const upcoming = (holidays ?? []).filter((h) => h.date >= today);
  const past = (holidays ?? []).filter((h) => h.date < today);

  return (
    <>
      <PageHeader
        title="Sozlamalar"
        actions={
          isAdmin && (
            <Link href="/settings/audit" className="text-sm font-medium text-indigo-700 hover:underline">
              O&apos;zgarishlar tarixi →
            </Link>
          )
        }
      />
      <div className="space-y-6">
        {isAdmin && (
          <Card>
            <CardHeader
              title={`Xodimlar (${staff?.length ?? 0})`}
              actions={
                <Modal trigger="+ Yangi xodim" title="Yangi xodim qo'shish" variant="link">
                  <ActionForm action={createStaff} resetOnSuccess className="space-y-4">
                    <Field label="Ism-familiya">
                      <Input name="full_name" required autoFocus />
                    </Field>
                    <Field label="Telefon">
                      <Input name="phone" type="tel" placeholder="+998 90 123 45 67" />
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Login" hint="Lotin harflari, raqamlar">
                        <Input name="username" required pattern="[a-zA-Z0-9._\-]{3,32}" autoCapitalize="none" autoComplete="off" />
                      </Field>
                      <Field label="Parol" hint="Kamida 6 ta belgi">
                        <Input name="password" type="text" required minLength={6} autoComplete="off" />
                      </Field>
                    </div>
                    <Field label="Rol">
                      <Select name="role" defaultValue="teacher">
                        <option value="teacher">O&apos;qituvchi</option>
                        <option value="admin">Administrator</option>
                      </Select>
                    </Field>
                    <SubmitButton className="w-full">Xodimni qo&apos;shish</SubmitButton>
                  </ActionForm>
                </Modal>
              }
            />
            <ul>
              {(staff ?? []).map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 border-b border-zinc-100 px-4 py-3 last:border-b-0">
                  <div className={`min-w-0 ${s.is_active ? "" : "opacity-50"}`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium">{s.full_name}</span>
                      {s.id === profile.id && <span className="text-xs text-zinc-400">(siz)</span>}
                      {!s.is_active && <Badge className="bg-zinc-100 text-zinc-600 ring-zinc-200">Bloklangan</Badge>}
                    </div>
                    <div className="mt-0.5 text-xs text-zinc-500">
                      {s.role === "admin" ? "Administrator" : "O'qituvchi"} · <span className="font-mono">{s.username}</span>
                      {s.phone ? ` · ${s.phone}` : ""}
                    </div>
                  </div>
                  {s.id !== profile.id && (
                    <Modal
                      variant="plain"
                      triggerClassName="shrink-0 rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-50"
                      trigger="Amallar"
                      title={s.full_name}
                      description={`Login: ${s.username}`}
                    >
                      <div className="space-y-6">
                        <ActionForm action={updateStaff.bind(null, s.id)} className="space-y-3">
                          <p className="text-sm font-semibold">Ma&apos;lumotlar</p>
                          <Field label="Ism-familiya">
                            <Input name="full_name" defaultValue={s.full_name} required />
                          </Field>
                          <Field label="Telefon">
                            <Input name="phone" type="tel" defaultValue={s.phone ?? ""} />
                          </Field>
                          <SubmitButton variant="secondary" className="w-full">
                            Saqlash
                          </SubmitButton>
                        </ActionForm>
                        <ActionForm action={resetPassword.bind(null, s.id)} resetOnSuccess className="space-y-3 border-t border-zinc-100 pt-5">
                          <p className="text-sm font-semibold">Yangi parol o&apos;rnatish</p>
                          <Input name="password" type="text" minLength={6} required placeholder="Kamida 6 ta belgi" autoComplete="off" aria-label="Yangi parol" />
                          <SubmitButton variant="secondary" className="w-full">
                            Parolni o&apos;rnatish
                          </SubmitButton>
                        </ActionForm>
                        <form action={setStaffActive.bind(null, s.id, !s.is_active)} className="space-y-3 border-t border-zinc-100 pt-5">
                          <p className="text-sm text-zinc-600">
                            {s.is_active ? "Bloklangan xodim tizimga kira olmaydi. Uning ma'lumotlari saqlanadi." : "Xodim yana tizimga kira oladi."}
                          </p>
                          <ConfirmButton
                            variant={s.is_active ? "danger" : "secondary"}
                            className="w-full"
                            message={s.is_active ? `${s.full_name} bloklansinmi?` : `${s.full_name} blokdan chiqarilsinmi?`}
                          >
                            {s.is_active ? "Bloklash" : "Blokdan chiqarish"}
                          </ConfirmButton>
                        </form>
                      </div>
                    </Modal>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          {isAdmin && settings && (
            <Card>
              <CardHeader title="Markaz" />
              <div className="border-b border-zinc-100 p-4">
                <LogoUpload logoUrl={settings.logo_url ?? null} />
              </div>
              <ActionForm action={updateSettings} className="space-y-4 p-4">
                <Field label="Markaz nomi">
                  <Input name="center_name" defaultValue={settings.center_name} required />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Qoldirilgan darslar" hint="Ketma-ket shuncha dars qoldirsa, ogohlantirish">
                    <Input name="absence_threshold" type="number" min={1} max={20} defaultValue={settings.absence_threshold} />
                  </Field>
                  <Field label="Qarz oylari" hint="Shuncha oy to'lanmasa, bosh sahifada ko'rinadi">
                    <Input name="debt_months_threshold" type="number" min={1} max={12} defaultValue={settings.debt_months_threshold} />
                  </Field>
                </div>
                <SubmitButton className="w-full sm:w-auto">Saqlash</SubmitButton>
              </ActionForm>
            </Card>
          )}

          {isAdmin && (
            <Card className="lg:order-last lg:col-span-2">
              <CardHeader
                title="Bayram va dam olish kunlari"
                actions={
                  <Modal trigger="+ Qo'shish" title="Bayram kunini qo'shish" variant="link">
                    <ActionForm action={addHoliday} resetOnSuccess closeOnSuccess={false} className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <Field label="Sana">
                          <Input type="date" name="date" required defaultValue={today} />
                        </Field>
                        <Field label="Nomi">
                          <Input name="name" required placeholder="Ramazon hayiti" />
                        </Field>
                      </div>
                      <SubmitButton className="w-full">Qo&apos;shish</SubmitButton>
                    </ActionForm>
                  </Modal>
                }
              />
              <p className="px-4 pt-3 text-sm text-zinc-500">
                Bu kunlarda dars bo&apos;lmaydi: davomat «qilinmagan» deb ko&apos;rsatilmaydi va oy o&apos;rtasida qo&apos;shilganlarning summasi hisoblanganda e&apos;tiborga olinadi.
              </p>
              <div className="flex flex-wrap gap-2 px-4 pt-3">
                {[year, year + 1].map((y) => (
                  <form key={y} action={addStandardHolidays.bind(null, y)}>
                    <SubmitButton variant="secondary" pendingText="Qo'shilmoqda…" className="text-xs">
                      + {y} yil rasmiy bayramlari
                    </SubmitButton>
                  </form>
                ))}
              </div>
              <p className="px-4 pt-2 text-xs text-zinc-500">Sanasi o&apos;zgaruvchan bayramlarni (hayitlar) «+ Qo&apos;shish» orqali kiriting.</p>
              {upcoming.length > 0 || past.length > 0 ? (
                <ul className="mt-2">
                  {[...upcoming, ...past].map((h) => (
                    <li key={h.date} className={`flex items-center justify-between gap-3 border-t border-zinc-100 px-4 py-2.5 text-sm ${h.date < today ? "text-zinc-400" : ""}`}>
                      <span>
                        <span className="font-medium">{formatDate(h.date)}</span> · {h.name}
                      </span>
                      <form action={deleteHoliday.bind(null, h.date)}>
                        <ConfirmButton variant="ghost" className="px-2 py-1 text-xs" message={`«${h.name}» o'chirilsinmi?`}>
                          O&apos;chirish
                        </ConfirmButton>
                      </form>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="h-4" />
              )}
            </Card>
          )}

          <Card>
            <CardHeader title="Mening parolim" />
            <ActionForm action={changeOwnPassword} resetOnSuccess className="space-y-4 p-4">
              <p className="text-sm text-zinc-500">
                Login: <span className="font-mono text-zinc-800">{profile.username}</span>
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Yangi parol">
                  <Input name="password" type="password" minLength={6} required autoComplete="new-password" />
                </Field>
                <Field label="Parolni takrorlang">
                  <Input name="confirm" type="password" minLength={6} required autoComplete="new-password" />
                </Field>
              </div>
              <SubmitButton variant="secondary" className="w-full sm:w-auto">
                Parolni o&apos;zgartirish
              </SubmitButton>
            </ActionForm>
          </Card>
        </div>
      </div>
    </>
  );
}
