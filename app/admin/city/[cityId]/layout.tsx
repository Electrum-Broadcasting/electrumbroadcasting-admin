import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { getAdminContext } from "@/lib/admin/context";
import { resolveAdministrativeCityContext } from "@/lib/admin/cityCookie";

export default async function CityAdminLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: { cityId: string };
}) {
  const admin = await getAdminContext();

  const allowed =
    admin.role === "CEO" ||
    admin.role === "PLATFORM_ADMIN" ||
    (admin.role === "CITY_ADMIN" && admin.city_ids.includes(params.cityId));

  if (!allowed) {
    redirect("/login?error=Unauthorized");
  }

  const cityContext = await resolveAdministrativeCityContext(
    admin.auth_uid,
    {
      role: admin.role,
      city_ids: admin.city_ids,
      primary_city_slug: admin.primary_city_slug,
    },
    { id: params.cityId },
  );
  if (cityContext.outcome === "NOT_FOUND") notFound();
  if (cityContext.outcome === "FORBIDDEN") redirect("/login?error=Unauthorized");
  if (cityContext.outcome !== "RESOLVED") {
    throw new Error("Unable to resolve city context");
  }

  return (
    <AdminShell
      email={admin.email}
      role={admin.role}
      title="City Administration"
      cityId={params.cityId}
      cityName={cityContext.city.name ?? cityContext.city.slug ?? undefined}
    >
      {children}
    </AdminShell>
  );
}
