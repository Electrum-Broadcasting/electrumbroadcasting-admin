"use server";

import { createClient } from "@supabase/supabase-js";
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import { getAdminContextOrNull } from "@/lib/admin/context";
import {
  createCityLookup,
  resolveCityContext,
  type CityContextResolution,
  type CityLookupClient,
} from "@/lib/admin/cityContext";
import { persistActiveCityPreference } from "@/lib/admin/cityCookie";

export type SetActiveCityResult =
  | { ok: true; result: CityContextResolution }
  | { ok: false; result: CityContextResolution };

export async function setActiveCityPreference(
  target: "GLOBAL" | { slug?: string; id?: string },
): Promise<SetActiveCityResult> {
  const context = await getAdminContextOrNull();
  if (!context) {
    return {
      ok: false,
      result: { outcome: "UNAUTHENTICATED", city: null, source: "URL" },
    };
  }

  const client = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const actor = {
    role: context.role,
    city_ids: context.city_ids,
    primary_city_slug: context.primary_city_slug,
  };

  if (target === "GLOBAL") {
    if (context.role !== "CEO" && context.role !== "PLATFORM_ADMIN") {
      return {
        ok: false,
        result: { outcome: "FORBIDDEN", city: null, source: "GLOBAL" },
      };
    }

    await persistActiveCityPreference(context.auth_uid, { kind: "global" });
    return {
      ok: true,
      result: { outcome: "GLOBAL", city: null, source: "GLOBAL" },
    };
  }

  const explicitCity = typeof target === "object"
    ? {
        slug: typeof target.slug === "string" ? target.slug : undefined,
        id: typeof target.id === "string" ? target.id : undefined,
      }
    : null;

  if (!explicitCity?.slug && !explicitCity?.id) {
    return {
      ok: false,
      result: { outcome: "NOT_FOUND", city: null, source: "URL" },
    };
  }

  const result = await resolveCityContext({
    actor,
    explicitCity,
    lookupCity: createCityLookup(client as unknown as CityLookupClient),
  });

  if (result.outcome !== "RESOLVED") {
    return { ok: false, result };
  }

  await persistActiveCityPreference(context.auth_uid, {
    kind: "city",
    cityId: result.city.id,
  });
  return { ok: true, result };
}
