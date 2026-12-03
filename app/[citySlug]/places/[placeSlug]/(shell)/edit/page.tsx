"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase/client";
import CivicLifecycleControls from "@/components/admin/CivicLifecycleControls";

const supabase = createBrowserClient();

export default function EditPlacePage({
  params,
}: {
  params: { citySlug: string; placeSlug: string };
}) {
  const { citySlug, placeSlug } = params;
  const router = useRouter();

  const [place, setPlace] = useState<any>(null);
  const [neighborhoods, setNeighborhoods] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actions, setActions] = useState<{
    status: string | null;
    isPublished: boolean | null;
    canEdit: boolean;
    canApprove: boolean;
    canHide: boolean;
    canRestore: boolean;
  } | null>(null);
  const [authorizationError, setAuthorizationError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const { data: city } = await supabase
        .from("cities")
        .select("id")
        .eq("slug", citySlug)
        .single();

      if (!city) {
        setLoading(false);
        return;
      }

      const { data: placeData } = await supabase
        .from("civic_places")
        .select("*")
        .eq("slug", placeSlug)
        .eq("city_id", city.id)
        .single();

      const { data: neighborhoodList } = await supabase
        .from("civic_neighborhoods")
        .select("name")
        .eq("city_id", city.id)
        .order("name", { ascending: true });

      setPlace(placeData);
      setNeighborhoods(neighborhoodList || []);
      if (placeData) {
        const response = await fetch(`/api/admin/civic-places/${placeData.id}`);
        const result = await response.json().catch(() => null);
        if (response.ok && result?.actions) {
          setActions(result.actions);
        } else {
          setAuthorizationError(result?.error || "You are not authorized to manage this Place.");
        }
      }
      setLoading(false);
    }

    load();
  }, [citySlug, placeSlug]);

  if (loading) return <div className="p-6">Loading…</div>;
  if (!place) return <div className="p-6">Place not found</div>;
  if (!actions) {
    return <div className="p-6 space-y-6 max-w-3xl">
      <h1 className="text-3xl font-bold">Edit Place</h1>
      <p role="alert">{authorizationError || "Unable to load Place permissions."}</p>
      <CivicLifecycleControls actions={null} busy={false} unconfirmed={false} transition={() => {}} error={authorizationError || "Unable to load Place permissions."} />
    </div>;
  }

  async function runLifecycleAction(action: "approve" | "hide" | "restore") {
    const labels = {
      approve: "Approve and publish this Place?",
      hide: "Hide this Place?",
      restore: "Restore this Place to pending and unpublished?",
    };
    if (!confirm(labels[action])) return;

    const response = await fetch(`/api/admin/civic-places/${place.id}/${action}`, {
      method: "POST",
    });
    if (!response.ok) {
      const result = await response.json().catch(() => null);
      alert(result?.error || `Place ${action} failed`);
      return;
    }

    router.push(`/${citySlug}/places`);
  }

  async function save() {
    const response = await fetch(`/api/admin/civic-places/${place.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: place.name,
        slug: place.slug,
        place_type: place.place_type,
        description: place.description,
        latitude: place.latitude == null || place.latitude === "" ? null : Number(place.latitude),
        longitude: place.longitude == null || place.longitude === "" ? null : Number(place.longitude),
        year_built: place.year_built == null || place.year_built === "" ? null : Number(place.year_built),
        year_demolished: place.year_demolished == null || place.year_demolished === "" ? null : Number(place.year_demolished),
        neighborhood: place.neighborhood,
      }),
    });

    if (!response.ok) {
      const result = await response.json().catch(() => null);
      alert(result?.error || "Failed to save changes");
      return;
    }

    router.push(`/${citySlug}/places`);
  }

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <h1 className="text-3xl font-bold">Edit Place</h1>
      <a className="civic-action-utility" href={`/${citySlug}/panoramas/place/${place.id}`}>Manage panoramas</a>
      <CivicLifecycleControls actions={actions} busy={false} unconfirmed={false} transition={runLifecycleAction} />

      {actions.canEdit && <div className="space-y-4">
        <input
          className="border p-2 w-full"
          value={place.name}
          onChange={(e) => setPlace({ ...place, name: e.target.value })}
        />

        <input
          className="border p-2 w-full"
          value={place.slug}
          onChange={(e) => setPlace({ ...place, slug: e.target.value })}
        />

        <input
          className="border p-2 w-full"
          value={place.place_type}
          onChange={(e) => setPlace({ ...place, place_type: e.target.value })}
        />

        <textarea
          className="border p-2 w-full"
          value={place.description}
          onChange={(e) => setPlace({ ...place, description: e.target.value })}
        />

        <input
          className="border p-2 w-full"
          value={place.latitude || ""}
          onChange={(e) =>
            setPlace({ ...place, latitude: e.target.value === "" ? null : Number(e.target.value) })
          }
        />

        <input
          className="border p-2 w-full"
          value={place.longitude || ""}
          onChange={(e) =>
            setPlace({ ...place, longitude: e.target.value === "" ? null : Number(e.target.value) })
          }
        />

        <input
          className="border p-2 w-full"
          value={place.year_built || ""}
          onChange={(e) =>
            setPlace({ ...place, year_built: e.target.value === "" ? null : Number(e.target.value) })
          }
        />

        <input
          className="border p-2 w-full"
          value={place.year_demolished || ""}
          onChange={(e) =>
            setPlace({
              ...place,
              year_demolished: e.target.value === "" ? null : Number(e.target.value),
            })
          }
        />

        <select
          className="border p-2 w-full"
          value={place.neighborhood || ""}
          onChange={(e) => setPlace({ ...place, neighborhood: e.target.value })}
        >
          <option value="">Select Neighborhood</option>
          {neighborhoods.map((n) => (
            <option key={n.name} value={n.name}>
              {n.name}
            </option>
          ))}
        </select>

      </div>}

      <div className="civic-action-bar">
        {actions.canEdit && <button className="civic-action-primary" onClick={save}>Save Changes</button>}
        <button
          onClick={() => router.push(`/${citySlug}/places`)}
          className="civic-action-navigation"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
