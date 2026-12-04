"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase/client";

import { useCivicCreate } from "@/hooks/useCivicObjectMutation";
import { CivicRequestError, saveCivicRelationships, type CivicRelationship } from "@/lib/admin/civicObjectClient";
import { createMomentRelationshipSaver, loadMomentRelationships } from "@/lib/moments/relationshipClient";
import type { MomentRelationshipSnapshot } from "@/lib/moments/relationships";
import { loadMomentGraphRelationships, momentGraphErrorHasResponse, momentGraphKey, momentMetadataKey, momentTypedKey, type MomentMetadataDraft } from "@/lib/protection/momentsAdapter";
import { MomentProtectionStatus, MomentsProtectionBoundary, useMomentNavigation, useMomentProtection } from "@/components/admin/protection/MomentsProtection";

import MomentBasicsForm from "@/components/moments/MomentBasicsForm";
import MomentTimelineForm from "@/components/moments/MomentTimelineForm";
import MomentSpatialForm from "@/components/moments/MomentSpatialForm";
import Moment360Form from "@/components/moments/Moment360Form";
import RelationshipSelector from "@/components/relationships/RelationshipSelector";

interface CreateMomentPageProps {
  params: {
    citySlug: string;
  };
}

export default function CreateMomentPage({ params }: CreateMomentPageProps) {
  return <MomentsProtectionBoundary><CreateMomentForm params={params} /></MomentsProtectionBoundary>;
}

