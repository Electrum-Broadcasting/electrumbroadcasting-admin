"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@/lib/supabase/client";
import { resolvePublicCity, type PublicCityResolution } from "@/lib/public/cityContext";
import { CityResolutionState } from "@/components/public/CityResolutionState";

const supabase = createBrowserClient();

export default function EraDetailPage({
  params,
}: {
  params: { citySlug: string; eraSlug: string };
}) {
  const { citySlug, eraSlug } = params;

  const [era, setEra] = useState<any>(null);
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
        .from("civic_eras")
        .select("*")
        .eq("slug", eraSlug)
        .eq("city_id", city.id)
        .single();

      setEra(data);
      setLoading(false);
    }

    load();
  }, [citySlug, eraSlug]);

  if (loading) return <div className="p-6">Loading…</div>;
  if (cityResolution && cityResolution.outcome !== "RESOLVED") {
    return <CityResolutionState resolution={cityResolution} />;
  }
  if (!era) return <div className="p-6">Era not found</div>;

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-3xl font-bold">{era.name}</h1>

      <p className="text-gray-700 whitespace-pre-line">
        {era.description || "No description provided."}
      </p>

      <div className="text-gray-500">
        <span className="font-medium">Years:</span>{" "}
        {era.start_year || "—"} – {era.end_year || "—"}
      </div>

      <div className="text-gray-500">
        <span className="font-medium">Slug:</span> {era.slug}
      </div>

      <div className="text-gray-500">
        <span className="font-medium">Published:</span>{" "}
        {era.is_published ? "Yes" : "No"}
      </div>

      <div className="text-gray-400 text-sm">
        Created: {new Date(era.created_at).toLocaleString()}
      </div>

      <div className="text-gray-400 text-sm">
        Updated: {new Date(era.updated_at).toLocaleString()}
      </div>
    </div>
  );
}
