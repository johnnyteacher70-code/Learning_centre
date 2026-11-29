"use client";

import { useActionState, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { buttonClass, cn, inputClass, type ButtonVariant } from "./ui";
import { useModal } from "./modal";
import { useConfirm } from "./confirm";

export type FormState = { error?: string; ok?: string; values?: Record<string, string> } | undefined;

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
  className,
  pendingText = "Saqlanmoqda…",
  name,
  value,
}: {
  children: ReactNode;
  variant?: ButtonVariant;
  className?: string;
  pendingText?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name={name} value={value} disabled={pending} aria-busy={pending} className={buttonClass(variant, className)}>
      {pending && <Spinner />}
      {pending ? pendingText : children}
    </button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state?.error && !state?.ok) return null;
  return (
    <div
      role={state.error ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-2 text-sm",
        state.error ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700",
      )}
    >
      <span aria-hidden>{state.error ? "!" : "✓"}</span>
      <span>{state.error ?? state.ok}</span>
    </div>
  );
}

/**
 * Server action bilan ishlaydigan forma.
 * - Xatoni ko'rsatadi, kiritilgan qiymatlar saqlanib qoladi.
 * - Muvaffaqiyatda: resetOnSuccess bo'lsa tozalaydi, Modal ichida bo'lsa oynani yopadi.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
  closeOnSuccess = true,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  closeOnSuccess?: boolean;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  const modal = useModal();
  const snapshot = useRef<[string, FormDataEntryValue][]>([]);

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      if (resetOnSuccess) ref.current?.reset();
      if (modal && closeOnSuccess) {
        const t = setTimeout(() => modal.close(), 700);
        return () => clearTimeout(t);
      }
    } else if (state.error && ref.current) {
      // React forma yuborilgandan keyin maydonlarni tozalaydi — xatoda qiymatlarni qaytaramiz
      const form = ref.current;
      for (const [name, value] of snapshot.current) {
        const el = form.elements.namedItem(name);
        if (el instanceof HTMLInputElement && el.type !== "checkbox" && el.type !== "password" && el.type !== "hidden") el.value = String(value);
        else if (el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) el.value = String(value);
        else if (el instanceof RadioNodeList) {
          el.forEach((n) => {
            if (n instanceof HTMLInputElement && n.type === "checkbox") n.checked = snapshot.current.some(([k, v]) => k === name && v === n.value);
          });
        }
      }
    }
  }, [state, resetOnSuccess, modal, closeOnSuccess]);

  return (
    <form
      ref={ref}
      action={formAction}
      className={className}
      onSubmit={(e) => {
        snapshot.current = [...new FormData(e.currentTarget).entries()];
      }}
    >
      <FormMessage state={state} />
      {children}
    </form>
  );
}

export function ConfirmButton({
  children,
  message,
  variant = "secondary",
  className,
  confirmLabel,
}: {
  children: ReactNode;
  message: string;
  variant?: ButtonVariant;
  className?: string;
  confirmLabel?: string;
}) {
  const { pending } = useFormStatus();
  const confirm = useConfirm();
  const ref = useRef<HTMLButtonElement>(null);
  const approved = useRef(false);
  return (
    <button
      ref={ref}
      type="submit"
      disabled={pending}
      className={buttonClass(variant, className)}
      onClick={async (e) => {
        if (approved.current) {
          approved.current = false;
          return;
        }
        e.preventDefault();
        const [title, ...rest] = message.split(/(?<=[?.!])\s+/);
        const ok = await confirm({ title, text: rest.join(" ") || undefined, confirmLabel, danger: variant === "danger" });
        if (ok) {
          approved.current = true;
          ref.current?.form?.requestSubmit(ref.current);
        }
      }}
    >
      {pending && <Spinner />}
      {children}
    </button>
  );
}

/** So'm kiritish: yozish paytida minglik ajratuvchi qo'yiladi, serverga raqam yuboriladi. */
export function MoneyInput({
  name,
  defaultValue,
  placeholder,
  required,
  className,
  autoFocus,
}: {
  name: string;
  defaultValue?: number | string | null;
  placeholder?: string;
  required?: boolean;
  className?: string;
  autoFocus?: boolean;
}) {
  const fmt = (v: string) => v.replace(/\D/g, "").replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const [value, setValue] = useState(defaultValue === null || defaultValue === undefined || defaultValue === "" ? "" : fmt(String(defaultValue)));
  return (
    <div className="relative">
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        name={name}
        value={value}
        required={required}
        autoFocus={autoFocus}
        placeholder={placeholder ? fmt(placeholder) || placeholder : undefined}
        onChange={(e) => setValue(fmt(e.target.value))}
        className={cn(inputClass, "pr-12 tabular-nums", className)}
      />
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-zinc-400">so&apos;m</span>
    </div>
  );
}

/** Filtr select'i: tanlanganda sahifa darhol yangilanadi. */
export function AutoSelect({ name, children, className, ...rest }: ComponentProps<"select"> & { name: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  return (
    <select
      name={name}
      {...rest}
      className={cn(inputClass, className)}
      onChange={(e) => {
        const p = new URLSearchParams(sp.toString());
        if (e.target.value) p.set(name, e.target.value);
        else p.delete(name);
        router.replace(`${pathname}${p.size ? `?${p}` : ""}`);
      }}
    >
      {children}
    </select>
  );
}
