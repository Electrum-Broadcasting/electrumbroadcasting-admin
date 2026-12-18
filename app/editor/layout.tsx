import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/admin/(auth)/actions";
import { getAdminContext } from "@/lib/admin/context";
import { CityContextSelector } from "@/components/admin/CityContextSelector";

export const dynamic = "force-dynamic";

export default async function EditorLayout({ children }: { children: ReactNode }) {
  const admin = await getAdminContext();
  if (admin.role !== "EDITOR") redirect("/login?error=Access denied");

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link href="/editor" className="text-lg font-semibold">Electrum Editor</Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/editor" className="font-medium hover:underline">Review Queue</Link>
            <CityContextSelector role="EDITOR" />
            <form action={logoutAction}><button type="submit">Sign out</button></form>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
