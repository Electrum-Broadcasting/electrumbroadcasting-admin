export type PublicCityRecord = {
  id: string;
  name?: string | null;
  slug?: string | null;
};

export type PublicCityResolution =
  | { outcome: "RESOLVED"; city: PublicCityRecord }
  | { outcome: "NOT_FOUND"; city: null }
  | { outcome: "LOOKUP_FAILED"; city: null };

export type PublicCityLookupClient = {
  from: (table: "cities") => {
    select: (columns: string) => {
      eq: (column: "id" | "slug", value: string) => {
        maybeSingle: () => unknown;
      };
    };
  };
};

export async function resolvePublicCity(
  client: PublicCityLookupClient,
  candidate: { slug?: string; id?: string },
): Promise<PublicCityResolution> {
  const normalizedSlug = typeof candidate.slug === "string" && candidate.slug.trim()
    ? candidate.slug.trim()
    : null;
  const normalizedId = typeof candidate.id === "string" && candidate.id.trim()
    ? candidate.id.trim()
    : null;

  if (!normalizedSlug && !normalizedId) {
    return { outcome: "NOT_FOUND", city: null };
  }

  try {
    let query = client.from("cities").select("id,name,slug");
    const where = normalizedSlug
      ? query.eq("slug", normalizedSlug)
      : query.eq("id", normalizedId as string);
    const response = await (where.maybeSingle() as Promise<{
      data: PublicCityRecord | null;
      error: unknown;
    }>);

    if (response.error) {
      return { outcome: "LOOKUP_FAILED", city: null };
    }
    if (!response.data) {
      return { outcome: "NOT_FOUND", city: null };
    }
    return { outcome: "RESOLVED", city: response.data };
  } catch {
    return { outcome: "LOOKUP_FAILED", city: null };
  }
}
