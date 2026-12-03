"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createBrowserClient } from "@/lib/supabase/client";
import { useCivicCreate } from "@/hooks/useCivicObjectMutation";
import { NeighborhoodsProtectionBoundary, useNeighborhoodNavigation, useNeighborhoodProtection } from "@/components/admin/protection/NeighborhoodsProtection";
import type { NeighborhoodDraft } from "@/lib/protection/neighborhoodsAdapter";

export default function CreateNeighborhoodPage({ params }: { params: { citySlug: string } }) {
  return <NeighborhoodsProtectionBoundary><CreateNeighborhoodForm params={params} /></NeighborhoodsProtectionBoundary>;
}

function CreateNeighborhoodForm({ params }: { params: { citySlug: string } }) {
  const { citySlug } = params;
  const router = useRouter();
  const protection = useNeighborhoodProtection(`neighborhoods:${citySlug}:create`);
  const { adapter, initialize } = protection;
  const navigate = useNeighborhoodNavigation();
  const inFlight = useRef(false);

  const [supabase] = useState(createBrowserClient);
  const mutation = useCivicCreate("neighborhood", citySlug, "neighborhoods");

  const [loading, setLoading] = useState(true);
  const [cityId, setCityId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const draft = useRef<NeighborhoodDraft>({ name: "", slug: "", description: "" });

  useEffect(() => {
    initialize({ name: "", slug: "", description: "" });
  }, [initialize]);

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

      setCityId(city.id);
      setLoading(false);
    }

    load();
  }, [citySlug, supabase]);

  async function handleCreate() {
    if (!cityId || inFlight.current || !protection.ready || !adapter.canStart()) return;
    const submitted = { ...draft.current };
    await mutation.create({ name, ...(slug.trim() ? { slug } : {}), description }, undefined, undefined, {
      onStart: () => { inFlight.current = true; adapter.begin("metadata"); },
      onConfirmed: () => { adapter.confirmMetadata(submitted); },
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

  if (loading) return <div className="p-6">Loading…</div>;

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <h1 className="text-3xl font-bold">Create Neighborhood</h1>
      {mutation.error && <p role="alert">{mutation.error}</p>}
      <p className="civic-create-intro">Neighborhoods are created pending and unpublished.</p>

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
          <button
            onClick={handleCreate}
            disabled={mutation.busy || mutation.unconfirmed || !cityId || !protection.ready || protection.saving || protection.unconfirmed || protection.abandoned}
            className="civic-action-primary"
          >
            Create Neighborhood
          </button>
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
