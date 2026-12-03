"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useLoadNeighborhood } from "@/hooks/useLoadNeighborhood";
import { useCivicEdit } from "@/hooks/useCivicObjectMutation";
import CivicLifecycleControls from "@/components/admin/CivicLifecycleControls";
import { NeighborhoodsProtectionBoundary, useNeighborhoodNavigation, useNeighborhoodProtection } from "@/components/admin/protection/NeighborhoodsProtection";
import type { NeighborhoodDraft } from "@/lib/protection/neighborhoodsAdapter";

interface EditNeighborhoodPageProps {
  params: {
    citySlug: string;
    neighborhoodSlug: string;
  };
}

export default function EditNeighborhoodPage({ params }: EditNeighborhoodPageProps) {
  return <NeighborhoodsProtectionBoundary><EditNeighborhoodForm params={params} /></NeighborhoodsProtectionBoundary>;
}

function EditNeighborhoodForm({ params }: EditNeighborhoodPageProps) {
  const { citySlug, neighborhoodSlug } = params;
  const router = useRouter();
  const protection = useNeighborhoodProtection(`neighborhoods:${citySlug}:edit:${neighborhoodSlug}`);
  const { adapter, initialize } = protection;
  const navigate = useNeighborhoodNavigation();
  const inFlight = useRef(false);
  const draft = useRef<NeighborhoodDraft>({ name: "", slug: "", description: "" });

  const {
    loading,
    neighborhood,

    name,
    setName,
    slug,
    setSlug,
    description,
    setDescription,
  } = useLoadNeighborhood(citySlug, neighborhoodSlug);
  const mutation = useCivicEdit("neighborhood", neighborhood?.id ?? null, citySlug, "neighborhoods");

  useEffect(() => {
    if (!neighborhood) return;
    const initial = {
      name: neighborhood.name ?? "",
      slug: neighborhood.slug ?? "",
      description: neighborhood.description ?? "",
    };
    draft.current = initial;
    initialize(initial);
  }, [neighborhood, initialize]);

  if (loading) return <div className="p-6">Loading…</div>;
  if (!neighborhood) return <div className="p-6">Neighborhood not found</div>;

  async function handleSave() {
    if (inFlight.current || !protection.ready || !adapter.canStart()) return;
    const submitted = { ...draft.current };
    await mutation.save({ name, slug, description }, undefined, {
      onStart: () => { inFlight.current = true; adapter.begin("metadata"); },
      onConfirmed: () => { adapter.confirmMetadata(submitted); inFlight.current = false; },
      onFailure: (unknown) => { adapter.fail("metadata", unknown); inFlight.current = false; },
      navigate: (target) => { if (navigate("save-redirect")) router.push(target); },
    });
  }

  function update(field: keyof NeighborhoodDraft, value: string) {
    const next = { ...draft.current, [field]: value };
    draft.current = next;
    adapter.update(next);
    if (field === "name") setName(value);
    else if (field === "slug") setSlug(value);
    else setDescription(value);
  }

  function transition(action: "approve" | "hide" | "restore") {
    if (inFlight.current || !protection.ready || !adapter.canStart()) return;
    void mutation.transition(action, {
      onStart: () => { inFlight.current = true; adapter.begin("lifecycle"); },
      onConfirmed: () => { adapter.confirmLifecycle(); },
      onFailure: (unknown) => { adapter.fail("lifecycle", unknown); },
    }).finally(() => { inFlight.current = false; });
  }

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <h1 className="text-3xl font-bold">Edit Neighborhood</h1>
      <a className="civic-action-utility" href={`/${citySlug}/panoramas/neighborhood/${neighborhood.id}`}>Manage panoramas</a>
      {mutation.error && <p role="alert">{mutation.error}</p>}
      <CivicLifecycleControls {...mutation} busy={mutation.busy || protection.saving} unconfirmed={mutation.unconfirmed || protection.unconfirmed || protection.abandoned} transition={transition} />

      <div className="space-y-8">
        <fieldset disabled={!protection.ready || protection.saving || protection.unconfirmed || protection.abandoned} className="space-y-8">
        <input
          className="border p-2 w-full"
          placeholder="Name"
          value={name}
          onChange={(e) => update("name", e.target.value)}
        />

        <input
          className="border p-2 w-full"
          placeholder="Slug"
          value={slug}
          onChange={(e) => update("slug", e.target.value)}
        />

        <textarea
          className="border p-2 w-full"
          placeholder="Description"
          value={description}
          onChange={(e) => update("description", e.target.value)}
        />
        </fieldset>

        <div className="civic-action-bar">
          {mutation.actions?.canEdit && <button
            onClick={handleSave}
            disabled={mutation.busy || mutation.unconfirmed || !protection.ready || protection.saving || protection.unconfirmed || protection.abandoned}
            className="civic-action-primary"
          >
            Save Metadata
          </button>}
          <button
            onClick={() => { if (navigate("cancel")) router.push(`/${citySlug}/neighborhoods`); }}
            className="civic-action-navigation"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
