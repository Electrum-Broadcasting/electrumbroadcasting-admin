import { redirect } from "next/navigation";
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
        redirect("/login?error=No city assigned");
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
      redirect("/login?error=No city assigned");
    }

    case "EDITOR":
      redirect("/editor");

    default:
      redirect("/login?error=Unauthorized");
  }
}
