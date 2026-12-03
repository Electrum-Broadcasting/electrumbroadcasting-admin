"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useLoadEra } from "@/hooks/useLoadEra";
import { useCivicEdit } from "@/hooks/useCivicObjectMutation";
import CivicLifecycleControls from "@/components/admin/CivicLifecycleControls";
import { ErasProtectionBoundary, useEraNavigation, useEraProtection } from "@/components/admin/protection/ErasProtection";
import type { EraDraft } from "@/lib/protection/erasAdapter";

interface EditEraPageProps {
  params: {
    citySlug: string;
    eraSlug: string;
  };
}

export default function EditEraPage({ params }: EditEraPageProps) {
  return <ErasProtectionBoundary><EditEraForm params={params} /></ErasProtectionBoundary>;
}

function EditEraForm({ params }: EditEraPageProps) {
  const { citySlug, eraSlug } = params;
  const router = useRouter();
  const protection = useEraProtection(`eras:${citySlug}:edit:${eraSlug}`);
  const { adapter, initialize } = protection;
  const navigate = useEraNavigation();
  const inFlight = useRef(false);
  const draft = useRef<EraDraft>({
    name: "", slug: "", description: "", startYear: null, endYear: null,
    startYearBadInput: false, endYearBadInput: false,
  });

  const {
    loading,
    era,

    name,
    setName,
    slug,
    setSlug,
    startYear,
    setStartYear,
    endYear,
    setEndYear,
    description,
    setDescription,
  } = useLoadEra(citySlug, eraSlug);
  const mutation = useCivicEdit("era", era?.id ?? null, citySlug, "eras");

  useEffect(() => {
    if (!era) return;
    const initial: EraDraft = {
      name: era.name ?? "", slug: era.slug ?? "", description: era.description ?? "",
      startYear: era.start_year ?? null, endYear: era.end_year ?? null,
      startYearBadInput: false, endYearBadInput: false,
    };
    draft.current = initial;
    initialize(initial);
  }, [era, initialize]);

  if (loading) return <div className="p-6">Loading…</div>;
  if (!era) return <div className="p-6">Era not found</div>;

  async function handleSave() {
    if (inFlight.current || !protection.ready || !adapter.canStart()) return;
    const submitted = { ...draft.current };
    await mutation.save({ name, slug, start_year: startYear, end_year: endYear, description }, undefined, {
      onStart: () => { inFlight.current = true; adapter.begin("metadata"); },
      onConfirmed: () => { adapter.confirmMetadata(submitted); inFlight.current = false; },
      onFailure: (unknown) => { adapter.fail("metadata", unknown); inFlight.current = false; },
      navigate: (target) => { if (navigate("save-redirect")) router.push(target); },
    });
  }

  function update(patch: Partial<EraDraft>) {
    const next = { ...draft.current, ...patch };
    draft.current = next;
    adapter.update(next);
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
      <h1 className="text-3xl font-bold">Edit Era</h1>
      {mutation.error && <p role="alert">{mutation.error}</p>}
      <CivicLifecycleControls {...mutation} busy={mutation.busy || protection.saving} unconfirmed={mutation.unconfirmed || protection.unconfirmed || protection.abandoned} transition={transition} />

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
          {mutation.actions?.canEdit && <button
            onClick={handleSave}
            disabled={mutation.busy || mutation.unconfirmed || !protection.ready || protection.saving || protection.unconfirmed || protection.abandoned}
            className="civic-action-primary"
          >
            Save Metadata
          </button>}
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
