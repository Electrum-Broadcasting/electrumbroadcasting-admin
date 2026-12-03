"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase/client";
import {
  createEmptyPlaceDraft,
  isPlaceMutationConfirmation,
  placeDraftToMutationData,
} from "@/lib/protection/placesAdapter";
import {
  usePlacesNavigation,
  usePlacesProtection,
} from "@/components/admin/protection/PlacesProtection";

const supabase = createBrowserClient();

export default function CreatePlacePage({ params }: { params: { citySlug: string } }) {
  const { citySlug } = params;
  const router = useRouter();
  const sourceKey = `places:${citySlug}:create`;
  const initialDraft = useRef(createEmptyPlaceDraft()).current;
  const [form, setForm] = useState(initialDraft);
  const formRef = useRef(form);
  const operationInFlight = useRef(false);
  const [neighborhoods, setNeighborhoods] = useState<any[]>([]);
  const protection = usePlacesProtection(sourceKey, "create");
  const initializeProtection = protection.initialize;
  const requestNavigation = usePlacesNavigation();

  useEffect(() => {
    initializeProtection(initialDraft);
  }, [initialDraft, initializeProtection]);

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

  function updateField(field: keyof typeof form, value: string) {
    const next = { ...formRef.current, [field]: value };
    formRef.current = next;
    setForm(next);
    if (protection.isReady) protection.adapter.updateDraft(next);
  }

  async function save() {
    const metadataStatus = protection.adapter.metadataStatus;
    if (
      operationInFlight.current ||
      !protection.isReady ||
      protection.isSaving ||
      protection.isUnconfirmed ||
      protection.isAbandoned ||
      metadataStatus === "saving" ||
      metadataStatus === "unconfirmed" ||
      metadataStatus === "retry-pending" ||
      metadataStatus === "abandoned"
    ) {
      return;
    }

    const draft = formRef.current;
    const payload = placeDraftToMutationData(draft);
    if (!payload.ok) {
      alert(payload.error);
      return;
    }

    operationInFlight.current = true;
    protection.adapter.beginMetadataSave();
    let response: Response;
    try {
      response = await fetch("/api/admin/civic-places", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ citySlug, ...payload.data }),
      });
    } catch {
      protection.adapter.markMetadataUnconfirmed();
      operationInFlight.current = false;
      alert("The Place save result is unknown. Check the Places list before trying again.");
      return;
    }

    const result = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status >= 500) protection.adapter.markMetadataUnconfirmed();
      else protection.adapter.failMetadataSave();
      if (response.status >= 500) {
        const detail = typeof result?.error === "string" ? `\n\nServer reported: ${result.error}` : "";
        alert(`The Place save result is unknown. Check the Places list before trying again.${detail}`);
      } else {
        alert(result?.error || "Failed to save place");
      }
      operationInFlight.current = false;
      return;
    }

    if (
      !result ||
      !isPlaceMutationConfirmation(result.result, {
        operation: "create_pending",
      })
    ) {
      protection.adapter.markMetadataUnconfirmed();
      operationInFlight.current = false;
      alert(
        "The Place may have been created, but the save could not be confirmed. Check the Places list before trying again.",
      );
      return;
    }

    const confirmedDraft = protection.adapter.confirmMetadataSave(draft);
    formRef.current = confirmedDraft;
    setForm(confirmedDraft);
    operationInFlight.current = false;
    const href = `/${citySlug}/places`;
    if (requestNavigation(href, "save-redirect")) router.push(href);
  }

  const locked =
    !protection.isReady ||
    protection.isSaving ||
    protection.isUnconfirmed ||
    protection.isAbandoned;

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <h1 className="text-3xl font-bold">Create Place</h1>
      <p className="civic-create-intro">Places are created pending and unpublished.</p>

      <fieldset disabled={locked} className="space-y-4 disabled:opacity-70">
        <input
          className="border p-2 w-full"
          placeholder="Name"
          value={form.name}
          onChange={(e) => updateField("name", e.target.value)}
        />
        <input
          className="border p-2 w-full"
          placeholder="Slug"
          value={form.slug}
          onChange={(e) => updateField("slug", e.target.value)}
        />
        <input
          className="border p-2 w-full"
          placeholder="Place Type"
          value={form.place_type}
          onChange={(e) => updateField("place_type", e.target.value)}
        />
        <textarea
          className="border p-2 w-full"
          placeholder="Description"
          value={form.description}
          onChange={(e) => updateField("description", e.target.value)}
        />
        <input
          className="border p-2 w-full"
          placeholder="Latitude"
          value={form.latitude}
          onChange={(e) => updateField("latitude", e.target.value)}
        />
        <input
          className="border p-2 w-full"
          placeholder="Longitude"
          value={form.longitude}
          onChange={(e) => updateField("longitude", e.target.value)}
        />
        <input
          className="border p-2 w-full"
          placeholder="Year Built"
          value={form.year_built}
          onChange={(e) => updateField("year_built", e.target.value)}
        />
        <input
          className="border p-2 w-full"
          placeholder="Year Demolished"
          value={form.year_demolished}
          onChange={(e) => updateField("year_demolished", e.target.value)}
        />
        <select
          className="border p-2 w-full"
          value={form.neighborhood}
          onChange={(e) => updateField("neighborhood", e.target.value)}
        >
          <option value="">Select Neighborhood</option>
          {neighborhoods.map((neighborhood) => (
            <option key={neighborhood.name} value={neighborhood.name}>
              {neighborhood.name}
            </option>
          ))}
        </select>
      </fieldset>

      <div className="civic-action-bar">
        <button className="civic-action-primary" onClick={save} disabled={locked}>
          Save Place
        </button>
        <button
          onClick={() => {
            const href = `/${citySlug}/places`;
            if (requestNavigation(href, "cancel")) router.push(href);
          }}
          className="civic-action-navigation"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
