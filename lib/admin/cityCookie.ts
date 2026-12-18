import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import {
  createCityLookup,
  resolveCityContext,
  type CityCandidate,
  type CityContextActor,
  type CityContextResolution,
  type CityLookupClient,
} from "./cityContext";

export const ACTIVE_CITY_COOKIE = "electrum_admin_city_context";
export const ACTIVE_CITY_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

type CookiePreference =
  | { version: 1; auth_uid: string; city_id: string }
  | { version: 1; auth_uid: string; global: true };

export type ActiveCityPreference =
  | { kind: "city"; cityId: string }
  | { kind: "global" };

function isUuid(value: unknown): value is string {
  return typeof value === "string"
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function encodeCityPreference(
  authUid: string,
  preference: ActiveCityPreference,
): string {
  const value: CookiePreference = preference.kind === "global"
    ? { version: 1, auth_uid: authUid, global: true }
    : { version: 1, auth_uid: authUid, city_id: preference.cityId };

  return JSON.stringify(value);
}

export function decodeCityPreference(
  value: string,
  authUid: string,
): ActiveCityPreference | null {
  try {
    const parsed = JSON.parse(value) as Partial<CookiePreference>;
    if (parsed.version !== 1 || parsed.auth_uid !== authUid) return null;
    if ("global" in parsed && parsed.global === true) return { kind: "global" };
    if ("city_id" in parsed && isUuid(parsed.city_id)) {
      return { kind: "city", cityId: parsed.city_id };
    }
    return null;
  } catch {
    return null;
  }
}

export function activeCityCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: ACTIVE_CITY_COOKIE_MAX_AGE,
  };
}

export function clearActiveCityCookie() {
  cookies().set(ACTIVE_CITY_COOKIE, "", {
    ...activeCityCookieOptions(),
    maxAge: 0,
  });
}

export async function readActiveCityPreference(
  authUid: string,
  actor: CityContextActor,
): Promise<CityContextResolution> {
  const raw = cookies().get(ACTIVE_CITY_COOKIE)?.value;
  if (!raw) {
    return resolveCityContext({
      actor,
      lookupCity: createCityLookup(createCityLookupClient()),
    });
  }

  const preference = decodeCityPreference(raw, authUid);
  if (!preference) {
    return resolveCityContext({
      actor,
      lookupCity: createCityLookup(createCityLookupClient()),
    });
  }

  if (preference.kind === "global") {
    if ("role" in actor
        && (actor.role === "CEO" || actor.role === "PLATFORM_ADMIN")) {
      return { outcome: "GLOBAL", city: null, source: "GLOBAL" };
    }
    return resolveCityContext({
      actor,
      lookupCity: createCityLookup(createCityLookupClient()),
    });
  }

  return resolveCityContext({
    actor,
    preferenceCity: { id: preference.cityId },
    lookupCity: createCityLookup(createCityLookupClient()),
  });
}

function createCityLookupClient(): CityLookupClient {
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }) as unknown as CityLookupClient;
}

export async function resolveAdministrativeCityContext(
  authUid: string,
  actor: CityContextActor,
  explicitCity?: CityCandidate | null,
): Promise<CityContextResolution> {
  const raw = cookies().get(ACTIVE_CITY_COOKIE)?.value;
  const preference = raw
    ? decodeCityPreference(raw, authUid)
    : null;

  return resolveCityContext({
    actor,
    explicitCity,
    preferenceCity: preference?.kind === "city"
      ? { id: preference.cityId }
      : null,
    lookupCity: createCityLookup(createCityLookupClient()),
  });
}

export async function persistActiveCityPreference(
  authUid: string,
  preference: ActiveCityPreference,
): Promise<void> {
  cookies().set(
    ACTIVE_CITY_COOKIE,
    encodeCityPreference(authUid, preference),
    activeCityCookieOptions(),
  );
}
