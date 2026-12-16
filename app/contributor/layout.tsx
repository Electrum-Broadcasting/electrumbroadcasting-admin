import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { logoutContributorAction } from "@/app/contributor/actions";
import { createSupabaseServerActionClient } from "@/lib/supabase/server";

export default async function ContributorLayout({ children }: { children: ReactNode }) {
  const supabase = createSupabaseServerActionClient();
  const { data, error: authError } = await supabase.auth.getUser();

  if (!data.user && (!authError || authError.name === "AuthSessionMissingError")) {
    redirect("/contributor/login");
  }
  if (authError) throw new Error(`Could not verify sign-in: ${authError.message}`);
  if (!data.user) redirect("/contributor/login");

  const { error: contributorError } = await supabase.rpc("get_contributor_stories");
  if (contributorError) {
    if (contributorError.message.includes("active, verified Contributor")) {
      redirect("/contributor/login?error=access");
    }
    throw new Error(`Could not verify Contributor access: ${contributorError.message}`);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link href="/contributor/stories" className="text-lg font-semibold">
            Electrum Contributor
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/contributor/stories" className="font-medium hover:underline">
              My Stories
            </Link>
            <form action={logoutContributorAction}>
              <button type="submit" className="text-slate-600 hover:text-slate-900">
                Sign out
              </button>
            </form>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
