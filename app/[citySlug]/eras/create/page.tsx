"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createBrowserClient } from "@/lib/supabase/client";
import { useCivicCreate } from "@/hooks/useCivicObjectMutation";
import { ErasProtectionBoundary, useEraNavigation, useEraProtection } from "@/components/admin/protection/ErasProtection";
import type { EraDraft } from "@/lib/protection/erasAdapter";

export default function CreateEraPage({ params }: { params: { citySlug: string } }) {
  return <ErasProtectionBoundary><CreateEraForm params={params} /></ErasProtectionBoundary>;
}

function CreateEraForm({ params }: { params: { citySlug: string } }) {
  const { citySlug } = params;
  const router = useRouter();
  const protection = useEraProtection(`eras:${citySlug}:create`);
  const { adapter, initialize } = protection;
  const navigate = useEraNavigation();
  const inFlight = useRef(false);

  const [supabase] = useState(createBrowserClient);
  const mutation = useCivicCreate("era", citySlug, "eras");

  const [loading, setLoading] = useState(true);
  const [cityId, setCityId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [startYear, setStartYear] = useState<number | null>(null);
  const [endYear, setEndYear] = useState<number | null>(null);
  const [description, setDescription] = useState("");
  const draft = useRef<EraDraft>({
    name: "", slug: "", description: "", startYear: null, endYear: null,
    startYearBadInput: false, endYearBadInput: false,
  });

  useEffect(() => {
    initialize({
      name: "", slug: "", description: "", startYear: null, endYear: null,
      startYearBadInput: false, endYearBadInput: false,
    });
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
    await mutation.create({ name, ...(slug.trim() ? { slug } : {}), start_year: startYear, end_year: endYear, description }, undefined, undefined, {
      onStart: () => { inFlight.current = true; adapter.begin("metadata"); },
      onConfirmed: () => { adapter.confirmMetadata(submitted); },
      onFailure: (unknown) => { adapter.fail("metadata", unknown); inFlight.current = false; },
      navigate: (target) => { if (navigate("save-redirect")) router.push(target); },
    });
  }

  function update(patch: Partial<EraDraft>) {
    const next = { ...draft.current, ...patch };
    draft.current = next;
    adapter.update(next);
  }

  if (loading) return <div className="p-6">Loading…</div>;

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <h1 className="text-3xl font-bold">Create Era</h1>
      {mutation.error && <p role="alert">{mutation.error}</p>}
      <p className="civic-create-intro">Eras are created pending and unpublished.</p>

      <div className="space-y-8">
        <fieldset disabled={!protection.ready || protection.saving || protection.unconfirmed || protection.abandoned} className="space-y-8">
        <input
          className="border p-2 w-full"
          placeholder="Name"
          value={name}
          onChange={(e) => { update({ name: e.target.value }); setName(e.target.value); }}
        />

        <input
          className="border p-2 w-full"
          placeholder="Slug"
          value={slug}
          onChange={(e) => { update({ slug: e.target.value }); setSlug(e.target.value); }}
        />

        <input
          className="border p-2 w-full"
          placeholder="Start Year"
          type="number"
          value={startYear ?? ""}
          onChange={(e) => {
            const value = e.target.value === "" ? null : Number(e.target.value);
            update({ startYear: value, startYearBadInput: e.target.validity.badInput });
            setStartYear(value);
          }}
        />

        <input
          className="border p-2 w-full"
          placeholder="End Year"
          type="number"
          value={endYear ?? ""}
          onChange={(e) => {
            const value = e.target.value === "" ? null : Number(e.target.value);
            update({ endYear: value, endYearBadInput: e.target.validity.badInput });
            setEndYear(value);
          }}
        />

        <textarea
          className="border p-2 w-full"
          placeholder="Description"
          value={description}
          onChange={(e) => { update({ description: e.target.value }); setDescription(e.target.value); }}
        />
        </fieldset>

        <div className="civic-action-bar">
          <button
            onClick={handleCreate}
            disabled={mutation.busy || mutation.unconfirmed || !cityId || !protection.ready || protection.saving || protection.unconfirmed || protection.abandoned}
            className="civic-action-primary"
          >
            Create Era
          </button>
          <button
            onClick={() => { if (navigate("cancel")) router.push(`/${citySlug}/eras`); }}
            className="civic-action-navigation"
          >
            Cancel
          </button>
        </div>

      </div>
    </div>
  );
}
