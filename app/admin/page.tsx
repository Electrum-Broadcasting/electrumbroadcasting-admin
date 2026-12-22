import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { getAdminContext } from "@/lib/admin/context";
import { resolveAdministrativeCityContext } from "@/lib/admin/cityCookie";

export default async function AdminLandingPage() {
  const admin = await getAdminContext();
  const { role, city_ids, primary_city_slug, auth_uid } = admin;

  switch (role) {
    case "CEO":
      redirect("/admin/CEO");

    case "PLATFORM_ADMIN":
      redirect("/admin/dashboard");

    case "CITY_ADMIN": {
      if (city_ids.length === 0) {
        return (
          <AdminShell email={admin.email} role={role} title="City Administration">
            <p role="status">
              Your account is active, but no cities are currently assigned.
              Please contact a Platform Administrator.
            </p>
          </AdminShell>
        );
      }
      const resolved = await resolveAdministrativeCityContext(
        auth_uid,
        {
          role,
          city_ids,
          primary_city_slug,
        },
      );
      if (resolved.outcome === "RESOLVED") {
        redirect(`/admin/city/${resolved.city.id}/pages`);
      }
      return (
        <AdminShell email={admin.email} role={role} title="City Administration">
          <p role="alert">
            {resolved.outcome === "LOOKUP_FAILED"
              ? "Unable to load your assigned cities. Please try again later."
              : "Your assigned cities could not be resolved. Please contact a Platform Administrator."}
          </p>
        </AdminShell>
      );
    }

    case "EDITOR":
      redirect("/editor");

    default:
      redirect("/login?error=Unauthorized");
  }
}
