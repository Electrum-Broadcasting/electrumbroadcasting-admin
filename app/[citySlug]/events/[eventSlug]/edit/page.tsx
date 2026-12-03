"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLoadEvent } from "@/hooks/useLoadEvent";
import { useCivicEdit } from "@/hooks/useCivicObjectMutation";
import { saveCivicLinks, saveCivicRelationships } from "@/lib/admin/civicObjectClient";
import CivicLifecycleControls from "@/components/admin/CivicLifecycleControls";

import EventBasicsForm from "@/components/events/EventBasicsForm";
import EventDatesForm from "@/components/events/EventDatesForm";
import EventErasForm from "@/components/events/EventErasForm";
import EventMetadataForm from "@/components/events/EventMetadataForm";
import RelationshipSelector from "@/components/relationships/RelationshipSelector";

import { createBrowserClient } from "@/lib/supabase/client";
import { EventsProtectionBoundary, useEventNavigation, useEventProtection } from "@/components/admin/protection/EventsProtection";
import { eventEraKey, eventMetadataKey, eventRelationshipsKey, type EventEraDraft, type EventMetadataDraft } from "@/lib/protection/eventsAdapter";

interface EditEventPageParams {
  citySlug: string;
  eventSlug: string;
}

interface EditEventPageProps {
  params: EditEventPageParams;
}

export default function EditEventPage({ params }: EditEventPageProps) {
  return <EventsProtectionBoundary><EditEventForm params={params} /></EventsProtectionBoundary>;
}

function automaticEras(eras: { id: string; start_year: number; end_year: number | null }[], startDate: string, endDate: string) {
  const startYear = startDate ? new Date(startDate).getFullYear() : null;
  const endYear = endDate ? new Date(endDate).getFullYear() : startYear;
  return startYear && endYear ? eras.filter((era) =>
    startYear <= (era.end_year ?? 9999) && endYear >= era.start_year
  ).map((era) => era.id) : [];
}

