"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/app/admin/(auth)/actions";
import { AdminNav } from "@/components/admin/AdminNav";
import { ROLE_DISPLAY } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/button";
import { loadShellIdentity, type ShellIdentity } from "@/lib/admin/shellIdentity";
import type { NavigationSource } from "@/lib/protection/types";
import { CityContextSelector, type CityChoice } from "@/components/admin/CityContextSelector";

const IDENTITY_TIMEOUT_MS = 10000;

// Presentation only. Identity loads in the browser after hydration and the
// shell fails open: until (or unless) identity arrives the page renders alone.
// Children keep one stable position in the tree so they never remount when the
// chrome appears. Nothing here influences authorization or page content.
export function CivicShell({
  title,
  children,
  onBeforeNavigate,
}: {
  title: string;
  children: React.ReactNode;
  onBeforeNavigate?: (href: string, source: NavigationSource) => boolean;
}) {
  const [identity, setIdentity] = useState<ShellIdentity | null>(null);
  const [activeCity, setActiveCity] = useState<{ slug: string | null; id: string } | null>(null);
  const pathname = usePathname();
  const citySlug = pathname.match(/^\/([^/]+)\//)?.[1];
  const explicitCity =
    citySlug && !["admin", "editor", "contributor", "api"].includes(citySlug)
      ? { slug: citySlug }
      : null;
  const resolvedSlug = explicitCity?.slug ?? null;
  const handleResolvedCity = useCallback((city: CityChoice | null) => {
    setActiveCity(city ? { slug: resolvedSlug, id: city.id } : null);
  }, [resolvedSlug]);

  function handleNavigationCapture(event: React.MouseEvent<HTMLDivElement>) {
    if (
      !onBeforeNavigate ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const target = event.target;
    if (!(target instanceof Element)) return;
    const anchor = target.closest<HTMLAnchorElement>("a[href]");
    if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;

    const destination = new URL(anchor.href, window.location.href);
    if (destination.origin !== window.location.origin) return;
    if (
      destination.pathname === window.location.pathname &&
      destination.search === window.location.search
    ) {
      return;
    }

    const source: NavigationSource = anchor.closest("header, [aria-label='Admin navigation']")
      ? "shell-link"
      : "page-link";
    if (!onBeforeNavigate(destination.href, source)) event.preventDefault();
  }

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
    <div
      className={shelled ? "min-h-screen bg-background text-foreground" : undefined}
      onClickCapture={handleNavigationCapture}
    >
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
              <CityContextSelector
                role={identity.role}
                explicitCity={explicitCity}
                onBeforeNavigate={onBeforeNavigate}
                onResolvedCityChange={handleResolvedCity}
              />
              <form
                action={logoutAction}
                onSubmit={(event) => {
                  if (
                    onBeforeNavigate &&
                    !onBeforeNavigate(window.location.href, "shell-link")
                  ) {
                    event.preventDefault();
                  }
                }}
              >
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
            <AdminNav
              role={identity.role}
              cityId={activeCity?.slug === resolvedSlug ? activeCity.id : undefined}
            />
          </aside>
        ) : null}
        <div className={shelled ? "min-w-0 flex-1" : undefined}>{children}</div>
      </div>
    </div>
  );
}
