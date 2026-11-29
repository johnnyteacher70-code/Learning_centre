import { ActionForm, MoneyInput, SubmitButton, type FormState } from "@/components/form";
import { Field, Input, Select } from "@/components/ui";
import { WEEKDAYS, todayTashkent } from "@/lib/format";

export type GroupValues = {
  name?: string;
  subject?: string | null;
  teacher_id?: string | null;
  weekdays?: number[];
  start_time?: string | null;
  monthly_price?: number;
  start_date?: string;
};

export function GroupForm({
  action,
  teachers,
  values = {},
  submitLabel,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  teachers: { id: string; full_name: string }[];
  values?: GroupValues;
  submitLabel: string;
}) {
  return (
    <ActionForm action={action} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Guruh nomi *">
          <Input name="name" required defaultValue={values.name} placeholder="Masalan: Ingliz tili A1 — ertalab" />
        </Field>
        <Field label="Fan yoki kurs">
          <Input name="subject" defaultValue={values.subject ?? ""} placeholder="Ingliz tili" />
        </Field>
        <Field label="O'qituvchi">
          <Select name="teacher_id" defaultValue={values.teacher_id ?? ""}>
            <option value="">— Tanlanmagan —</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Oylik narx *">
          <MoneyInput name="monthly_price" required defaultValue={values.monthly_price} placeholder="600000" />
        </Field>
        <Field label="Dars vaqti">
          <Input name="start_time" type="time" defaultValue={values.start_time?.slice(0, 5) ?? ""} />
        </Field>
        <Field label="Boshlanish sanasi">
          <Input name="start_date" type="date" defaultValue={values.start_date ?? todayTashkent()} />
        </Field>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-zinc-700">Dars kunlari *</legend>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((w) => (
            <label key={w.value} className="cursor-pointer">
              <input
                type="checkbox"
                name="weekdays"
                value={w.value}
                defaultChecked={values.weekdays?.includes(w.value)}
                className="peer sr-only"
              />
              <span className="inline-block min-w-[3rem] rounded-lg border text-center border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-700 peer-checked:border-indigo-600 peer-checked:bg-indigo-600 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500/40">
                <span className="sm:hidden">{w.short}</span>
                <span className="hidden sm:inline">{w.long}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex justify-end">
        <SubmitButton className="w-full sm:w-auto">{submitLabel}</SubmitButton>
      </div>
    </ActionForm>
  );
}