function CreateMomentForm({ params }: CreateMomentPageProps) {
  const { citySlug } = params;
  const router = useRouter();
  const [supabase] = useState(createBrowserClient);
  const mutation = useCivicCreate("moment", citySlug, "moments");
  const protection = useMomentProtection(`moments:${citySlug}:create`);
  const { adapter, initialize } = protection;
  const navigate = useMomentNavigation();
  const inFlight = useRef(false);
  const recordConfirmed = useRef(false);
  const graphConfirmed = useRef(false);

  const [loading, setLoading] = useState(true);
  const [cityId, setCityId] = useState<string | null>(null);

  // Metadata / targets
  const [places, setPlaces] = useState<any[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<any[]>([]);
  const [erasTargets, setErasTargets] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [entities, setEntities] = useState<any[]>([]);
  const [artifacts, setArtifacts] = useState<any[]>([]);
  const [stories, setStories] = useState<any[]>([]);

  // Basics
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [body, setBody] = useState("");

  // Timeline (only moment_time exists in schema)
  const [momentTime, setMomentTime] = useState<string>("");
  const [momentTimeBadInput, setMomentTimeBadInput] = useState(false);

  // Spatial selections
  const [selectedPlaces, setSelectedPlaces] = useState<string[]>([]);
  const [selectedNeighborhoods, setSelectedNeighborhoods] = useState<string[]>([]);

  // Eras selections
  const [selectedEras, setSelectedEras] = useState<string[]>([]);

  // Media
  const [thumbnail360Url, setThumbnail360Url] = useState("");
  const [inline360Urls, setInline360Urls] = useState<string[]>([]);
  const [inline360Input, setInline360Input] = useState("");

  const [validationError, setValidationError] = useState<string | null>(null);
  const [relationshipPending, setRelationshipPending] = useState(false);
  const [relationshipMessage, setRelationshipMessage] = useState<string | null>(null);
  const [graphVerificationRequired, setGraphVerificationRequired] = useState(false);
  const [verifiedGraph, setVerifiedGraph] = useState<CivicRelationship[] | null>(null);
  const [relationshipSave] = useState(() => ({
    saver: createMomentRelationshipSaver(),
    snapshot: null as MomentRelationshipSnapshot | null,
  }));

  // Relationships
  const [selectedRelationships, setSelectedRelationships] = useState<CivicRelationship[]>([]);

  function metadataDraft(patch: Partial<MomentMetadataDraft> = {}): MomentMetadataDraft {
    return {
      title, slug, body, momentTime, momentTimeBadInput, thumbnail360Url,
      inline360Urls, inline360Input, ...patch,
    };
  }
  const [initialMetadata] = useState(() => momentMetadataKey(metadataDraft()));

  function typedSnapshot(snapshot: MomentRelationshipSnapshot) {
    return {
      ...snapshot,
      eras: selectedEras.map((id) => ({ id })),
      places: selectedPlaces.map((id) => ({ id })),
      neighborhoods: selectedNeighborhoods.map((id) => ({ id })),
    };
  }

  function updateTyped(
    snapshot = relationshipSave.snapshot,
    patch: Partial<Pick<MomentRelationshipSnapshot, "eras" | "places" | "neighborhoods">> = {},
  ) {
    if (!adapter.isInitialized("typed")) return;
    const base = snapshot ?? { entities: [], eras: [], places: [], neighborhoods: [], stories: [] };
    adapter.update("typed", momentTypedKey({
      ...base,
      eras: patch.eras ?? selectedEras.map((id) => ({ id })),
      places: patch.places ?? selectedPlaces.map((id) => ({ id })),
      neighborhoods: patch.neighborhoods ?? selectedNeighborhoods.map((id) => ({ id })),
    }));
  }

  function updateGraph(value = selectedRelationships) {
    if (adapter.isInitialized("graph")) {
      adapter.update("graph", momentGraphKey(value));
      graphConfirmed.current = false;
      setVerifiedGraph(null);
    }
  }

  useEffect(() => {
    initialize("metadata", initialMetadata);
    initialize("typed", momentTypedKey({
      entities: [], eras: [], places: [], neighborhoods: [], stories: [],
    }));
    initialize("graph", momentGraphKey([]));
  }, [initialize, initialMetadata]);

  useEffect(() => {
    async function load() {
      //
      // 1. Load city
      //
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

      //
      // 2. Load spatial metadata
      //
      const { data: placesData } = await supabase
        .from("civic_places")
        .select("id, name")
        .eq("city_id", city.id);

      const { data: neighborhoodsData } = await supabase
        .from("civic_neighborhoods")
        .select("id, name")
        .eq("city_id", city.id);

      const { data: erasData } = await supabase
        .from("civic_eras")
        .select("id, name")
        .eq("city_id", city.id)
        .order("name", { ascending: true });

      //
      // 3. Load relationship targets
      //
      const { data: eventsData } = await supabase
        .from("civic_events")
        .select("id, name")
        .eq("city_id", city.id);

      const { data: entitiesData } = await supabase
        .from("civic_entities")
        .select("id, name")
        .eq("city_id", city.id);

      const { data: artifactsData } = await supabase
        .from("civic_artifacts")
        .select("id, title")
        .eq("city_id", city.id);

      const { data: storiesData } = await supabase
        .from("civic_stories")
        .select("id, title")
        .eq("city_id", city.id);

      setPlaces(placesData || []);
      setNeighborhoods(neighborhoodsData || []);
      setErasTargets(erasData || []);
      setEvents(eventsData || []);
      setEntities(entitiesData || []);
      setArtifacts(artifactsData || []);
      setStories(storiesData || []);

      setLoading(false);
    }

    load();
  }, [citySlug, supabase]);

  if (loading) return <div className="p-6">Loading…</div>;
  if (!cityId) return <div className="p-6">City not found.</div>;

  async function handleSave() {
    const pendingTyped = relationshipSave.saver.observe().pending !== null;
    const typedCanRetry = pendingTyped
      ? adapter.getDomain("typed").status === "retry-pending"
      : adapter.canStart("typed");
    if (!cityId || inFlight.current || !protection.ready ||
        (mutation.createdId ? !typedCanRetry : !adapter.canStart("metadata"))) return;
    if (!momentTime.trim() || Number.isNaN(new Date(momentTime).getTime())) {
      setValidationError("Please enter a valid moment time.");
      return;
    }
    setValidationError(null);
    const submittedMetadata = momentMetadataKey(metadataDraft({ inline360Input: "" }));
    inFlight.current = true;
    await mutation.create({
      title, ...(slug.trim() ? { slug } : {}), body, moment_time: new Date(momentTime).toISOString(),
      thumbnail_360_url: thumbnail360Url, inline_360_urls: inline360Urls,
    }, async (id) => {
      setRelationshipMessage(null);
      if (!relationshipSave.snapshot) {
        try {
          relationshipSave.snapshot = await loadMomentRelationships(id, cityId);
        } catch (error) {
          console.error("Failed to load newly created Moment relationships:", error);
          throw new CivicRequestError("Unable to load complete Moment relationships. Retry relationships.");
        }
      }
      if (!adapter.isInitialized("typed")) {
        initialize("typed", momentTypedKey(relationshipSave.snapshot));
      }
      if (!relationshipSave.saver.observe().pending && !adapter.getDomain("typed").hasConfirmedWrite) {
        adapter.rebase("typed", momentTypedKey(relationshipSave.snapshot), momentTypedKey(typedSnapshot(relationshipSave.snapshot)));
      } else {
        updateTyped(relationshipSave.snapshot);
      }
      if (adapter.getDomain("typed").status === "retry-pending") {
        adapter.startTypedRetry();
      } else {
        adapter.begin("typed");
      }
      try {
        const submittedTyped = momentTypedKey(typedSnapshot(relationshipSave.snapshot));
        const result = await relationshipSave.saver.save(id, cityId, typedSnapshot(relationshipSave.snapshot));
        adapter.confirmDraft("typed", submittedTyped);
        setRelationshipPending(false);
        setRelationshipMessage(result.changed ? `Moment relationships saved. Audit ID: ${result.auditId}` : "Moment relationships unchanged.");
      } catch (error) {
        const observation = relationshipSave.saver.observe();
        setRelationshipPending(observation.pending !== null);
        if (observation.pending) {
          adapter.setRetryPending(observation.pending.key, observation.pending.fingerprint);
        } else {
          adapter.fail("typed", false);
        }
        throw error;
      }
      if (adapter.getDomain("graph").status === "unconfirmed") {
        throw new CivicRequestError("Moment graph relationships are unconfirmed. Verify them before another write.", true);
      }
      if ((mutation.createdId || selectedRelationships.length) && !graphConfirmed.current) {
        const submittedGraph = momentGraphKey(selectedRelationships);
        setVerifiedGraph(null);
        adapter.begin("graph");
        try {
          await saveCivicRelationships(supabase, "moment", id, selectedRelationships);
          adapter.confirmDraft("graph", submittedGraph);
          graphConfirmed.current = true;
        } catch (error) {
          console.error("Failed to save Moment civic graph:", error);
          adapter.markGraphVerificationRequired(momentGraphErrorHasResponse(error));
          setGraphVerificationRequired(true);
          throw new CivicRequestError("Moment relationships saved, but civic graph relationships may not have saved. Retry relationships.");
        }
      }
      relationshipSave.saver.clearCompleted();
    }, undefined, {
      onStart: () => {
        inFlight.current = true;
        if (!mutation.createdId) adapter.begin("metadata");
      },
      onRecordCreated: () => {
        recordConfirmed.current = true;
        if (adapter.getDomain("metadata").status === "saving") {
          adapter.confirmDraft("metadata", submittedMetadata);
        }
      },
      onConfirmed: () => {},
      onFailure: (unknown) => {
        if (!recordConfirmed.current && adapter.getDomain("metadata").status === "saving") {
          adapter.fail("metadata", unknown);
        }
      },
      navigate: (target) => {
        if (navigate("save-redirect")) router.push(target);
      },
    }).finally(() => { inFlight.current = false; });
  }

  async function verifyGraph() {
    if (!mutation.createdId || !adapter.canStart("graph") && !graphVerificationRequired) return;
    let data: CivicRelationship[];
    try {
      data = await loadMomentGraphRelationships(supabase, mutation.createdId);
    } catch (error) {
      console.error("Failed to verify Moment civic graph:", error);
      setRelationshipMessage("Graph verification failed. The write remains unconfirmed; do not retry.");
      return;
    }
    const result = adapter.verifyGraph(momentGraphKey(data));
    if (result === "matched") {
      setVerifiedGraph(data);
      graphConfirmed.current = true;
      setGraphVerificationRequired(false);
      setRelationshipMessage("Graph state matches the requested relationships; no replacement was repeated.");
    } else if (result === "changed") {
      setVerifiedGraph(data);
      graphConfirmed.current = false;
      setGraphVerificationRequired(false);
      setRelationshipMessage("The prior graph write returned a settled response. Current relationships were loaded; review and explicitly save the desired set.");
    } else {
      setRelationshipMessage("The read did not establish that the earlier graph write settled. The graph remains unconfirmed and another write is blocked.");
    }
  }

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <h1 className="text-3xl font-bold">Create Moment</h1>
      {mutation.error && <p role="alert">{mutation.error}</p>}
      {validationError && <p role="alert">{validationError}</p>}
      {relationshipMessage && <p role="status">{relationshipMessage}</p>}
      <MomentProtectionStatus />
      {protection.partiallySaved && <p role="status">Partially saved. Confirmed: {protection.confirmed.map((domain) => domain.domainKey).join(", ") || "none"}. Unresolved: {protection.unresolved.map((domain) => `${domain.domainKey} (${domain.state.status})`).join(", ") || "none"}.</p>}
      {protection.retryPending && <p role="alert">Typed relationships are unconfirmed. Retry uses the same saver-owned key and exact snapshot; changing the payload is blocked.</p>}
      {graphVerificationRequired && <p role="alert">Civic graph replacement is unconfirmed. Verify its persisted state before any new replacement.</p>}
      {verifiedGraph && <p role="status">Verified persisted graph: {verifiedGraph.length ? verifiedGraph.map(({ to_type, to_id }) => `${to_type}:${to_id}`).join(", ") : "no relationships"}.</p>}
      <p className="civic-create-intro">Moments are created pending and unpublished.</p>
      {mutation.createdId && <p>Metadata was saved (ID: {mutation.createdId}). Only unresolved relationship domains will be retried.</p>}

      {/* Basics */}
      <fieldset disabled={!!mutation.createdId || mutation.busy || mutation.unconfirmed || !protection.ready || protection.abandoned} className="space-y-6">
      <MomentBasicsForm
        title={title}
        setTitle={(value) => { setTitle(value); adapter.update("metadata", momentMetadataKey(metadataDraft({ title: value }))); }}
        slug={slug}
        setSlug={(value) => { setSlug(value); adapter.update("metadata", momentMetadataKey(metadataDraft({ slug: value }))); }}
        body={body}
        setBody={(value) => { setBody(value); adapter.update("metadata", momentMetadataKey(metadataDraft({ body: value }))); }}
      />

      {/* Timeline */}
      <MomentTimelineForm
        momentTime={momentTime}
        setMomentTime={(value, badInput = momentTimeBadInput) => {
          setMomentTime(value);
          setMomentTimeBadInput(badInput);
          adapter.update("metadata", momentMetadataKey(metadataDraft({ momentTime: value, momentTimeBadInput: badInput })));
        }}
        eras={erasTargets}
        selectedEras={selectedEras}
        setSelectedEras={(value) => { setSelectedEras(value); updateTyped(undefined, { eras: value.map((id) => ({ id })) }); }}
      />
      </fieldset>

      {/* Spatial */}
      <fieldset disabled={mutation.busy || mutation.unconfirmed || relationshipPending || !adapter.canStart("typed")}><MomentSpatialForm
        places={places}
        selectedPlaces={selectedPlaces}
        setSelectedPlaces={(value) => { setSelectedPlaces(value); updateTyped(undefined, { places: value.map((id) => ({ id })) }); }}
        neighborhoods={neighborhoods}
        selectedNeighborhoods={selectedNeighborhoods}
        setSelectedNeighborhoods={(value) => { setSelectedNeighborhoods(value); updateTyped(undefined, { neighborhoods: value.map((id) => ({ id })) }); }}
      /></fieldset>

      {/* 360° Media */}
      <fieldset disabled={!!mutation.createdId || mutation.busy || mutation.unconfirmed}>
      <Moment360Form
        thumbnail360Url={thumbnail360Url}
        setThumbnail360Url={(value) => { setThumbnail360Url(value); adapter.update("metadata", momentMetadataKey(metadataDraft({ thumbnail360Url: value }))); }}
        inline360Urls={inline360Urls}
        setInline360Urls={(value) => { setInline360Urls(value); adapter.update("metadata", momentMetadataKey(metadataDraft({ inline360Urls: value, inline360Input: "" }))); }}
        inline360Input={inline360Input}
        setInline360Input={(value) => { setInline360Input(value); adapter.update("metadata", momentMetadataKey(metadataDraft({ inline360Input: value }))); }}
      />
      </fieldset>

      {/* Relationships */}
      <fieldset disabled={mutation.busy || mutation.unconfirmed || relationshipPending || !adapter.canStart("graph")}><RelationshipSelector
        fromType="moment"
        fromId={null}
        availableTargets={[
          { type: "event", label: "Events", items: events },
          { type: "entity", label: "Entities", items: entities },
          { type: "artifact", label: "Artifacts", items: artifacts },
          { type: "story", label: "Stories", items: stories },
        ]}
        initialRelationships={[]}
        onChange={(value) => { setSelectedRelationships(value); updateGraph(value); }}
      /></fieldset>

      <div className="civic-action-bar">
        {graphVerificationRequired && <button onClick={verifyGraph} disabled={mutation.busy}>Verify Graph</button>}
        <button
          onClick={handleSave}
          disabled={mutation.busy || mutation.unconfirmed || !protection.ready || protection.abandoned || inFlight.current}
          className="civic-action-primary"
        >
          {mutation.busy ? "Saving…" : protection.retryPending ? "Retry Typed Relationships" : mutation.createdId ? "Continue Relationship Save" : "Create Moment"}
        </button>
        <button className="civic-action-navigation" onClick={() => {
          if (navigate("cancel")) router.push(`/${citySlug}/moments`);
        }}>Cancel</button>
      </div>
    </div>
  );
}
