"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createBrowserClient } from "@/lib/supabase/client";

import RelationshipSelector from "@/components/relationships/RelationshipSelector";
import { saveCivicRelationships, type CivicRelationship } from "@/lib/admin/civicObjectClient";
import { useCivicCreate } from "@/hooks/useCivicObjectMutation";
import { ArtifactsProtectionBoundary, useArtifactNavigation, useArtifactProtection } from "@/components/admin/protection/ArtifactsProtection";
import { artifactMediaKey, artifactMetadataKey, artifactRelationshipsKey, artifactSubmittedMetadataKey, type ArtifactMediaDraft, type ArtifactMetadataDraft } from "@/lib/protection/artifactsAdapter";

interface CreateArtifactPageProps {
  params: {
    citySlug: string;
  };
}

export default function CreateArtifactPage({ params }: CreateArtifactPageProps) {
  return <ArtifactsProtectionBoundary><CreateArtifactForm params={params} /></ArtifactsProtectionBoundary>;
}

function CreateArtifactForm({ params }: CreateArtifactPageProps) {
  const { citySlug } = params;
  const router = useRouter();
  const protection = useArtifactProtection(`artifacts:${citySlug}:create`);
  const { adapter, initialize } = protection;
  const navigate = useArtifactNavigation();
  const inFlight = useRef(false);

  const [supabase] = useState(createBrowserClient);
  const mutation = useCivicCreate("artifact", citySlug, "artifacts");

  const [loading, setLoading] = useState(true);
  const [cityId, setCityId] = useState<string | null>(null);

  // Basics
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [artifactType, setArtifactType] = useState("");

  // Media
  const [heroImageUrl, setHeroImageUrl] = useState("");
  const [hero360Url, setHero360Url] = useState("");
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);

  // Metadata
  const [year, setYear] = useState<number | null>(null);
  const [tags, setTags] = useState("");
  const metadataDraft = useRef<ArtifactMetadataDraft>({
    title: "", slug: "", description: "", artifactType: "", year: null, yearBadInput: false, tags: "",
  });
  const mediaDraft = useRef<ArtifactMediaDraft>({ heroImageUrl: "", hero360Url: "", mediaUrls: [] });

  // Relationship targets
  const [events, setEvents] = useState<any[]>([]);
  const [entities, setEntities] = useState<any[]>([]);
  const [stories, setStories] = useState<any[]>([]);

  // Unified relationships
  const [selectedRelationships, setSelectedRelationships] = useState<CivicRelationship[]>([]);

  useEffect(() => {
    initialize("metadata", artifactMetadataKey(metadataDraft.current));
    initialize("media", artifactMediaKey(mediaDraft.current));
    initialize("relationships", artifactRelationshipsKey([]));
  }, [initialize]);

  function updateMetadata(patch: Partial<ArtifactMetadataDraft>) {
    metadataDraft.current = { ...metadataDraft.current, ...patch };
    adapter.update("metadata", artifactMetadataKey(metadataDraft.current));
  }

  function updateMedia(patch: Partial<ArtifactMediaDraft>) {
    mediaDraft.current = { ...mediaDraft.current, ...patch };
    adapter.update("media", artifactMediaKey(mediaDraft.current));
  }

  useEffect(() => {
    async function load() {
      // Load city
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

      // Load relationship targets
      const { data: eventList } = await supabase
        .from("civic_events")
        .select("id, name")
        .eq("city_id", city.id)
        .order("name");

      setEvents(eventList || []);

      const { data: entityList } = await supabase
        .from("civic_entities")
        .select("id, name")
        .eq("city_id", city.id)
        .order("name");

      setEntities(entityList || []);

      const { data: storyList } = await supabase
        .from("civic_stories")
        .select("id, title")
        .eq("city_id", city.id)
        .order("title");

      setStories(storyList || []);

      setLoading(false);
    }

    load();
  }, [citySlug, supabase]);

  async function handleCreate() {
    if (!cityId || inFlight.current || !protection.ready || !adapter.canStart()) return;
    const metadata = artifactSubmittedMetadataKey(metadataDraft.current);
    const media = artifactMediaKey(mediaDraft.current);
    const relationships = artifactRelationshipsKey(selectedRelationships);
    let recordConfirmed = false;
    let completed = false;
    try {
      await mutation.create({
        title, ...(slug.trim() ? { slug } : {}), description, artifact_type: artifactType,
        hero_image_url: heroImageUrl, hero_360_url: hero360Url, media_urls: mediaUrls,
        year, tags: tags ? tags.split(",").map((t) => t.trim()) : [],
      }, async (id) => {
        adapter.confirmDraft("metadata", metadata);
        adapter.confirmDraft("media", media);
        recordConfirmed = true;
        if (mutation.createdId || selectedRelationships.length) {
          adapter.begin("relationships");
          try {
            await saveCivicRelationships(supabase, "artifact", id, selectedRelationships);
            adapter.confirmDraft("relationships", relationships);
          } catch (error) {
            adapter.fail("relationships", true);
            throw error;
          }
        }
      }, slug.trim() ? `/${citySlug}/artifacts/${encodeURIComponent(slug)}/edit` : undefined, {
        onStart: () => { inFlight.current = true; adapter.begin("metadata"); adapter.begin("media"); },
        onConfirmed: () => { completed = true; },
        onFailure: (unknown) => {
          if (!recordConfirmed) {
            adapter.fail("metadata", unknown);
            adapter.fail("media", unknown);
          }
        },
        navigate: (target) => { if (navigate("save-redirect")) router.push(target); },
      });
    } finally {
      if (!completed) inFlight.current = false;
    }
  }

  if (loading) return <div className="p-6">Loading…</div>;

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <h1 className="text-3xl font-bold">Create Artifact</h1>
      {mutation.error && <p role="alert">{protection.unconfirmedRelationships
        ? `Artifact created${mutation.createdId ? ` (ID: ${mutation.createdId})` : ""}, but relationship replacement is unconfirmed. Verify the record before retrying.`
        : mutation.error}</p>}
      {protection.unconfirmed && <p role="alert">An operation may have completed. Verify the Artifact before retrying. If it exists, open its edit page instead of creating it again.</p>}
      <p className="civic-create-intro">Artifacts are created pending and unpublished.</p>
      {mutation.createdId && <p>Metadata and media were saved. Verify any unconfirmed relationship outcome before retrying.</p>}

      <div className="space-y-8">
        <fieldset disabled={!!mutation.createdId || mutation.busy || mutation.unconfirmed || !protection.ready || protection.saving || protection.unconfirmed || protection.abandoned} className="space-y-8">

        {/* Basics */}
        <input
          className="border p-2 w-full"
          placeholder="Title"
          value={title}
          onChange={(e) => { updateMetadata({ title: e.target.value }); setTitle(e.target.value); }}
        />

        <input
          className="border p-2 w-full"
          placeholder="Slug"
          value={slug}
          onChange={(e) => { updateMetadata({ slug: e.target.value }); setSlug(e.target.value); }}
        />

        <textarea
          className="border p-2 w-full"
          placeholder="Description"
          value={description}
          onChange={(e) => { updateMetadata({ description: e.target.value }); setDescription(e.target.value); }}
        />

        <input
          className="border p-2 w-full"
          placeholder="Artifact Type"
          value={artifactType}
          onChange={(e) => { updateMetadata({ artifactType: e.target.value }); setArtifactType(e.target.value); }}
        />

        {/* Media */}
        <input
          className="border p-2 w-full"
          placeholder="Hero Image URL"
          value={heroImageUrl}
          onChange={(e) => { updateMedia({ heroImageUrl: e.target.value }); setHeroImageUrl(e.target.value); }}
        />

        <input
          className="border p-2 w-full"
          placeholder="Hero 360° URL"
          value={hero360Url}
          onChange={(e) => { updateMedia({ hero360Url: e.target.value }); setHero360Url(e.target.value); }}
        />

        {/* Media URLs array */}
        <div className="space-y-2">
          <label className="font-semibold">Additional Media URLs</label>

          {mediaUrls.map((url, idx) => (
            <div key={idx} className="flex gap-2">
              <input
                className="border p-2 w-full"
                value={url}
                onChange={(e) => {
                  const updated = [...mediaUrls];
                  updated[idx] = e.target.value;
                  updateMedia({ mediaUrls: updated });
                  setMediaUrls(updated);
                }}
              />
              <button
                className="bg-red-600 text-white px-3 rounded"
                onClick={() => {
                  const updated = mediaUrls.filter((_, i) => i !== idx);
                  updateMedia({ mediaUrls: updated });
                  setMediaUrls(updated);
                }}
              >
                X
              </button>
            </div>
          ))}

          <button
            className="bg-gray-300 px-3 py-1 rounded"
            onClick={() => { const updated = [...mediaUrls, ""]; updateMedia({ mediaUrls: updated }); setMediaUrls(updated); }}
          >
            Add Media URL
          </button>
        </div>

        {/* Metadata */}
        <input
          className="border p-2 w-full"
          placeholder="Year"
          type="number"
          value={year ?? ""}
          onChange={(e) => {
            const value = e.target.value === "" ? null : Number(e.target.value);
            updateMetadata({ year: value, yearBadInput: e.target.validity.badInput });
            setYear(value);
          }}
        />

        <input
          className="border p-2 w-full"
          placeholder="Tags (comma separated)"
          value={tags}
          onChange={(e) => { updateMetadata({ tags: e.target.value }); setTags(e.target.value); }}
        />

        </fieldset>
        {/* Relationships */}
        <fieldset disabled={mutation.busy || mutation.unconfirmed || !protection.ready || protection.saving || protection.unconfirmed || protection.abandoned}><RelationshipSelector
          fromType="artifact"
          fromId={null}
          availableTargets={[
            { type: "event", label: "Events", items: events },
            { type: "entity", label: "Entities", items: entities },
            { type: "story", label: "Stories", items: stories },
          ]}
          initialRelationships={[]}
          onChange={(value) => { adapter.update("relationships", artifactRelationshipsKey(value)); setSelectedRelationships(value); }}
        /></fieldset>

        {/* Actions */}
        <div className="civic-action-bar">
          <button
            onClick={handleCreate}
            disabled={mutation.busy || mutation.unconfirmed || !cityId || !protection.ready || protection.saving || protection.unconfirmed || protection.abandoned}
            className="civic-action-primary"
          >
            {mutation.busy ? "Saving…" : protection.unconfirmed ? "Verify Before Retry" : mutation.createdId ? "Retry Relationships" : "Create Artifact"}
          </button>
          <button
            onClick={() => { if (navigate("cancel")) router.push(`/${citySlug}/artifacts`); }}
            className="civic-action-navigation"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
