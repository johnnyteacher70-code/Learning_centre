import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export function PageHeader({
  title,
  subtitle,
  back,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 sm:mb-6">
      {back && (
        <Link href={back.href} className="mb-2 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
          ← {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">{title}</h1>
          {subtitle && <div className="mt-1 text-sm text-zinc-500">{subtitle}</div>}
        </div>
        {actions && <div className="flex w-full flex-wrap gap-2 sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none [&>*:first-child:not(:only-child)]:basis-full sm:[&>*:first-child:not(:only-child)]:basis-auto [&>form>button]:w-full">{actions}</div>}
      </div>
    </div>
  );
}

export function Card({ className, children, ...rest }: ComponentProps<"div">) {
  return (
    <div className={cn("rounded-xl border border-zinc-200 bg-white shadow-sm", className)} {...rest}>
      {children}
    </div>
  );
}

export function CardHeader({ title, actions }: { title: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-zinc-100 px-4 py-3">
      <h2 className="text-sm font-semibold text-zinc-900">{title}</h2>
      {actions}
    </div>
  );
}

const buttonBase =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60";
const buttonVariants = {
  primary: "bg-indigo-600 text-white hover:bg-indigo-700",
  secondary: "border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50",
  danger: "bg-red-600 text-white hover:bg-red-700",
  ghost: "text-zinc-600 hover:bg-zinc-100",
};
export type ButtonVariant = keyof typeof buttonVariants;

export function buttonClass(variant: ButtonVariant = "primary", className?: string) {
  return cn(buttonBase, buttonVariants[variant], className);
}

export function Button({
  variant = "primary",
  className,
  ...rest
}: ComponentProps<"button"> & { variant?: ButtonVariant }) {
  return <button className={buttonClass(variant, className)} {...rest} />;
}

export function LinkButton({
  variant = "primary",
  className,
  ...rest
}: ComponentProps<typeof Link> & { variant?: ButtonVariant }) {
  return <Link className={buttonClass(variant, className)} {...rest} />;
}

export function Badge({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", className)}>
      {children}
    </span>
  );
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1 block text-sm font-medium text-zinc-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-zinc-500">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "block w-full min-w-0 truncate rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20";

export function Input(props: ComponentProps<"input">) {
  return <input {...props} className={cn(inputClass, props.className)} />;
}

export function Select(props: ComponentProps<"select">) {
  return <select {...props} className={cn(inputClass, props.className)} />;
}

export function Textarea(props: ComponentProps<"textarea">) {
  return <textarea rows={3} {...props} className={cn(inputClass, props.className)} />;
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="font-medium text-zinc-900">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-sm text-sm text-zinc-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = "default",
  href,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "default" | "danger" | "warning" | "good";
  href?: string;
}) {
  const toneCls = {
    default: "text-zinc-900",
    danger: "text-red-600",
    warning: "text-amber-600",
    good: "text-emerald-600",
  }[tone];
  const body = (
    <Card className={cn("h-full p-3.5 sm:p-4", href && "transition-colors hover:border-indigo-300")}>
      <p className="text-xs text-zinc-500 sm:text-sm">{label}</p>
      <p className={cn("mt-1 whitespace-nowrap text-lg font-semibold tabular-nums sm:text-2xl", toneCls)}>
        {typeof value === "string" && value.endsWith(" so'm") ? (
          <>
            {value.slice(0, -5)}
            <span className="ml-1 text-xs font-medium opacity-70 sm:text-sm">so&apos;m</span>
          </>
        ) : (
          value
        )}
      </p>
      {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function Tabs({ tabs, active }: { tabs: { key: string; label: string; href: string }[]; active: string }) {
  return (
    <div className="mb-4 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-zinc-200 [scrollbar-width:none]">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          className={cn(
            "-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium",
            t.key === active ? "border-indigo-600 text-indigo-700" : "border-transparent text-zinc-500 hover:text-zinc-800",
          )}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  );
}
export const th = "whitespace-nowrap border-b border-zinc-200 bg-zinc-50 px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-zinc-500";
export const td = "border-b border-zinc-100 px-4 py-3 align-middle";

/** Telefonda jadval o'rniga ishlatiladigan ro'yxat qatori */
export function ListRow({
  href,
  title,
  subtitle,
  right,
  children,
}: {
  href?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  right?: ReactNode;
  children?: ReactNode;
}) {
  const body = (
    <div className="flex items-start justify-between gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium text-zinc-900">{title}</div>
        {subtitle && <div className="mt-0.5 text-xs text-zinc-500">{subtitle}</div>}
        {children}
      </div>
      {right && <div className="shrink-0 text-right">{right}</div>}
    </div>
  );
  return (
    <li className="border-b border-zinc-100 last:border-b-0">
      {href ? (
        <Link href={href} className="block active:bg-zinc-50 hover:bg-zinc-50">
          {body}
        </Link>
      ) : (
        body
      )}
    </li>
  );
}

/** Oy/kun bo'yicha oldinga-orqaga o'tish paneli */
export function PeriodNav({ prev, next, label }: { prev: string; next?: string | null; label: ReactNode }) {
  const arrow = "flex h-9 w-9 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100";
  return (
    <div className="flex items-center justify-between gap-2 px-2 py-2">
      <Link href={prev} className={arrow} aria-label="Oldingi">
        ←
      </Link>
      <span className="text-sm font-semibold">{label}</span>
      {next ? (
        <Link href={next} className={arrow} aria-label="Keyingi">
          →
        </Link>
      ) : (
        <span className="h-9 w-9" />
      )}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-zinc-200/70", className)} />;
}
