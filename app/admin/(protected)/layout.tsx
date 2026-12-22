import { AdminShell } from "@/components/admin/AdminShell";
import { getAdminContext } from "@/lib/admin/context";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { ThemeProtectionBoundary } from "@/components/admin/protection/ThemeProtection";
import { resolveAdministrativeCityContext } from "@/lib/admin/cityCookie";

export default async function AdminProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getAdminContext();
  const { email, role } = admin;
  const cityContext = await resolveAdministrativeCityContext(admin.auth_uid, {
    role,
    city_ids: admin.city_ids,
    primary_city_slug: admin.primary_city_slug,
  });
  const activeCity = cityContext.outcome === "RESOLVED" ? cityContext.city : null;

  return (
    <ToastProvider>
      <ThemeProtectionBoundary>
        <AdminShell
          email={email ?? "Unknown user"}
          role={role}
          title="Admin"
          activeCityId={activeCity?.id}
          cityName={activeCity?.name ?? activeCity?.slug ?? undefined}
          cityContextError={cityContext.outcome === "LOOKUP_FAILED"}
        >
          {children}
        </AdminShell>
      </ThemeProtectionBoundary>
    </ToastProvider>
  );
}
