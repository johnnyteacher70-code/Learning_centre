import { ActionForm, SubmitButton, type FormState } from "@/components/form";
import { Field, Input, Select, Textarea } from "@/components/ui";

export type StudentValues = {
  full_name?: string;
  phone?: string | null;
  parent_name?: string | null;
  parent_phone?: string;
  birth_date?: string | null;
  note?: string | null;
};

export function StudentForm({
  action,
  values = {},
  groups,
  submitLabel,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  values?: StudentValues;
  groups?: { id: string; name: string }[];
  submitLabel: string;
}) {
  return (
    <ActionForm action={action} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Ism-familiya *">
          <Input name="full_name" required defaultValue={values.full_name} autoFocus />
        </Field>
        <Field label="Telefon">
          <Input name="phone" type="tel" defaultValue={values.phone ?? ""} placeholder="+998 90 123 45 67" />
        </Field>
        <Field label="Ota-ona ismi">
          <Input name="parent_name" defaultValue={values.parent_name ?? ""} />
        </Field>
        <Field label="Ota-ona telefoni *">
          <Input name="parent_phone" type="tel" required defaultValue={values.parent_phone ?? ""} placeholder="+998 90 123 45 67" />
        </Field>
        <Field label="Tug'ilgan sana">
          <Input name="birth_date" type="date" defaultValue={values.birth_date ?? ""} />
        </Field>
        {groups && (
          <Field label="Guruhga qo'shish" hint="Ixtiyoriy. Keyin ham qo'shish mumkin.">
            <Select name="group_id" defaultValue="">
              <option value="">— Hozircha yo&apos;q —</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </div>
      <Field label="Izoh">
        <Textarea name="note" defaultValue={values.note ?? ""} />
      </Field>
      <div className="flex justify-end">
        <SubmitButton className="w-full sm:w-auto">{submitLabel}</SubmitButton>
      </div>
    </ActionForm>
  );
}
