import { canAccessCity } from "./permissions";
import type { AdminRole } from "./types";

export type CityCandidate = {
  slug?: string;
  id?: string;
};

export type CityRecord = {
  id: string;
  name?: string | null;
  slug?: string | null;
  status?: string | null;
};

export type ContributorCityContextActor = {
  role: "CONTRIBUTOR";
  city_id: string | null;
};

export type CityContextActor = {
  role: AdminRole;
  city_ids: string[];
  primary_city_slug?: string | null;
} | ContributorCityContextActor;

export type CityLookupResult =
  | { city: CityRecord | null; error?: undefined }
  | { city: null; error: unknown };

export type CityLookup = (candidate: CityCandidate) => Promise<CityLookupResult>;

export type CityContextSource =
  | "URL"
  | "PREFERENCE"
  | "PRIMARY"
  | "ASSIGNED"
  | "GLOBAL";

export type CityContextResolution =
  | { outcome: "RESOLVED"; city: CityRecord; source: CityContextSource }
  | { outcome: "GLOBAL"; city: null; source: "GLOBAL" }
  | { outcome: "NOT_FOUND"; city: null; source: CityContextSource }
  | { outcome: "FORBIDDEN"; city: CityRecord | null; source: CityContextSource }
  | { outcome: "UNAUTHENTICATED"; city: null; source: CityContextSource }
  | { outcome: "LOOKUP_FAILED"; city: null; source: CityContextSource }
  | { outcome: "UNASSIGNED"; city: null; source: "PRIMARY" | "ASSIGNED" };

export type CityContextInput = {
  actor: CityContextActor | null;
  explicitCity?: CityCandidate | null;
  preferenceCity?: CityCandidate | null;
  lookupCity: CityLookup;
};

type LookupOutcome =
  | { ok: true; city: CityRecord }
  | { ok: false; outcome: "NOT_FOUND" | "LOOKUP_FAILED" };

function normalizeCandidate(candidate: CityCandidate | null | undefined): CityCandidate | null {
  if (!candidate) return null;
  const slug = typeof candidate.slug === "string" && candidate.slug.trim()
    ? candidate.slug.trim()
    : undefined;
  const id = typeof candidate.id === "string" && candidate.id.trim()
    ? candidate.id.trim()
    : undefined;
  return slug || id ? { slug, id } : null;
}

async function lookupCandidate(
  candidate: CityCandidate,
  lookupCity: CityLookup,
): Promise<LookupOutcome> {
  try {
    if (candidate.slug && candidate.id) {
      const [slugResult, idResult] = await Promise.all([
        lookupCity({ slug: candidate.slug }),
        lookupCity({ id: candidate.id }),
      ]);
      if (slugResult.error !== undefined || idResult.error !== undefined) {
        return { ok: false, outcome: "LOOKUP_FAILED" };
      }
      if (!slugResult.city || !idResult.city) {
        return { ok: false, outcome: "NOT_FOUND" };
      }
      if (slugResult.city.id !== idResult.city.id
          || (slugResult.city.slug && candidate.slug
            && slugResult.city.slug !== candidate.slug)) {
        return { ok: false, outcome: "NOT_FOUND" };
      }
      return { ok: true, city: slugResult.city };
    }

    const result = await lookupCity(candidate);
    if (result.error !== undefined) {
      return { ok: false, outcome: "LOOKUP_FAILED" };
    }
    return result.city
      ? { ok: true, city: result.city }
      : { ok: false, outcome: "NOT_FOUND" };
  } catch {
    return { ok: false, outcome: "LOOKUP_FAILED" };
  }
}

function isAdminActor(
  actor: CityContextActor,
): actor is {
  role: AdminRole;
  city_ids: string[];
  primary_city_slug?: string | null;
} {
  return actor.role !== "CONTRIBUTOR";
}

async function resolveAdminCity(
  input: CityContextInput,
  source: CityContextSource,
  candidate: CityCandidate,
): Promise<CityContextResolution> {
  const actor = input.actor;
  if (!actor || !isAdminActor(actor)) {
    return { outcome: "UNAUTHENTICATED", city: null, source };
  }

  const lookup = await lookupCandidate(candidate, input.lookupCity);
  if (!lookup.ok) {
    return lookup.outcome === "NOT_FOUND"
      ? { outcome: "NOT_FOUND", city: null, source }
      : { outcome: "LOOKUP_FAILED", city: null, source };
  }
  if (!canAccessCity(actor, lookup.city.id)) {
    return { outcome: "FORBIDDEN", city: lookup.city, source };
  }
  return { outcome: "RESOLVED", city: lookup.city, source };
}

