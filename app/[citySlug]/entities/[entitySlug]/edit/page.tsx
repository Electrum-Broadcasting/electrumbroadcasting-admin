"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase/client";

import RelationshipSelector from "@/components/relationships/RelationshipSelector";
import CivicLifecycleControls from "@/components/admin/CivicLifecycleControls";
import { entityRequest, EntityRequestError, readEntityActions, readEntityMutation, saveEntityRelationships, type EntityActions, type EntityRelationship } from "@/lib/entities/entityClient";

import EntityThumbnailUpload from "@/components/entities/EntityThumbnailUpload";
import EntityHeroImageUpload from "@/components/entities/EntityHeroImageUpload";
import EntityHero360Upload from "@/components/entities/EntityHero360Upload";
import EntityMediaUpload from "@/components/entities/EntityMediaUpload";
import { EntitiesProtectionBoundary, useEntityNavigation, useEntityProtection } from "@/components/admin/protection/EntitiesProtection";
import { entityMetadataKey, entitySubmittedMetadataKey, entityMediaKey, entityRelationshipsKey, type EntityMetadataDraft, type EntityMediaDraft } from "@/lib/protection/entitiesAdapter";

export default function EditEntityPage({
  params,
}: {
  params: { citySlug: string; entitySlug: string };
}) {
  return <EntitiesProtectionBoundary><EditEntityForm params={params} /></EntitiesProtectionBoundary>;
}

