import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getProfile } from "@/lib/auth";
import { getBranding } from "@/lib/branding";
import { BottomNav, SideNav } from "@/components/nav";
import { UserMenu } from "@/components/user-menu";
import { Logo } from "@/components/logo";
import { logout } from "../login/actions";

export async function generateMetadata(): Promise<Metadata> {
  const { centerName } = await getBranding();
  return { title: { default: centerName, template: `%s · ${centerName}` } };
}

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const [profile, { centerName, logoUrl }] = await Promise.all([getProfile(), getBranding()]);
  if (profile.role === "student") redirect("/me");
  const isAdmin = profile.role === "admin";
  const roleLabel = isAdmin ? "Administrator" : "O'qituvchi";

  return (
    <div className="min-h-dvh lg:flex">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-zinc-200 bg-white px-3 py-5 lg:sticky lg:top-0 lg:flex lg:h-dvh">
        <Link href="/" className="mb-6 flex items-center gap-2.5 px-2">
          <Logo url={logoUrl} className="h-8 w-8" />
          <span className="line-clamp-2 text-sm font-semibold leading-tight">{centerName}</span>
        </Link>
        <SideNav isAdmin={isAdmin} />
        <div className="mt-auto flex items-center gap-3 border-t border-zinc-100 px-2 pt-4">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{profile.full_name}</p>
            <p className="text-xs text-zinc-500">{roleLabel}</p>
          </div>
          <form action={logout}>
            <button className="rounded-lg px-2 py-1.5 text-sm text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900" title="Chiqish">
              Chiqish
            </button>
          </form>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-zinc-200 bg-white/95 px-4 backdrop-blur lg:hidden">
        <Link href="/" className="flex min-w-0 items-center gap-2">
          <Logo url={logoUrl} className="h-7 w-7" />
          <span className="truncate text-[15px] font-semibold">{centerName}</span>
        </Link>
        <UserMenu name={profile.full_name} role={roleLabel} logout={logout} />
      </header>

      <main className="min-w-0 flex-1 px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>

      <BottomNav isAdmin={isAdmin} />
    </div>
  );
}
