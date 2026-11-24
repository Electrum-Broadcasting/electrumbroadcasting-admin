"use client";

import { useRouter } from "next/navigation";
import { useLoadNeighborhood } from "@/hooks/useLoadNeighborhood";
import { useCivicEdit } from "@/hooks/useCivicObjectMutation";
import CivicLifecycleControls from "@/components/admin/CivicLifecycleControls";

interface EditNeighborhoodPageProps {
  params: {
    citySlug: string;
    neighborhoodSlug: string;
  };
}

export default function EditNeighborhoodPage({ params }: EditNeighborhoodPageProps) {
  const { citySlug, neighborhoodSlug } = params;
  const router = useRouter();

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

  if (loading) return <div className="p-6">Loading…</div>;
  if (!neighborhood) return <div className="p-6">Neighborhood not found</div>;

  async function handleSave() {
    await mutation.save({ name, slug, description });
  }

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <h1 className="text-3xl font-bold">Edit Neighborhood</h1>
      <a className="civic-action-utility" href={`/${citySlug}/panoramas/neighborhood/${neighborhood.id}`}>Manage panoramas</a>
      {mutation.error && <p role="alert">{mutation.error}</p>}
      <CivicLifecycleControls {...mutation} />

      <div className="space-y-8">
        <input
          className="border p-2 w-full"
          placeholder="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <input
          className="border p-2 w-full"
          placeholder="Slug"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
        />

        <textarea
          className="border p-2 w-full"
          placeholder="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <div className="civic-action-bar">
          {mutation.actions?.canEdit && <button
            onClick={handleSave}
            disabled={mutation.busy || mutation.unconfirmed}
            className="civic-action-primary"
          >
            Save Metadata
          </button>}
          <button
            onClick={() => router.push(`/${citySlug}/neighborhoods`)}
            className="civic-action-navigation"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