export async function resolveCityContext(
  input: CityContextInput,
): Promise<CityContextResolution> {
  if (!input.actor) {
    return {
      outcome: "UNAUTHENTICATED",
      city: null,
      source: "URL",
    };
  }

  const explicit = normalizeCandidate(input.explicitCity);
  if (explicit) {
    if (isAdminActor(input.actor)) {
      return resolveAdminCity(input, "URL", explicit);
    }

    const lookup = await lookupCandidate(explicit, input.lookupCity);
    if (!lookup.ok) {
      return lookup.outcome === "NOT_FOUND"
        ? { outcome: "NOT_FOUND", city: null, source: "URL" }
        : { outcome: "LOOKUP_FAILED", city: null, source: "URL" };
    }
    if (!input.actor.city_id
        || input.actor.city_id !== lookup.city.id) {
      return { outcome: "FORBIDDEN", city: lookup.city, source: "URL" };
    }
    return { outcome: "RESOLVED", city: lookup.city, source: "URL" };
  }

  const preference = normalizeCandidate(input.preferenceCity);
  if (preference) {
    if (isAdminActor(input.actor)) {
      const preferred = await resolveAdminCity(input, "PREFERENCE", preference);
      if (preferred.outcome === "RESOLVED") return preferred;
      if (preferred.outcome === "LOOKUP_FAILED") return preferred;
    } else {
      const lookup = await lookupCandidate(preference, input.lookupCity);
      if (!lookup.ok) {
        if (lookup.outcome === "LOOKUP_FAILED") {
          return { outcome: "LOOKUP_FAILED", city: null, source: "PREFERENCE" };
        }
      } else if (input.actor.city_id === lookup.city.id) {
        return { outcome: "RESOLVED", city: lookup.city, source: "PREFERENCE" };
      }
    }
  }

  if (isAdminActor(input.actor)) {
    const primarySlug = typeof input.actor.primary_city_slug === "string"
      && input.actor.primary_city_slug.trim()
      ? input.actor.primary_city_slug.trim()
      : null;

    if (primarySlug) {
      const primary = await resolveAdminCity(
        input,
        "PRIMARY",
        { slug: primarySlug },
      );
      if (primary.outcome === "RESOLVED") return primary;
      if (primary.outcome === "LOOKUP_FAILED") return primary;
    }

    if (input.actor.role === "CEO" || input.actor.role === "PLATFORM_ADMIN") {
      return { outcome: "GLOBAL", city: null, source: "GLOBAL" };
    }

    if (input.actor.role === "CITY_ADMIN") {
      for (const cityId of input.actor.city_ids) {
        const assigned = await resolveAdminCity(input, "ASSIGNED", { id: cityId });
        if (assigned.outcome === "RESOLVED" || assigned.outcome === "LOOKUP_FAILED") {
          return assigned;
        }
      }
      return { outcome: "UNASSIGNED", city: null, source: "ASSIGNED" };
    }

    return { outcome: "UNASSIGNED", city: null, source: "PRIMARY" };
  }

  if (!input.actor.city_id) {
    return { outcome: "UNASSIGNED", city: null, source: "ASSIGNED" };
  }

  const assigned = await lookupCandidate(
    { id: input.actor.city_id },
    input.lookupCity,
  );
  if (!assigned.ok) {
    return assigned.outcome === "NOT_FOUND"
      ? { outcome: "NOT_FOUND", city: null, source: "ASSIGNED" }
      : { outcome: "LOOKUP_FAILED", city: null, source: "ASSIGNED" };
  }
  return { outcome: "RESOLVED", city: assigned.city, source: "ASSIGNED" };
}

export type CityLookupClient = {
  from: (table: "cities") => {
    select: (columns: string) => CityLookupQuery;
  };
};

export type CityLookupQuery = {
  eq: (column: "id" | "slug", value: string) => CityLookupQuery;
  maybeSingle: () => unknown;
};

export function createCityLookup(
  client: CityLookupClient,
): CityLookup {
  return async (candidate) => {
    let query = client.from("cities").select("id, name, slug, status");
    if (candidate.slug) {
      query = query.eq("slug", candidate.slug);
    } else if (candidate.id) {
      query = query.eq("id", candidate.id);
    } else {
      return { city: null };
    }

    try {
      const response = await (query.maybeSingle() as Promise<{
        data: CityRecord | null;
        error: unknown;
      }>);
      const { data, error } = response;
      if (error) return { city: null, error };
      return { city: data };
    } catch (error) {
      return { city: null, error };
    }
  };
}
