"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase/client";
import CivicLifecycleControls from "@/components/admin/CivicLifecycleControls";
import {
  isPlaceMutationConfirmation,
  placeDraftFromRecord,
  placeDraftToMutationData,
} from "@/lib/protection/placesAdapter";
import {
  usePlacesNavigation,
  usePlacesProtection,
} from "@/components/admin/protection/PlacesProtection";

const supabase = createBrowserClient();

export default function EditPlacePage({
  params,
}: {
  params: { citySlug: string; placeSlug: string };
}) {
  const { citySlug, placeSlug } = params;
  const router = useRouter();
  const protection = usePlacesProtection(`places:${citySlug}:edit:${placeSlug}`, "edit");
  const initializeProtection = protection.initialize;
  const requestNavigation = usePlacesNavigation();
  const [place, setPlace] = useState<any>(null);
  const [draft, setDraft] = useState<ReturnType<typeof placeDraftFromRecord> | null>(null);
  const draftRef = useRef(draft);
  const operationInFlight = useRef(false);
  const [neighborhoods, setNeighborhoods] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [lifecycleError, setLifecycleError] = useState<string | null>(null);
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
    if (!place) return;
    initializeProtection(placeDraftFromRecord(place));
  }, [place, initializeProtection]);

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
      if (placeData) {
        const loadedDraft = placeDraftFromRecord(placeData);
        draftRef.current = loadedDraft;
        setDraft(loadedDraft);
      }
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
      <CivicLifecycleControls
        actions={null}
        busy={false}
        unconfirmed={false}
        transition={() => {}}
        error={authorizationError || "Unable to load Place permissions."}
      />
    </div>;
  }

  function updateField(field: keyof NonNullable<typeof draft>, value: string) {
    if (!draftRef.current) return;
    const next = { ...draftRef.current, [field]: value };
    draftRef.current = next;
    setDraft(next);
    if (protection.isReady) protection.adapter.updateDraft(next);
  }

  async function runLifecycleAction(action: "approve" | "hide" | "restore") {
    const metadataStatus = protection.adapter.metadataStatus;
    const lifecycleStatus = protection.adapter.lifecycleStatus;
    if (
      operationInFlight.current ||
      protection.isSaving ||
      protection.isUnconfirmed ||
      protection.lifecycleUnconfirmed ||
      protection.isAbandoned ||
      ["saving", "unconfirmed", "retry-pending", "abandoned"].includes(metadataStatus) ||
      ["saving", "unconfirmed", "retry-pending", "abandoned"].includes(lifecycleStatus)
    ) {
      return;
    }

    const labels = {
      approve: "Approve and publish this Place?",
      hide: "Hide this Place?",
      restore: "Restore this Place to pending and unpublished?",
    };
    const hasUnsavedMetadata = protection.hasUnsavedMetadata;
    const confirmation = hasUnsavedMetadata
      ? `${labels[action]}\n\nThis action will leave the editor. Your unsaved Place metadata will not be saved and will be abandoned only if the action succeeds.`
      : labels[action];
    if (!confirm(confirmation)) return;

    operationInFlight.current = true;
    protection.adapter.beginLifecycle();
    setLifecycleError(null);
    let response: Response;
    try {
      response = await fetch(`/api/admin/civic-places/${place.id}/${action}`, {
        method: "POST",
      });
    } catch {
      protection.adapter.markLifecycleUnconfirmed();
      const message = `The ${action} result is unknown. Refresh the Place before trying again.`;
      setLifecycleError(message);
      operationInFlight.current = false;
      alert(message);
      return;
    }

    const result = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status >= 500) protection.adapter.markLifecycleUnconfirmed();
      else protection.adapter.failLifecycle();
      const message = response.status >= 500
        ? `The ${action} result is unknown. Refresh the Place before trying again.${typeof result?.error === "string" ? `\n\nServer reported: ${result.error}` : ""}`
        : result?.error || `Place ${action} failed`;
      setLifecycleError(message);
      operationInFlight.current = false;
      alert(message);
      return;
    }

    if (
      !isPlaceMutationConfirmation(result?.result, {
        operation: action,
        cityId: place.city_id,
        placeId: place.id,
      })
    ) {
      protection.adapter.markLifecycleUnconfirmed();
      const message = `The ${action} result could not be confirmed. Refresh the Place before trying again.`;
      setLifecycleError(message);
      operationInFlight.current = false;
      alert(message);
      return;
    }

    protection.adapter.confirmLifecycle();
    const href = `/${citySlug}/places`;
    if (hasUnsavedMetadata) protection.adapter.abandonMetadata();
    operationInFlight.current = false;
    if (
      requestNavigation(href, "save-redirect", {
        alreadyConfirmedLeave: hasUnsavedMetadata,
        abandon: false,
      })
    ) {
      router.push(href);
    }
  }

  async function save() {
    const metadataStatus = protection.adapter.metadataStatus;
    const lifecycleStatus = protection.adapter.lifecycleStatus;
    if (
      operationInFlight.current ||
      !draftRef.current ||
      !metadataReady ||
      locked ||
      ["saving", "unconfirmed", "retry-pending", "abandoned"].includes(metadataStatus) ||
      ["saving", "unconfirmed", "retry-pending", "abandoned"].includes(lifecycleStatus)
    ) {
      return;
    }
    const submittedDraft = draftRef.current;
    const payload = placeDraftToMutationData(submittedDraft);
    if (!payload.ok) {
      alert(payload.error);
      return;
    }

    operationInFlight.current = true;
    protection.adapter.beginMetadataSave();
    let response: Response;
    try {
      response = await fetch(`/api/admin/civic-places/${place.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload.data),
      });
    } catch {
      protection.adapter.markMetadataUnconfirmed();
      operationInFlight.current = false;
      alert("The Place save result is unknown. Refresh the Place before trying again.");
      return;
    }

    const result = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status >= 500) protection.adapter.markMetadataUnconfirmed();
      else protection.adapter.failMetadataSave();
      if (response.status >= 500) {
        const detail = typeof result?.error === "string" ? `\n\nServer reported: ${result.error}` : "";
        alert(`The Place save result is unknown. Refresh the Place before trying again.${detail}`);
      } else {
        alert(result?.error || "Failed to save changes");
      }
      operationInFlight.current = false;
      return;
    }

    if (
      !isPlaceMutationConfirmation(result?.result, {
        operation: "edit_metadata",
        cityId: place.city_id,
        placeId: place.id,
      })
    ) {
      protection.adapter.markMetadataUnconfirmed();
      operationInFlight.current = false;
      alert("The Place save result could not be confirmed. Refresh the Place before trying again.");
      return;
    }

    const confirmedDraft = protection.adapter.confirmMetadataSave(submittedDraft);
    draftRef.current = confirmedDraft;
    setDraft(confirmedDraft);
    operationInFlight.current = false;
    const href = `/${citySlug}/places`;
    if (requestNavigation(href, "save-redirect")) router.push(href);
  }

  const locked =
    protection.isSaving ||
    protection.isUnconfirmed ||
    protection.isAbandoned ||
    protection.lifecycleUnconfirmed;
  const metadataReady = protection.isReady && draft !== null;

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <h1 className="text-3xl font-bold">Edit Place</h1>
      <a className="civic-action-utility" href={`/${citySlug}/panoramas/place/${place.id}`}>Manage panoramas</a>
      <CivicLifecycleControls
        actions={actions}
        busy={protection.isSaving}
        unconfirmed={
          protection.lifecycleUnconfirmed ||
          protection.isUnconfirmed ||
          protection.isAbandoned
        }
        transition={runLifecycleAction}
        error={lifecycleError}
      />

      {actions.canEdit && draft && <fieldset disabled={locked || !metadataReady} className="space-y-4 disabled:opacity-70">
        <input
          className="border p-2 w-full"
          value={draft.name}
          onChange={(e) => updateField("name", e.target.value)}
        />

        <input
          className="border p-2 w-full"
          value={draft.slug}
          onChange={(e) => updateField("slug", e.target.value)}
        />

        <input
          className="border p-2 w-full"
          value={draft.place_type}
          onChange={(e) => updateField("place_type", e.target.value)}
        />

        <textarea
          className="border p-2 w-full"
          value={draft.description}
          onChange={(e) => updateField("description", e.target.value)}
        />

        <input
          className="border p-2 w-full"
          value={draft.latitude}
          onChange={(e) => updateField("latitude", e.target.value)}
        />

        <input
          className="border p-2 w-full"
          value={draft.longitude}
          onChange={(e) => updateField("longitude", e.target.value)}
        />

        <input
          className="border p-2 w-full"
          value={draft.year_built}
          onChange={(e) => updateField("year_built", e.target.value)}
        />

        <input
          className="border p-2 w-full"
          value={draft.year_demolished}
          onChange={(e) => updateField("year_demolished", e.target.value)}
        />

        <select
          className="border p-2 w-full"
          value={draft.neighborhood}
          onChange={(e) => updateField("neighborhood", e.target.value)}
        >
          <option value="">Select Neighborhood</option>
          {neighborhoods.map((n) => (
            <option key={n.name} value={n.name}>
              {n.name}
            </option>
          ))}
        </select>

      </fieldset>}

      <div className="civic-action-bar">
        {actions.canEdit && (
          <button
            className="civic-action-primary"
            onClick={save}
            disabled={locked || !metadataReady}
          >
            Save Changes
          </button>
        )}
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
