"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase/client";

const supabase = createBrowserClient();

export default function CreatePlacePage({ params }: { params: { citySlug: string } }) {
  const { citySlug } = params;
  const router = useRouter();

  const [form, setForm] = useState({
    name: "",
    slug: "",
    place_type: "",
    description: "",
    latitude: "",
    longitude: "",
    year_built: "",
    year_demolished: "",
    neighborhood: "",
  });

  const [neighborhoods, setNeighborhoods] = useState<any[]>([]);

  useEffect(() => {
    async function loadNeighborhoods() {
      const { data: city } = await supabase
        .from("cities")
        .select("id")
        .eq("slug", citySlug)
        .single();

      if (!city) return;

      const { data } = await supabase
        .from("civic_neighborhoods")
        .select("name")
        .eq("city_id", city.id)
        .order("name", { ascending: true });

      setNeighborhoods(data || []);
    }

    loadNeighborhoods();
  }, [citySlug]);

  async function save() {
    const response = await fetch("/api/admin/civic-places", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        citySlug,
        name: form.name,
        slug: form.slug,
        place_type: form.place_type,
        description: form.description,
        latitude: form.latitude ? Number(form.latitude) : null,
        longitude: form.longitude ? Number(form.longitude) : null,
        year_built: form.year_built ? Number(form.year_built) : null,
        year_demolished: form.year_demolished ? Number(form.year_demolished) : null,
        neighborhood: form.neighborhood,
      }),
    });

    if (!response.ok) {
      const result = await response.json().catch(() => null);
      alert(result?.error || "Failed to save place");
      return;
    }

    router.push(`/${citySlug}/places`);
  }

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <h1 className="text-3xl font-bold">Create Place</h1>
      <p className="civic-create-intro">Places are created pending and unpublished.</p>

      <div className="space-y-4">
        <input
          className="border p-2 w-full"
          placeholder="Name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />

        <input
          className="border p-2 w-full"
          placeholder="Slug"
          value={form.slug}
          onChange={(e) => setForm({ ...form, slug: e.target.value })}
        />

        <input
          className="border p-2 w-full"
          placeholder="Place Type"
          value={form.place_type}
          onChange={(e) => setForm({ ...form, place_type: e.target.value })}
        />

        <textarea
          className="border p-2 w-full"
          placeholder="Description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />

        <input
          className="border p-2 w-full"
          placeholder="Latitude"
          value={form.latitude}
          onChange={(e) => setForm({ ...form, latitude: e.target.value })}
        />

        <input
          className="border p-2 w-full"
          placeholder="Longitude"
          value={form.longitude}
          onChange={(e) => setForm({ ...form, longitude: e.target.value })}
        />

        <input
          className="border p-2 w-full"
          placeholder="Year Built"
          value={form.year_built}
          onChange={(e) => setForm({ ...form, year_built: e.target.value })}
        />

        <input
          className="border p-2 w-full"
          placeholder="Year Demolished"
          value={form.year_demolished}
          onChange={(e) => setForm({ ...form, year_demolished: e.target.value })}
        />

        <select
          className="border p-2 w-full"
          value={form.neighborhood}
          onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
        >
          <option value="">Select Neighborhood</option>
          {neighborhoods.map((n) => (
            <option key={n.name} value={n.name}>
              {n.name}
            </option>
          ))}
        </select>

        <div className="civic-action-bar">
          <button className="civic-action-primary" onClick={save}>
            Save Place
          </button>
          <button
            onClick={() => router.push(`/${citySlug}/places`)}
            className="civic-action-navigation"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
