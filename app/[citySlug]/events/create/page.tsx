"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createBrowserClient } from "@/lib/supabase/client";

import EventBasicsForm from "@/components/events/EventBasicsForm";
import EventDatesForm from "@/components/events/EventDatesForm";
import EventErasForm from "@/components/events/EventErasForm";
import EventMetadataForm from "@/components/events/EventMetadataForm";
import RelationshipSelector from "@/components/relationships/RelationshipSelector";

import { saveCivicLinks, saveCivicRelationships, type CivicRelationship } from "@/lib/admin/civicObjectClient";
import { useCivicCreate } from "@/hooks/useCivicObjectMutation";
import { EventsProtectionBoundary, useEventNavigation, useEventProtection } from "@/components/admin/protection/EventsProtection";
import { eventEraKey, eventMetadataKey, eventRelationshipsKey, type EventMetadataDraft } from "@/lib/protection/eventsAdapter";

export default function CreateEventPage({ params }: { params: { citySlug: string } }) {
  return <EventsProtectionBoundary><CreateEventForm params={params} /></EventsProtectionBoundary>;
}

function CreateEventForm({ params }: { params: { citySlug: string } }) {
  const { citySlug } = params;
  const router = useRouter();
  const protection = useEventProtection(`events:${citySlug}:create`);
  const { adapter, initialize } = protection;
  const navigate = useEventNavigation();
  const inFlight = useRef(false);

  const [supabase] = useState(createBrowserClient);
  const mutation = useCivicCreate("event", citySlug, "events");

  const [loading, setLoading] = useState(true);
  const [cityId, setCityId] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [eventType, setEventType] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [tags, setTags] = useState("");
  const [thumbnail360Url, setThumbnail360Url] = useState("");
  const metadataDraft = useRef<EventMetadataDraft>({
    name: "", slug: "", eventType: "", description: "", startDate: "", endDate: "", tags: "", thumbnail360Url: "",
    startDateBadInput: false, endDateBadInput: false,
  });

  // Eras
  const [eras, setEras] = useState<any[]>([]);
  const [selectedEraIds, setSelectedEraIds] = useState<string[]>([]);

  // Relationships
  const [entities, setEntities] = useState<any[]>([]);
  const [artifacts, setArtifacts] = useState<any[]>([]);
  const [stories, setStories] = useState<any[]>([]);
  const [selectedRelationships, setSelectedRelationships] = useState<CivicRelationship[]>([]);

  useEffect(() => {
    initialize("metadata", eventMetadataKey(metadataDraft.current));
    initialize("eras", eventEraKey({ selected: [], automatic: [] }));
    initialize("relationships", eventRelationshipsKey([]));
  }, [initialize]);

  function updateMetadata(patch: Partial<EventMetadataDraft>) {
    metadataDraft.current = { ...metadataDraft.current, ...patch };
    adapter.update("metadata", eventMetadataKey(metadataDraft.current));
  }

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

      const { data: eraList } = await supabase
        .from("civic_eras")
        .select("*")
        .eq("city_id", city.id)
        .order("start_year", { ascending: true });

      setEras(eraList || []);

      const { data: entityList } = await supabase
        .from("civic_entities")
        .select("id, name")
        .eq("city_id", city.id)
        .order("name", { ascending: true });

      setEntities(entityList || []);

      const { data: artifactList } = await supabase
        .from("civic_artifacts")
        .select("id, title")
        .eq("city_id", city.id)
        .order("title", { ascending: true });

      setArtifacts(artifactList || []);

      const { data: storyList } = await supabase
        .from("civic_stories")
        .select("id, title")
        .eq("city_id", city.id)
        .order("title", { ascending: true });

      setStories(storyList || []);

      setLoading(false);
    }

    load();
  }, [citySlug, supabase]);

  async function handleCreate() {
    if (!cityId || inFlight.current || !protection.ready || !adapter.canStart()) return;
    const metadata = eventMetadataKey({ ...metadataDraft.current, startDateBadInput: false, endDateBadInput: false });
    const eras = eventEraKey({ selected: selectedEraIds, automatic: [] });
    const relationships = eventRelationshipsKey(selectedRelationships);
    let metadataConfirmed = false;
    let completed = false;
    try {
      await mutation.create({
        name, ...(slug.trim() ? { slug } : {}), event_type: eventType, description,
        start_date: startDate || null, end_date: endDate || null,
        tags: tags ? tags.split(",").map((t) => t.trim()) : [],
        thumbnail_360_url: thumbnail360Url || null,
      }, async (id) => {
        adapter.confirmDraft("metadata", metadata);
        metadataConfirmed = true;
        if (mutation.createdId || selectedEraIds.length) {
          adapter.begin("eras");
          try {
            await saveCivicLinks(supabase, "event_eras", "event_id", "era_id", id, selectedEraIds);
            adapter.confirmDraft("eras", eras);
          } catch (error) {
            adapter.fail("eras", true);
            throw error;
          }
        }
        if (mutation.createdId || selectedRelationships.length) {
          adapter.begin("relationships");
          try {
            await saveCivicRelationships(supabase, "event", id, selectedRelationships);
            adapter.confirmDraft("relationships", relationships);
          } catch (error) {
            adapter.fail("relationships", true);
            throw error;
          }
        }
      }, slug.trim() ? `/${citySlug}/events/${encodeURIComponent(slug)}/edit` : undefined, {
        onStart: () => { inFlight.current = true; adapter.begin("metadata"); },
        onConfirmed: () => { completed = true; },
        onFailure: (unknown) => {
          if (!metadataConfirmed) adapter.fail("metadata", unknown);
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
      <h1 className="text-3xl font-bold">Create Event</h1>
      {mutation.error && <p role="alert">{protection.unconfirmedRelationships
        ? `Event created${mutation.createdId ? ` (ID: ${mutation.createdId})` : ""}, but a relationship replacement is unconfirmed. Verify the record before retrying.`
        : mutation.error}</p>}
      {protection.unconfirmed && <p role="alert">An operation may have completed. Verify the Event or upload before retrying. If the Event exists, open its edit page instead of creating it again.</p>}
      <p className="civic-create-intro">Events are created pending and unpublished.</p>
      {mutation.createdId && <p>Metadata was saved. Verify any unconfirmed relationship outcome before retrying.</p>}

      <div className="space-y-8">
        <fieldset disabled={!!mutation.createdId || mutation.busy || mutation.unconfirmed || !protection.ready || protection.saving || protection.unconfirmed || protection.abandoned} className="space-y-8">
        <EventBasicsForm
          name={name}
          setName={(value) => { updateMetadata({ name: value }); setName(value); }}
          slug={slug}
          setSlug={(value) => { updateMetadata({ slug: value }); setSlug(value); }}
          eventType={eventType}
          setEventType={(value) => { updateMetadata({ eventType: value }); setEventType(value); }}
          description={description}
          setDescription={(value) => { updateMetadata({ description: value }); setDescription(value); }}
          eventTypeOptions={[
            "Historical",
            "Cultural",
            "Political",
            "Weather",
            "Sports",
            "Entertainment",
            "Celestial",
          ]}
        />

        <EventDatesForm
          startDate={startDate}
          setStartDate={(value: string, badInput = false) => { updateMetadata({ startDate: value, startDateBadInput: badInput }); setStartDate(value); }}
          endDate={endDate}
          setEndDate={(value: string, badInput = false) => { updateMetadata({ endDate: value, endDateBadInput: badInput }); setEndDate(value); }}
        />

        <EventErasForm
          eras={eras}
          selectedEraIds={selectedEraIds}
          setSelectedEraIds={(value: string[]) => { adapter.update("eras", eventEraKey({ selected: value, automatic: [] })); setSelectedEraIds(value); }}
        />

        <EventMetadataForm
          tags={tags}
          setTags={(value: string) => { updateMetadata({ tags: value }); setTags(value); }}
          thumbnail360Url={thumbnail360Url}
          setThumbnail360Url={(value: string) => { updateMetadata({ thumbnail360Url: value }); setThumbnail360Url(value); }}
        />
        </fieldset>

        <fieldset disabled={mutation.busy || mutation.unconfirmed || !protection.ready || protection.saving || protection.unconfirmed || protection.abandoned}><RelationshipSelector
          fromType="event"
          fromId={null}
          availableTargets={[
            { type: "entity", label: "Entities", items: entities },
            { type: "artifact", label: "Artifacts", items: artifacts },
            { type: "story", label: "Stories", items: stories },
          ]}
          initialRelationships={[]}
          onChange={(value) => { adapter.update("relationships", eventRelationshipsKey(value)); setSelectedRelationships(value); }}
        /></fieldset>

        <fieldset disabled={!!mutation.createdId || mutation.busy || mutation.unconfirmed || !protection.ready || protection.saving || protection.unconfirmed || protection.abandoned} className="space-y-2">
  <label className="font-medium">Thumbnail 360° Image</label>
  <input
    type="file"
    accept="image/*"
    onChange={async (e) => {
      const file = e.target.files?.[0];
      if (!file || inFlight.current || !adapter.canStart()) return;

      const filePath = `thumbnails/events/${Date.now()}-${file.name}`;
      inFlight.current = true;
      adapter.begin("upload");
      try {
        const { error: uploadError } = await supabase.storage.from("public").upload(filePath, file);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from("public").getPublicUrl(filePath);
        updateMetadata({ thumbnail360Url: urlData.publicUrl });
        setThumbnail360Url(urlData.publicUrl);
        adapter.confirm("upload");
      } catch (error) {
        adapter.fail("upload", true);
        console.error("Event thumbnail upload outcome is unconfirmed:", error);
        alert("Thumbnail upload outcome is unconfirmed. Verify it before retrying.");
      } finally {
        inFlight.current = false;
      }
    }}
    className="border p-2 w-full"
  />

  {thumbnail360Url && (
    <img
      src={thumbnail360Url}
      alt="Thumbnail preview"
      className="w-48 h-auto rounded border"
    />
  )}
</fieldset>

        <div className="civic-action-bar">
          <button
            onClick={handleCreate}
            disabled={mutation.busy || mutation.unconfirmed || !cityId || !protection.ready || protection.saving || protection.unconfirmed || protection.abandoned}
            className="civic-action-primary"
          >
            {mutation.busy ? "Saving…" : protection.unconfirmed ? "Verify Before Retry" : mutation.createdId ? "Retry Relationships" : "Create Event"}
          </button>
          <button
            onClick={() => { if (navigate("cancel")) router.push(`/${citySlug}/events`); }}
            className="civic-action-navigation"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