function EditEntityForm({ params }: { params: { citySlug: string; entitySlug: string } }) {
  const { citySlug, entitySlug } = params;
  const router = useRouter();
  const protection = useEntityProtection(`entities:${citySlug}:edit:${entitySlug}`);
  const { adapter, initialize } = protection;
  const navigate = useEntityNavigation();
  const inFlight = useRef(false);
  const metadataDraft = useRef<EntityMetadataDraft | null>(null);
  const mediaDraft = useRef<EntityMediaDraft | null>(null);

  const [supabase] = useState(createBrowserClient);

  const [loading, setLoading] = useState(true);
  const [cityId, setCityId] = useState<string | null>(null);
  const [entityId, setEntityId] = useState<string | null>(null);

  // Basics
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [entityType, setEntityType] = useState("");
  const [roles, setRoles] = useState("");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");

  // Media
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [heroImageUrl, setHeroImageUrl] = useState("");
  const [hero360Url, setHero360Url] = useState("");
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);

  // Metadata
  const [birthYear, setBirthYear] = useState<number | null>(null);
  const [deathYear, setDeathYear] = useState<number | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [tags, setTags] = useState("");
  const [eraId, setEraId] = useState<string>("");
  const [actions, setActions] = useState<EntityActions | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [relationshipsLoaded, setRelationshipsLoaded] = useState(false);

  // Relationship targets
  const [events, setEvents] = useState<any[]>([]);
  const [artifacts, setArtifacts] = useState<any[]>([]);
  const [stories, setStories] = useState<any[]>([]);
  const [eras, setEras] = useState<any[]>([]);

  // Unified relationships
  const [selectedRelationships, setSelectedRelationships] = useState<EntityRelationship[]>([]);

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

      // Load entity
      const { data: entity } = await supabase
        .from("civic_entities")
        .select("*")
        .eq("slug", entitySlug)
        .eq("city_id", city.id)
        .single();

      if (!entity) {
        setLoading(false);
        return;
      }

      setEntityId(entity.id);

      // Populate fields
      setName(entity.name);
      setSlug(entity.slug);
      setEntityType(entity.entity_type || "");
      setRoles(entity.roles || "");
      setSummary(entity.summary || "");
      setDescription(entity.description || "");

      setThumbnailUrl(entity.thumbnail_url || "");
      setHeroImageUrl(entity.hero_image_url || "");
      setHero360Url(entity.hero_360_url || "");
      setMediaUrls(entity.media_urls || []);

      setBirthYear(entity.birth_year);
      setDeathYear(entity.death_year);
      setYear(entity.year);
      setTags((entity.tags || []).join(", "));
      setEraId(entity.era_id || "");
      try {
        setActions(readEntityActions(await entityRequest(`/api/admin/civic-entities/${entity.id}`)));
      } catch (error) {
        console.error("Failed to load Entity permissions:", error);
        setError(error instanceof Error ? error.message : "Unable to load Entity permissions.");
      }

      // Load relationship targets
      const [eventList, artifactList, storyList, eraList] = await Promise.all([
        supabase.from("civic_events").select("id, name").eq("city_id", city.id).order("name"),
        supabase.from("civic_artifacts").select("id, title").eq("city_id", city.id).order("title"),
        supabase.from("civic_stories").select("id, title").eq("city_id", city.id).order("title"),
        supabase.from("civic_eras").select("id, name").eq("city_id", city.id).order("name"),
      ]);

      setEvents(eventList.data || []);
      setArtifacts(artifactList.data || []);
      setStories(storyList.data || []);
      setEras(eraList.data || []);

      // Load unified relationships
      const { data: rels, error: relationshipsError } = await supabase
        .from("civic_relationships")
        .select("*")
        .eq("from_type", "entity")
        .eq("from_id", entity.id);

      if (relationshipsError) {
        console.error("Failed to load Entity relationships:", relationshipsError);
        setError("Unable to load relationships. Relationship changes are disabled.");
      } else {
        setSelectedRelationships(rels || []);
        setRelationshipsLoaded(true);
      }

      setLoading(false);
    }

    load();
  }, [citySlug, entitySlug, supabase]);

  useEffect(() => {
    if (loading || !entityId) return;
    if (!adapter.isInitialized("metadata")) {
      metadataDraft.current = { name, slug, entityType, roles, summary, description, birthYear, deathYear, year,
        birthBadInput: false, deathBadInput: false, yearRaw: null, tags, eraId };
      mediaDraft.current = { thumbnailUrl, heroImageUrl, hero360Url, mediaUrls };
      initialize("metadata", entityMetadataKey(metadataDraft.current));
      initialize("media", entityMediaKey(mediaDraft.current));
    }
    if (relationshipsLoaded && !adapter.isInitialized("relationships")) {
      initialize("relationships", entityRelationshipsKey(selectedRelationships));
    }
  }, [loading, entityId, relationshipsLoaded, adapter, initialize, name, slug, entityType, roles, summary, description,
    birthYear, deathYear, year, tags, eraId, thumbnailUrl, heroImageUrl, hero360Url, mediaUrls, selectedRelationships]);

  function updateMetadata(patch: Partial<EntityMetadataDraft>) {
    if (!metadataDraft.current) throw new Error("Entity metadata baseline is not loaded.");
    metadataDraft.current = { ...metadataDraft.current, ...patch };
    adapter.update("metadata", entityMetadataKey(metadataDraft.current));
  }
  function updateMedia(patch: Partial<EntityMediaDraft>) {
    if (!mediaDraft.current) throw new Error("Entity media baseline is not loaded.");
    mediaDraft.current = { ...mediaDraft.current, ...patch };
    adapter.update("media", entityMediaKey(mediaDraft.current));
  }

  async function handleSave() {
    if (!cityId || !entityId || busy || unconfirmed || inFlight.current || !protection.ready || !adapter.canStart() || !metadataDraft.current || !mediaDraft.current) return;
    const metadata = entitySubmittedMetadataKey(metadataDraft.current);
    const media = entityMediaKey(mediaDraft.current);
    inFlight.current = true;
    adapter.begin("metadata");
    adapter.begin("media");
    setBusy(true);
    setError(null);
    try {
      const body = await entityRequest(`/api/admin/civic-entities/${entityId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name, slug, entity_type: entityType, roles, summary, description,
          thumbnail_url: thumbnailUrl, hero_image_url: heroImageUrl,
          hero_360_url: hero360Url, media_urls: mediaUrls, birth_year: birthYear,
          death_year: deathYear, year, tags: tags ? tags.split(",").map((t) => t.trim()) : [],
          era_id: eraId || null,
        }),
      });
      const result = readEntityMutation(body);
      if (result.entityId !== entityId) throw new EntityRequestError("Request outcome is unconfirmed. Verify the Entity before retrying.", true);
      adapter.confirmDraft("metadata", metadata);
      adapter.confirmDraft("media", media);
    } catch (error) {
      console.error("Entity metadata save failed:", error);
      const uncertain = !(error instanceof EntityRequestError) || error.unconfirmed;
      adapter.fail("metadata", uncertain);
      adapter.fail("media", uncertain);
      setUnconfirmed(uncertain);
      setError(error instanceof Error ? error.message : "Unable to save Entity metadata.");
      return;
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
    if (navigate("save-redirect")) router.push(`/${citySlug}/entities/${slug}`);
  }

  async function handleRelationships() {
    if (!entityId || busy || !relationshipsLoaded || inFlight.current || !protection.ready || !adapter.canStart()) return;
    const submitted = entityRelationshipsKey(selectedRelationships);
    inFlight.current = true;
    adapter.begin("relationships");
    setBusy(true);
    setError(null);
    try {
      await saveEntityRelationships(supabase, entityId, selectedRelationships);
      adapter.confirmDraft("relationships", submitted);
      alert("Relationships saved.");
    } catch (error) {
      console.error("Entity relationship save failed:", error);
      adapter.fail("relationships", true);
      setError("Relationship replacement is unconfirmed. Verify the record and reload before retrying.");
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  }

  async function handleLifecycle(operation: "approve" | "hide" | "restore") {
    if (!entityId || busy || unconfirmed || inFlight.current || !protection.ready || !adapter.canStart()) return;
    const prompts = {
      approve: "Approve and publish this Entity?",
      hide: "Hide this Entity?",
      restore: "Restore this Entity to pending and unpublished?",
    };
    if (!confirm(prompts[operation])) return;
    inFlight.current = true;
    adapter.begin("lifecycle");
    setBusy(true);
    setError(null);
    let confirmed = false;
    try {
      const body = await entityRequest(`/api/admin/civic-entities/${entityId}/${operation}`, { method: "POST" });
      const result = readEntityMutation(body);
      if (result.entityId !== entityId) throw new EntityRequestError("Request outcome is unconfirmed. Verify the Entity before retrying.", true);
      confirmed = true;
      adapter.confirm("lifecycle");
      setActions(readEntityActions(await entityRequest(`/api/admin/civic-entities/${entityId}`)));
    } catch (error) {
      console.error("Entity lifecycle operation failed:", error);
      setActions(null);
      if (confirmed) {
        setError("Lifecycle action succeeded, but the latest permissions could not be loaded. Reload to continue.");
      } else {
        const uncertain = !(error instanceof EntityRequestError) || error.unconfirmed;
        adapter.fail("lifecycle", uncertain);
        setUnconfirmed(uncertain);
        setError(error instanceof Error ? error.message : "Unable to update Entity lifecycle.");
        if (!uncertain) {
          try {
            setActions(readEntityActions(await entityRequest(`/api/admin/civic-entities/${entityId}`)));
          } catch (refreshError) {
            console.error("Failed to refresh Entity permissions:", refreshError);
            setError("The lifecycle action failed and permissions could not be refreshed. Reload to continue.");
          }
        }
      }
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  }

  if (loading) return <div className="p-6">Loading…</div>;
  if (!entityId) return <div className="p-6">Entity not found</div>;

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <h1 className="text-3xl font-bold">Edit Entity</h1>
      {entityId && <a className="civic-action-utility" href={`/${citySlug}/panoramas/entity/${entityId}`}>Manage panoramas</a>}
      {error && <p role="alert">{error}</p>}
      {protection.unconfirmed && <p role="alert">An operation may have completed. Verify the Entity or stored media before retrying.</p>}
      {protection.unconfirmedUpload && <p role="alert">Verify storage path: {protection.unconfirmedUpload}</p>}
      <p>Metadata and relationships are saved separately.</p>
      <CivicLifecycleControls actions={actions} busy={busy || protection.saving} unconfirmed={unconfirmed || protection.unconfirmed || protection.abandoned} transition={handleLifecycle} error={error} />

      <div className="space-y-8">
        <fieldset disabled={!protection.ready || protection.saving || protection.unconfirmed || protection.abandoned} className="space-y-8">

        {/* Basics */}
        <label className="block text-sm font-medium">Name</label>
        <input className="border p-2 w-full" value={name} onChange={(e) => { updateMetadata({ name: e.target.value }); setName(e.target.value); }} />

        <label className="block text-sm font-medium">Slug</label>
        <input className="border p-2 w-full" value={slug} onChange={(e) => { updateMetadata({ slug: e.target.value }); setSlug(e.target.value); }} />

        <label className="block text-sm font-medium">Entity Type</label>
        <select className="border p-2 w-full" value={entityType} onChange={(e) => { updateMetadata({ entityType: e.target.value }); setEntityType(e.target.value); }}>
          <option value="">Select Entity Type</option>
          <option value="person">Person</option>
          <option value="organization">Organization</option>
          <option value="landmark">Landmark</option>
          <option value="business">Business</option>
          <option value="institution">Institution</option>
          <option value="cultural">Cultural</option>
          <option value="historical">Historical</option>
        </select>

        <label className="block text-sm font-medium">Roles</label>
        <input className="border p-2 w-full" value={roles} onChange={(e) => { updateMetadata({ roles: e.target.value }); setRoles(e.target.value); }} />

        <label className="block text-sm font-medium">Summary</label>
        <textarea className="border p-2 w-full" value={summary} onChange={(e) => { updateMetadata({ summary: e.target.value }); setSummary(e.target.value); }} />

        <label className="block text-sm font-medium">Description</label>
        <textarea className="border p-2 w-full" value={description} onChange={(e) => { updateMetadata({ description: e.target.value }); setDescription(e.target.value); }} />

        {/* Birth/Death */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium">Birth Year</label>
            <input type="number" className="border p-2 w-full" value={birthYear ?? ""} onChange={(e) => { const value = Number(e.target.value); updateMetadata({ birthYear: value, birthBadInput: e.target.validity.badInput }); setBirthYear(value); }} />
          </div>

          <div>
            <label className="block text-sm font-medium">Death Year</label>
            <input type="number" className="border p-2 w-full" value={deathYear ?? ""} onChange={(e) => { const value = Number(e.target.value); updateMetadata({ deathYear: value, deathBadInput: e.target.validity.badInput }); setDeathYear(value); }} />
          </div>
        </div>

        {/* Metadata */}
        <label className="block text-sm font-medium">Year (Timeline)</label>
        <input className="border p-2 w-full" value={year ?? ""} onChange={(e) => { const value = Number(e.target.value); updateMetadata({ year: value, yearRaw: Number.isFinite(value) ? null : e.target.value }); setYear(value); }} />

        <label className="block text-sm font-medium">Tags (comma separated)</label>
        <input className="border p-2 w-full" value={tags} onChange={(e) => { updateMetadata({ tags: e.target.value }); setTags(e.target.value); }} />

        <label className="block text-sm font-medium">Era</label>
        <select className="border p-2 w-full" value={eraId} onChange={(e) => { updateMetadata({ eraId: e.target.value }); setEraId(e.target.value); }}>
          <option value="">Select Era</option>
          {eras.map((era) => (
            <option key={era.id} value={era.id}>{era.name}</option>
          ))}
        </select>

        {/* Media */}
        <EntityThumbnailUpload
          slug={slug}
          citySlug={citySlug}
          thumbnailUrl={thumbnailUrl}
          setThumbnailUrl={(value) => { updateMedia({ thumbnailUrl: value }); setThumbnailUrl(value); }}
          protection={protection.uploadObserver("thumbnail-upload")}
        />

        <EntityHeroImageUpload
          slug={slug}
          citySlug={citySlug}
          heroImageUrl={heroImageUrl}
          setHeroImageUrl={(value) => { updateMedia({ heroImageUrl: value }); setHeroImageUrl(value); }}
          protection={protection.uploadObserver("hero-upload")}
        />

        <EntityHero360Upload
          slug={slug}
          citySlug={citySlug}
          hero360Url={hero360Url}
          setHero360Url={(value) => { updateMedia({ hero360Url: value }); setHero360Url(value); }}
          protection={protection.uploadObserver("hero360-upload")}
        />

        <EntityMediaUpload
          slug={slug}
          citySlug={citySlug}
          mediaUrls={mediaUrls}
          setMediaUrls={(value) => { updateMedia({ mediaUrls: value }); setMediaUrls(value); }}
          protection={protection.uploadObserver("media-upload")}
        />

        {/* Relationships */}
        {relationshipsLoaded && <RelationshipSelector
          fromType="entity"
          fromId={entityId}
          availableTargets={[
            { type: "event", label: "Events", items: events },
            { type: "artifact", label: "Artifacts", items: artifacts },
            { type: "story", label: "Stories", items: stories },
          ]}
          initialRelationships={selectedRelationships}
          onChange={(value) => { adapter.update("relationships", entityRelationshipsKey(value)); setSelectedRelationships(value); }}
        />}
        </fieldset>

        <div className="civic-action-bar">
          {actions?.canEdit && <button
            onClick={handleSave}
            disabled={busy || unconfirmed || !protection.ready || protection.saving || protection.unconfirmed || protection.abandoned}
            className="civic-action-primary"
          >
            Save Metadata
          </button>}
          {actions?.canEdit && relationshipsLoaded && <button
            onClick={handleRelationships}
            disabled={busy || unconfirmed || !protection.ready || protection.saving || protection.unconfirmed || protection.abandoned}
            className="civic-action-secondary"
          >
            Save Relationships
          </button>}
          <button
            onClick={() => { if (navigate("cancel")) router.push(`/${citySlug}/entities/${slug}`); }}
            className="civic-action-navigation"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
