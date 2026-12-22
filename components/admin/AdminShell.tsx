import type { AdminRole } from "@/lib/admin/types";
import { AdminNav } from "@/components/admin/AdminNav";
import { logoutAction } from "@/app/admin/(auth)/actions";
import { Button } from "@/components/ui/button";
import {
  AdminShellTitleDisplay,
  AdminShellTitleProvider,
} from "@/components/admin/AdminShellTitle";
import { CityContextSelector } from "@/components/admin/CityContextSelector";

interface AdminShellProps {
  email: string | null;
  role: AdminRole;
  title: string;
  cityName?: string;
  cityId?: string;
  citySlug?: string;
  activeCityId?: string;
  cityContextError?: boolean;
  children: React.ReactNode;
}

export const ROLE_DISPLAY: Record<AdminRole, string> = {
  CEO: "Chief Executive Officer",
  PLATFORM_ADMIN: "Platform Administrator",
  CITY_ADMIN: "City Administrator",
  EDITOR: "Editor",
};

export function AdminShell({
  email,
  role,
  title,
  cityName,
  cityId,
  citySlug,
  activeCityId,
  cityContextError,
  children,
}: AdminShellProps) {
  const displayRole = ROLE_DISPLAY[role] ?? role;

  return (
    <AdminShellTitleProvider initialTitle={title}>
      <div className="min-h-screen bg-background text-foreground">
        <header className="border-b border-border bg-card">
          <div className="mx-auto flex max-w-screen-2xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Electrum Broadcasting
              </p>
              <AdminShellTitleDisplay />
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              <div>
                <p className="font-medium">{email ?? "Unknown"}</p>
                <p className="text-muted-foreground">
                  {displayRole}
                  {cityName ? <> <span aria-hidden="true">·</span> Active city: {cityName}</> : null}
                </p>
              </div>
              {cityContextError ? (
                <span role="alert" className="text-xs text-destructive">
                  Unable to resolve City Context.
                </span>
              ) : null}
              <CityContextSelector
                role={role}
                explicitCity={
                  cityId
                    ? { id: cityId }
                    : citySlug
                      ? { slug: citySlug }
                      : null
                }
              />
              <form action={logoutAction} data-protection-navigation="logout">
                <Button type="submit" variant="outline" size="sm">
                  Log out
                </Button>
              </form>
            </div>
          </div>
        </header>

        <div className="mx-auto flex max-w-screen-2xl flex-col gap-5 px-4 py-5 sm:px-6 lg:flex-row lg:gap-6 lg:py-6">
          <aside className="shrink-0 rounded-lg border border-border bg-card p-2 shadow-sm lg:sticky lg:top-6 lg:h-fit lg:w-56">
            <AdminNav role={role} cityId={cityId ?? activeCityId} />
          </aside>
          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>
    </AdminShellTitleProvider>
  );
}
