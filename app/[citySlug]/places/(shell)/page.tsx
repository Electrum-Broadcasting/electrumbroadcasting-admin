"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createBrowserClient } from "@/lib/supabase/client";
import { resolvePublicCity, type PublicCityResolution } from "@/lib/public/cityContext";
import { CityResolutionState } from "@/components/public/CityResolutionState";

const supabase = createBrowserClient();

export default function PlacesAdminListPage({ params }: { params: { citySlug: string } }) {
  const { citySlug } = params;
  const [places, setPlaces] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [canCreate, setCanCreate] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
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
        .from("civic_places")
        .select("*")
        .eq("city_id", city.id)
        .order("name", { ascending: true });

      const accessResponse = await fetch(
        `/api/admin/civic-places/access?citySlug=${encodeURIComponent(citySlug)}`,
      );
      const access = await accessResponse.json().catch(() => null);
      if (accessResponse.ok && access?.actions) {
        setCanCreate(access.actions.canCreate === true);
        setCanEdit(access.actions.canEdit === true);
      }

      setPlaces(data || []);
      setLoading(false);
    }

    load();
  }, [citySlug]);

  if (loading) return <div className="p-6">Loading…</div>;
  if (cityResolution && cityResolution.outcome !== "RESOLVED") {
    return <CityResolutionState resolution={cityResolution} />;
  }

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-3xl font-bold">Places</h1>

      {canCreate && (
        <Link
          href={`/${citySlug}/places/create`}
          className="inline-block bg-blue-600 text-white px-4 py-2 rounded"
        >
          Create Place
        </Link>
      )}

      <div className="mt-6 border rounded-lg">
        <table className="w-full text-left">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Type</th>
              <th className="p-3">Neighborhood</th>
              <th className="p-3">Status</th>
              <th className="p-3">Published</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>

          <tbody>
            {places.map((p) => (
              <tr key={p.id} className="border-t">
                <td className="p-3">{p.name}</td>
                <td className="p-3">{p.place_type || "—"}</td>
                <td className="p-3">{p.neighborhood || "—"}</td>
                <td className="p-3">{p.status || "—"}</td>
                <td className="p-3">{p.is_published ? "Yes" : "No"}</td>
                <td className="p-3 space-x-3">
                  <Link
                    href={`/${citySlug}/places/${p.slug}`}
                    className="text-blue-600 underline"
                  >
                    View
                  </Link>
                  {canEdit && (
                    <Link
                      href={`/${citySlug}/places/${p.slug}/edit`}
                      className="text-blue-600 underline"
                    >
                      Edit
                    </Link>
                  )}
                </td>
              </tr>
            ))}

            {places.length === 0 && (
              <tr>
                <td className="p-3 text-gray-500" colSpan={6}>
                  No places found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
