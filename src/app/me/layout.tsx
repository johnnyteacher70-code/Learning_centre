import Link from "next/link";
import type { Metadata } from "next";
import { requireStudent } from "@/lib/auth";
import { getBranding } from "@/lib/branding";
import { Logo } from "@/components/logo";
import { UserMenu } from "@/components/user-menu";
import { logout } from "../login/actions";
import { CabinetBottomNav, CabinetTopNav } from "./cabinet-nav";

export async function generateMetadata(): Promise<Metadata> {
  const { centerName } = await getBranding();
  return { title: { default: `Kabinet · ${centerName}`, template: `%s · ${centerName}` } };
}

export default async function CabinetLayout({ children }: LayoutProps<"/me">) {
  const [profile, { centerName, logoUrl }] = await Promise.all([requireStudent(), getBranding()]);
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-3 px-4">
          <Link href="/me" className="flex min-w-0 items-center gap-2">
            <Logo url={logoUrl} className="h-7 w-7" />
            <span className="truncate text-[15px] font-semibold">{centerName}</span>
          </Link>
          <CabinetTopNav />
          <UserMenu name={profile.full_name} role="O'quvchi kabineti" logout={logout} settingsHref="/me/password" settingsLabel="Parolni o'zgartirish" />
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-5 sm:pb-10 sm:pt-8">{children}</main>
      <CabinetBottomNav />
    </div>
  );
}
