import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getAdminContextOrNull } from "@/lib/admin/context";
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import { resolveAdministrativeCityContext } from "@/lib/admin/cityCookie";
import type { CityContextActor } from "@/lib/admin/cityContext";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const admin = await getAdminContextOrNull();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const query = new URL(request.url).searchParams;
  const cityId = query.get("cityId");
  const citySlug = query.get("citySlug");
  const explicitCity = cityId
    ? { id: cityId }
    : citySlug
      ? { slug: citySlug }
      : null;

  const actor: CityContextActor = {
    role: admin.role,
    city_ids: admin.city_ids,
    primary_city_slug: admin.primary_city_slug,
  };

  const [resolution, citiesResult] = await Promise.all([
    resolveAdministrativeCityContext(admin.auth_uid, actor, explicitCity),
    admin.role === "CEO" || admin.role === "PLATFORM_ADMIN"
      ? service
          .from("cities")
          .select("id,name,slug,status")
          .order("name")
      : service
          .from("cities")
          .select("id,name,slug,status")
          .in("id", admin.city_ids)
          .order("name"),
  ]);

  if (citiesResult.error) {
    console.error("Failed to load City Context choices:", citiesResult.error);
    return NextResponse.json(
      { error: "Unable to load cities" },
      { status: 500 },
    );
  }

  if (resolution.outcome === "LOOKUP_FAILED") {
    return NextResponse.json({ error: "Unable to resolve City Context" }, { status: 500 });
  }
  if (resolution.outcome === "NOT_FOUND") {
    return NextResponse.json({ error: "City not found" }, { status: 404 });
  }
  if (resolution.outcome === "FORBIDDEN") {
    return NextResponse.json({ error: "City access denied" }, { status: 403 });
  }
  if (resolution.outcome === "UNAUTHENTICATED") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const eligibleCities = (citiesResult.data ?? [])
    .filter((city) => typeof city.id === "string")
    .map((city) => ({
      id: city.id,
      name: city.name ?? city.slug ?? "Unnamed city",
      slug: city.slug,
    }));

  return NextResponse.json(
    {
      role: admin.role,
      current:
        resolution.outcome === "RESOLVED"
          ? {
              kind: "city",
              city: {
                id: resolution.city.id,
                name: resolution.city.name ?? resolution.city.slug ?? "Unnamed city",
                slug: resolution.city.slug,
              },
            }
          : resolution.outcome === "GLOBAL"
            ? { kind: "global" }
            : { kind: "unassigned" },
      outcome: resolution.outcome,
      globalAllowed:
        admin.role === "CEO" || admin.role === "PLATFORM_ADMIN",
      cities: eligibleCities,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
