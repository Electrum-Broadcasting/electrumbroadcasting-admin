"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase/client";

import RelationshipSelector from "@/components/relationships/RelationshipSelector";
import { saveCivicRelationships, type CivicRelationship } from "@/lib/admin/civicObjectClient";
import { useCivicEdit } from "@/hooks/useCivicObjectMutation";
import CivicLifecycleControls from "@/components/admin/CivicLifecycleControls";
import { ArtifactsProtectionBoundary, useArtifactNavigation, useArtifactProtection } from "@/components/admin/protection/ArtifactsProtection";
import { artifactMediaKey, artifactMetadataKey, artifactRelationshipsKey, artifactSubmittedMetadataKey, type ArtifactMediaDraft, type ArtifactMetadataDraft } from "@/lib/protection/artifactsAdapter";

export default function EditArtifactPage({
  params,
}: {
  params: { citySlug: string; artifactSlug: string };
}) {
  return <ArtifactsProtectionBoundary><EditArtifactForm params={params} /></ArtifactsProtectionBoundary>;
}

function EditArtifactForm({ params }: { params: { citySlug: string; artifactSlug: string } }) {
  const { citySlug, artifactSlug } = params;
  const router = useRouter();
  const protection = useArtifactProtection(`artifacts:${citySlug}:edit:${artifactSlug}`);
  const { adapter, initialize } = protection;
  const navigate = useArtifactNavigation();
  const inFlight = useRef(false);
  const metadataDraft = useRef<ArtifactMetadataDraft | null>(null);
  const mediaDraft = useRef<ArtifactMediaDraft | null>(null);

  const [supabase] = useState(createBrowserClient);

  const [loading, setLoading] = useState(true);
  const [cityId, setCityId] = useState<string | null>(null);
  const [artifactId, setArtifactId] = useState<string | null>(null);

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

  const [relationshipsLoaded, setRelationshipsLoaded] = useState(false);
  const [relationshipsError, setRelationshipsError] = useState<string | null>(null);

  // Relationships
  const [events, setEvents] = useState<any[]>([]);
  const [entities, setEntities] = useState<any[]>([]);
  const [stories, setStories] = useState<any[]>([]);
  const [selectedRelationships, setSelectedRelationships] = useState<CivicRelationship[]>([]);
  const mutation = useCivicEdit("artifact", artifactId, citySlug, "artifacts");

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

      // Load artifact
      const { data: artifact } = await supabase
        .from("civic_artifacts")
        .select("*")
        .eq("slug", artifactSlug)
        .eq("city_id", city.id)
        .single();

      if (!artifact) {
        setLoading(false);
        return;
      }

      setArtifactId(artifact.id);

      // Populate fields
      setTitle(artifact.title);
      setSlug(artifact.slug);
      setDescription(artifact.description || "");
      setArtifactType(artifact.artifact_type || "");

      setHeroImageUrl(artifact.hero_image_url || "");
      setHero360Url(artifact.hero_360_url || "");
      setMediaUrls(artifact.media_urls || []);

      setYear(artifact.year ?? null);
      setTags((artifact.tags || []).join(", "));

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

      // Load unified relationships
      const { data: unified, error: relationshipError } = await supabase
        .from("civic_relationships").select("*").eq("from_type", "artifact").eq("from_id", artifact.id);
      if (relationshipError) {
        console.error("Failed to load Artifact relationships:", relationshipError);
        setRelationshipsError("Unable to load relationships. Relationship changes are disabled.");
      } else {
        setSelectedRelationships(unified || []);
        setRelationshipsLoaded(true);
      }

      setLoading(false);
    }

    load();
  }, [citySlug, artifactSlug, supabase]);

  useEffect(() => {
    if (loading || !artifactId) return;
    if (!adapter.isInitialized("metadata")) {
      metadataDraft.current = { title, slug, description, artifactType, year, yearBadInput: false, tags };
      mediaDraft.current = { heroImageUrl, hero360Url, mediaUrls };
      initialize("metadata", artifactMetadataKey(metadataDraft.current));
      initialize("media", artifactMediaKey(mediaDraft.current));
    }
    if (relationshipsLoaded && !adapter.isInitialized("relationships")) {
      initialize("relationships", artifactRelationshipsKey(selectedRelationships));
    }
  }, [loading, artifactId, relationshipsLoaded, adapter, initialize, title, slug, description,
    artifactType, year, tags, heroImageUrl, hero360Url, mediaUrls, selectedRelationships]);

  function updateMetadata(patch: Partial<ArtifactMetadataDraft>) {
    if (!metadataDraft.current) throw new Error("Artifact metadata baseline is not loaded.");
    metadataDraft.current = { ...metadataDraft.current, ...patch };
    adapter.update("metadata", artifactMetadataKey(metadataDraft.current));
  }

  function updateMedia(patch: Partial<ArtifactMediaDraft>) {
    if (!mediaDraft.current) throw new Error("Artifact media baseline is not loaded.");
    mediaDraft.current = { ...mediaDraft.current, ...patch };
    adapter.update("media", artifactMediaKey(mediaDraft.current));
  }

  if (loading) return <div className="p-6">Loading…</div>;
  if (!artifactId) return <div className="p-6">Artifact not found</div>;

  async function handleSave() {
    if (inFlight.current || !protection.ready || !adapter.canStart() || !metadataDraft.current || !mediaDraft.current) return;
    const metadata = artifactSubmittedMetadataKey(metadataDraft.current);
    const media = artifactMediaKey(mediaDraft.current);
    try {
      await mutation.save({
        title, slug, description, artifact_type: artifactType, hero_image_url: heroImageUrl,
        hero_360_url: hero360Url, media_urls: mediaUrls, year,
        tags: tags ? tags.split(",").map((t) => t.trim()) : [],
      }, `/${citySlug}/artifacts/${encodeURIComponent(slug)}`, {
        onStart: () => { inFlight.current = true; adapter.begin("metadata"); adapter.begin("media"); },
        onConfirmed: () => { adapter.confirmDraft("metadata", metadata); adapter.confirmDraft("media", media); },
        onFailure: (unknown) => { adapter.fail("metadata", unknown); adapter.fail("media", unknown); },
        navigate: (target) => { if (navigate("save-redirect")) router.push(target); },
      });
    } finally { inFlight.current = false; }
  }

  async function handleRelationships() {
    const id = artifactId;
    if (!id || !relationshipsLoaded || inFlight.current || !protection.ready || !adapter.canStart()) return;
    const submitted = artifactRelationshipsKey(selectedRelationships);
    inFlight.current = true;
    try {
      await mutation.saveLinks(async () => {
        adapter.begin("relationships");
        try {
          await saveCivicRelationships(supabase, "artifact", id, selectedRelationships);
          adapter.confirmDraft("relationships", submitted);
        } catch (error) {
          adapter.fail("relationships", true);
          throw error;
        }
      });
    } finally { inFlight.current = false; }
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
      <h1 className="text-3xl font-bold">Edit Artifact</h1>
      <a className="civic-action-utility" href={`/${citySlug}/panoramas/artifact/${artifactId}`}>Manage panoramas</a>
      {mutation.error && <p role="alert">{protection.unconfirmedRelationships
        ? "Relationship replacement is unconfirmed. Verify the record and reload before retrying."
        : mutation.error}</p>}
      {protection.unconfirmed && <p role="alert">An operation may have completed. Verify the Artifact and reload before retrying.</p>}
      {relationshipsError && <p role="alert">{relationshipsError}</p>}
      {mutation.message && <p role="status">{mutation.message}</p>}
      <p>Metadata and relationships are saved separately.</p>
      <CivicLifecycleControls {...mutation} busy={mutation.busy || protection.saving} unconfirmed={mutation.unconfirmed || protection.unconfirmed || protection.abandoned} transition={transition} />

      <div className="space-y-8">
        <fieldset disabled={!protection.ready || protection.saving || protection.unconfirmed || protection.abandoned} className="space-y-8">

        {/* Basics */}
        <input
          className="border p-2 w-full"
          value={title}
          onChange={(e) => { updateMetadata({ title: e.target.value }); setTitle(e.target.value); }}
        />

        <input
          className="border p-2 w-full"
          value={slug}
          onChange={(e) => { updateMetadata({ slug: e.target.value }); setSlug(e.target.value); }}
        />

        <textarea
          className="border p-2 w-full"
          value={description}
          onChange={(e) => { updateMetadata({ description: e.target.value }); setDescription(e.target.value); }}
        />

        <input
          className="border p-2 w-full"
          value={artifactType}
          onChange={(e) => { updateMetadata({ artifactType: e.target.value }); setArtifactType(e.target.value); }}
        />

        {/* Media */}
        <input
          className="border p-2 w-full"
          value={heroImageUrl}
          onChange={(e) => { updateMedia({ heroImageUrl: e.target.value }); setHeroImageUrl(e.target.value); }}
        />

        <input
          className="border p-2 w-full"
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
          value={tags}
          onChange={(e) => { updateMetadata({ tags: e.target.value }); setTags(e.target.value); }}
        />

        {/* Relationships */}
        {relationshipsLoaded && <fieldset disabled={mutation.busy || mutation.unconfirmed || !mutation.actions?.canEdit}><RelationshipSelector
          fromType="artifact"
          fromId={artifactId}
          availableTargets={[
            { type: "event", label: "Events", items: events },
            { type: "entity", label: "Entities", items: entities },
            { type: "story", label: "Stories", items: stories },
          ]}
          initialRelationships={selectedRelationships}
          onChange={(value) => { adapter.update("relationships", artifactRelationshipsKey(value)); setSelectedRelationships(value); }}
        /></fieldset>}
        </fieldset>

        {/* Actions */}
        <div className="civic-action-bar">
          {mutation.actions?.canEdit && <button
            onClick={handleSave}
            disabled={mutation.busy || mutation.unconfirmed || !protection.ready || protection.saving || protection.unconfirmed || protection.abandoned}
            className="civic-action-primary"
          >
            Save Metadata
          </button>}
          {mutation.actions?.canEdit && relationshipsLoaded && <button
            onClick={handleRelationships}
            disabled={mutation.busy || mutation.unconfirmed || !protection.ready || protection.saving || protection.unconfirmed || protection.abandoned}
            className="civic-action-secondary"
          >Save Relationships</button>}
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