function EditEventForm({ params }: EditEventPageProps) {
  const { citySlug, eventSlug } = params;
  const router = useRouter();
  const [supabase] = useState(createBrowserClient);
  const protection = useEventProtection(`events:${citySlug}:edit:${eventSlug}`);
  const { adapter, initialize } = protection;
  const navigate = useEventNavigation();
  const inFlight = useRef(false);
  const metadataDraft = useRef<EventMetadataDraft | null>(null);
  const eraDraft = useRef<EventEraDraft | null>(null);

  const {
    loading,
    event,

    // Form fields
    name,
    setName,
    slug,
    setSlug,
    eventType,
    setEventType,
    description,
    setDescription,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    tags,
    setTags,
    thumbnail360Url,
    setThumbnail360Url,

    // Eras
    eras,
    selectedEraIds,
    setSelectedEraIds,

    // Relationships
    entities,
    artifacts,
    stories,
    existingRelationships,
    setExistingRelationships,
    relationshipsLoaded,
    relationshipsError,
  } = useLoadEvent(citySlug, eventSlug);
  const mutation = useCivicEdit("event", event?.id ?? null, citySlug, "events");

  useEffect(() => {
    if (loading || !event) return;
    if (!adapter.isInitialized("metadata")) {
      metadataDraft.current = {
        name, slug, eventType, description, startDate, endDate, tags, thumbnail360Url,
        startDateBadInput: false, endDateBadInput: false,
      };
      initialize("metadata", eventMetadataKey(metadataDraft.current));
    }
    if (relationshipsLoaded && !adapter.isInitialized("eras")) {
      eraDraft.current = { selected: selectedEraIds, automatic: automaticEras(eras, startDate, endDate) };
      initialize("eras", eventEraKey(eraDraft.current));
      initialize("relationships", eventRelationshipsKey(existingRelationships));
    }
  }, [loading, event, relationshipsLoaded, adapter, initialize, name, slug, eventType, description,
    startDate, endDate, tags, thumbnail360Url, selectedEraIds, eras, existingRelationships]);

  function updateMetadata(patch: Partial<EventMetadataDraft>) {
    if (!metadataDraft.current) throw new Error("Event metadata baseline is not loaded.");
    metadataDraft.current = { ...metadataDraft.current, ...patch };
    adapter.update("metadata", eventMetadataKey(metadataDraft.current));
    if (eraDraft.current && ("startDate" in patch || "endDate" in patch)) {
      eraDraft.current = {
        ...eraDraft.current,
        automatic: automaticEras(eras, metadataDraft.current.startDate, metadataDraft.current.endDate),
      };
      adapter.update("eras", eventEraKey(eraDraft.current));
    }
  }

  if (loading) return <div className="p-6">Loading…</div>;
  if (!event) return <div className="p-6">Event not found</div>;

  async function handleSave() {
    if (inFlight.current || !protection.ready || !adapter.canStart() || !metadataDraft.current) return;
    const submitted = eventMetadataKey({ ...metadataDraft.current, startDateBadInput: false, endDateBadInput: false });
    try {
      await mutation.save({
        name, slug, event_type: eventType, description, start_date: startDate || null,
        end_date: endDate || null, tags: tags ? tags.split(",").map((t) => t.trim()) : [],
        thumbnail_360_url: thumbnail360Url || null,
      }, undefined, {
        onStart: () => { inFlight.current = true; adapter.begin("metadata"); },
        onConfirmed: () => { adapter.confirmDraft("metadata", submitted); },
        onFailure: (unknown) => { adapter.fail("metadata", unknown); },
        navigate: (target) => { if (navigate("save-redirect")) router.push(target); },
      });
    } finally { inFlight.current = false; }
  }

  async function handleRelationships() {
    if (!relationshipsLoaded || inFlight.current || !protection.ready || !adapter.canStart() || !eraDraft.current) return;
    const eraSubmitted = eventEraKey(eraDraft.current);
    const automatic = eraDraft.current.automatic;
    const relationshipSubmitted = eventRelationshipsKey(existingRelationships);
    inFlight.current = true;
    try {
      await mutation.saveLinks(async () => {
        adapter.begin("eras");
        try {
          await saveCivicLinks(supabase, "event_eras", "event_id", "era_id", event.id, Array.from(new Set([...selectedEraIds, ...automatic])));
          adapter.confirmDraft("eras", eraSubmitted);
        } catch (error) {
          adapter.fail("eras", true);
          throw error;
        }
        adapter.begin("relationships");
        try {
          await saveCivicRelationships(supabase, "event", event.id, existingRelationships);
          adapter.confirmDraft("relationships", relationshipSubmitted);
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
      onConfirmed: () => { adapter.confirm("lifecycle"); },
      onFailure: (unknown) => { adapter.fail("lifecycle", unknown); },
    }).finally(() => { inFlight.current = false; });
  }
  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <h1 className="text-3xl font-bold">Edit Event</h1>
      <a className="civic-action-utility" href={`/${citySlug}/panoramas/event/${event.id}`}>Manage panoramas</a>
      {mutation.error && <p role="alert">{protection.unconfirmedRelationships
        ? "Relationship replacement is unconfirmed. Verify the record and reload before retrying."
        : mutation.error}</p>}
      {protection.unconfirmed && <p role="alert">An operation may have completed. Verify the record and reload before retrying.</p>}
      {relationshipsError && <p role="alert">{relationshipsError}</p>}
      {mutation.message && <p role="status">{mutation.message}</p>}
      <p>Metadata and relationships are saved separately.</p>
      <CivicLifecycleControls {...mutation} busy={mutation.busy || protection.saving} unconfirmed={mutation.unconfirmed || protection.unconfirmed || protection.abandoned} transition={transition} />

      <div className="space-y-8">
        <fieldset disabled={!protection.ready || protection.saving || protection.unconfirmed || protection.abandoned} className="space-y-8">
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

        <fieldset disabled={!relationshipsLoaded || mutation.busy || mutation.unconfirmed || !mutation.actions?.canEdit}>
        <EventErasForm
          eras={eras}
          selectedEraIds={selectedEraIds}
          setSelectedEraIds={(value: string[]) => {
            if (!eraDraft.current) throw new Error("Event era baseline is not loaded.");
            eraDraft.current = { ...eraDraft.current, selected: value };
            adapter.update("eras", eventEraKey(eraDraft.current));
            setSelectedEraIds(value);
          }}
        />
        </fieldset>

        <EventMetadataForm
          tags={tags}
          setTags={(value: string) => { updateMetadata({ tags: value }); setTags(value); }}
          thumbnail360Url={thumbnail360Url}
          setThumbnail360Url={(value: string) => { updateMetadata({ thumbnail360Url: value }); setThumbnail360Url(value); }}
        />

        {relationshipsLoaded && <fieldset disabled={mutation.busy || mutation.unconfirmed || !mutation.actions?.canEdit}><RelationshipSelector
          fromType="event"
          fromId={event.id}
          availableTargets={[
            { type: "entity", label: "Entities", items: entities },
            { type: "artifact", label: "Artifacts", items: artifacts },
            { type: "story", label: "Stories", items: stories },
          ]}
          initialRelationships={existingRelationships}
          onChange={(value) => { adapter.update("relationships", eventRelationshipsKey(value)); setExistingRelationships(value); }}
        /></fieldset>}
        </fieldset>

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
