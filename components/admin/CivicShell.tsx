"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { logoutAction } from "@/app/admin/(auth)/actions";
import { AdminNav } from "@/components/admin/AdminNav";
import { ROLE_DISPLAY } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/button";
import { loadShellIdentity, type ShellIdentity } from "@/lib/admin/shellIdentity";

const IDENTITY_TIMEOUT_MS = 10000;

// Presentation only. Identity loads in the browser after hydration and the
// shell fails open: until (or unless) identity arrives the page renders alone.
// Children keep one stable position in the tree so they never remount when the
// chrome appears. Nothing here influences authorization or page content.
export function CivicShell({ title, children }: { title: string; children: React.ReactNode }) {
  const [identity, setIdentity] = useState<ShellIdentity | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), IDENTITY_TIMEOUT_MS);

    loadShellIdentity({ signal: controller.signal }).then((loaded) => {
      clearTimeout(timer);
      if (!controller.signal.aborted) setIdentity(loaded);
    });

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const shelled = identity !== null;

  return (
    <div className={shelled ? "min-h-screen bg-background text-foreground" : undefined}>
      {identity ? (
        <header className="border-b border-border bg-card">
          <div className="mx-auto flex max-w-screen-2xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Electrum Broadcasting
              </p>
              <p className="mt-1 text-xl font-semibold tracking-tight">{title}</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              <div>
                <p className="font-medium">{identity.email}</p>
                <p className="text-muted-foreground">
                  {ROLE_DISPLAY[identity.role] ?? identity.role}
                </p>
              </div>
              <Link
                href="/admin/update-password"
                className="text-sm text-primary underline-offset-4 transition-colors hover:underline"
              >
                Change password
              </Link>
              <form action={logoutAction}>
                <Button type="submit" variant="outline" size="sm">
                  Log out
                </Button>
              </form>
            </div>
          </div>
        </header>
      ) : null}
      <div
        className={
          shelled
            ? "mx-auto flex max-w-screen-2xl flex-col gap-5 px-4 py-5 sm:px-6 lg:flex-row lg:gap-6 lg:py-6"
            : undefined
        }
      >
        {identity ? (
          <aside className="shrink-0 rounded-lg border border-border bg-card p-2 shadow-sm lg:sticky lg:top-6 lg:h-fit lg:w-56">
            <AdminNav role={identity.role} />
          </aside>
        ) : null}
        <div className={shelled ? "min-w-0 flex-1" : undefined}>{children}</div>
      </div>
    </div>
  );
}
