"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@/lib/supabase/client";
import { resolvePublicCity, type PublicCityResolution } from "@/lib/public/cityContext";
import { CityResolutionState } from "@/components/public/CityResolutionState";

const supabase = createBrowserClient();

export default function NeighborhoodDetailPage({
  params,
}: {
  params: { citySlug: string; neighborhoodSlug: string };
}) {
  const { citySlug, neighborhoodSlug } = params;

  const [neighborhood, setNeighborhood] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [cityResolution, setCityResolution] = useState<PublicCityResolution | null>(null);

  useEffect(() => {
    async function load() {
      const resolution = await resolvePublicCity(supabase as never, { slug: citySlug });
      setCityResolution(resolution);
      if (resolution.outcome !== "RESOLVED") {
        setLoading(false);
        return;
      }
      const city = resolution.city;

      const { data } = await supabase
        .from("civic_neighborhoods")
        .select("*")
        .eq("slug", neighborhoodSlug)
        .eq("city_id", city.id)
        .single();

      setNeighborhood(data);
      setLoading(false);
    }

    load();
  }, [citySlug, neighborhoodSlug]);

  if (loading) return <div className="p-6">Loading…</div>;
  if (cityResolution && cityResolution.outcome !== "RESOLVED") {
    return <CityResolutionState resolution={cityResolution} />;
  }
  if (!neighborhood) return <div className="p-6">Neighborhood not found</div>;

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-3xl font-bold">{neighborhood.name}</h1>

      <p className="text-gray-700 whitespace-pre-line">
        {neighborhood.description || "No description provided."}
      </p>

      <div className="text-gray-500">
        <span className="font-medium">Slug:</span> {neighborhood.slug}
      </div>

      <div className="text-gray-500">
        <span className="font-medium">Published:</span>{" "}
        {neighborhood.is_published ? "Yes" : "No"}
      </div>

      <div className="text-gray-400 text-sm">
        Created: {new Date(neighborhood.created_at).toLocaleString()}
      </div>

      <div className="text-gray-400 text-sm">
        Updated: {new Date(neighborhood.updated_at).toLocaleString()}
      </div>
    </div>
  );
}
