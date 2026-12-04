"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase/client";
import { useLoadMomentInitial } from "@/hooks/useLoadMomentInitial";
import { useMomentState } from "@/hooks/useMomentState";
import { useCivicEdit } from "@/hooks/useCivicObjectMutation";
import { CivicRequestError, saveCivicRelationships, type CivicRelationship } from "@/lib/admin/civicObjectClient";
import { createMomentRelationshipSaver } from "@/lib/moments/relationshipClient";
import {
  momentGraphErrorHasResponse,
  momentGraphKey,
  loadMomentGraphRelationships,
  momentMetadataKey,
  momentTypedKey,
  type MomentMetadataDraft,
} from "@/lib/protection/momentsAdapter";
import { MomentProtectionStatus, MomentsProtectionBoundary, useMomentNavigation, useMomentProtection } from "@/components/admin/protection/MomentsProtection";
import CivicLifecycleControls from "@/components/admin/CivicLifecycleControls";
import MomentBasicsForm from "@/components/moments/MomentBasicsForm";
import MomentTimelineForm from "@/components/moments/MomentTimelineForm";
import MomentSpatialForm from "@/components/moments/MomentSpatialForm";
import Moment360Form from "@/components/moments/Moment360Form";
import RelationshipSelector from "@/components/relationships/RelationshipSelector";

interface EditMomentPageProps {
  params: {
    citySlug: string;
    momentSlug: string;
  };
}

export default function EditMomentPage({ params }: EditMomentPageProps) {
  return <MomentsProtectionBoundary><EditMomentRoute params={params} /></MomentsProtectionBoundary>;
}

function EditMomentRoute({ params }: EditMomentPageProps) {
  const { citySlug, momentSlug } = params;
  const { loading, initialData } = useLoadMomentInitial(citySlug, momentSlug);
  if (loading) return <div className="p-6">Loading…</div>;
  if (!initialData?.moment) return <div className="p-6">Moment not found</div>;
  return <EditMomentForm key={`${citySlug}/${momentSlug}`} citySlug={citySlug} initialData={initialData} />;
}

function EditMomentForm({ citySlug, initialData }: { citySlug: string; initialData: any }) {
  const router = useRouter();
  const [supabase] = useState(createBrowserClient);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [relationshipPending, setRelationshipPending] = useState(false);
  const [relationshipMessage, setRelationshipMessage] = useState<string | null>(null);
  const [graphVerificationRequired, setGraphVerificationRequired] = useState(false);
  const [verifiedGraph, setVerifiedGraph] = useState<CivicRelationship[] | null>(null);
  const graphVerified = useRef(false);
  const [relationshipSaver] = useState(createMomentRelationshipSaver);
  const inFlight = useRef(false);
  const {
    title, setTitle, slug, setSlug, body, setBody,
    momentTime, setMomentTime, momentTimeBadInput, setMomentTimeBadInput,
    selectedPlaces, setSelectedPlaces,
    selectedNeighborhoods, setSelectedNeighborhoods,
    selectedEras, setSelectedEras,
    thumbnail360Url, setThumbnail360Url,
    inline360Urls, setInline360Urls,
    inline360Input, setInline360Input,
    selectedRelationships, setSelectedRelationships,
  } = useMomentState(initialData);
  const moment = initialData.moment;
  const mutation = useCivicEdit("moment", moment.id, citySlug, "moments");
  const protection = useMomentProtection(`moments:${citySlug}:edit:${moment.id}`);
  const { adapter, initialize } = protection;
  const navigate = useMomentNavigation();

  function metadataDraft(patch: Partial<MomentMetadataDraft> = {}): MomentMetadataDraft {
    return {
      title, slug, body, momentTime, momentTimeBadInput, thumbnail360Url,
      inline360Urls, inline360Input, ...patch,
    };
  }
  const [initialMetadata] = useState(() => momentMetadataKey(metadataDraft()));

  function typedSnapshot(patch: {
    eras?: string[];
    places?: string[];
    neighborhoods?: string[];
  } = {}) {
    return {
      ...initialData.momentRelationships,
      eras: (patch.eras ?? selectedEras).map((id) => ({ id })),
      places: (patch.places ?? selectedPlaces).map((id) => ({ id })),
      neighborhoods: (patch.neighborhoods ?? selectedNeighborhoods).map((id) => ({ id })),
    };
  }

  useEffect(() => {
    initialize("metadata", initialMetadata);
    if (initialData.relationshipsLoaded && initialData.momentRelationships) {
      initialize("typed", momentTypedKey(initialData.momentRelationships));
      initialize("graph", momentGraphKey(initialData.relationships ?? []));
    }
  }, [initialize, initialData, initialMetadata]);

  function updateTyped(patch: { eras?: string[]; places?: string[]; neighborhoods?: string[] }) {
    if (adapter.isInitialized("typed")) adapter.update("typed", momentTypedKey(typedSnapshot(patch)));
  }

  function updateGraph(value: CivicRelationship[]) {
    if (adapter.isInitialized("graph")) {
      adapter.update("graph", momentGraphKey(value));
      graphVerified.current = false;
      setVerifiedGraph(null);
    }
  }

  async function handleSave() {
    if (inFlight.current || !protection.ready || !adapter.canStart("metadata") || !mutation.actions?.canEdit) return;
    if (!momentTime.trim() || Number.isNaN(new Date(momentTime).getTime())) {
      setValidationError("Please enter a valid moment time.");
      return;
    }
    setValidationError(null);
    const submitted = momentMetadataKey(metadataDraft({ inline360Input: "" }));
    inFlight.current = true;
    try {
      await mutation.save({
        title, slug, body, moment_time: new Date(momentTime).toISOString(),
        thumbnail_360_url: thumbnail360Url, inline_360_urls: inline360Urls,
      }, undefined, {
        onStart: () => adapter.begin("metadata"),
        onConfirmed: () => adapter.confirmDraft("metadata", submitted),
        onFailure: (unknown) => adapter.fail("metadata", unknown),
        navigate: (target) => { if (navigate("save-redirect")) router.push(target); },
      });
    } finally {
      inFlight.current = false;
    }
  }

  async function handleRelationships() {
    if (!initialData.relationshipsLoaded || !initialData.momentRelationships ||
        inFlight.current || !protection.ready || !mutation.actions?.canEdit) return;
    inFlight.current = true;
    await mutation.saveLinks(async () => {
      setRelationshipMessage(null);
      const submittedSnapshot = typedSnapshot();
      const submittedTyped = momentTypedKey(submittedSnapshot);
      const observation = relationshipSaver.observe();
      try {
        if (observation.pending) {
          adapter.startTypedRetry();
        } else {
          adapter.begin("typed");
        }
        const result = await relationshipSaver.save(moment.id, initialData.cityId, submittedSnapshot);
        adapter.confirmDraft("typed", submittedTyped);
        setRelationshipPending(false);
        setRelationshipMessage(result.changed ? `Typed relationships saved. Audit ID: ${result.auditId}` : "Typed relationships unchanged.");
      } catch (error) {
        const current = relationshipSaver.observe();
        setRelationshipPending(current.pending !== null);
        if (current.pending) {
          adapter.setRetryPending(current.pending.key, current.pending.fingerprint);
        } else if (adapter.getDomain("typed").status === "saving") {
          adapter.fail("typed", false);
        }
        throw error;
      }

      if (adapter.getDomain("graph").status === "unconfirmed") {
        throw new CivicRequestError("Civic graph is unconfirmed. Verify it before another replacement.", true);
      }
      if (graphVerified.current) {
        relationshipSaver.clearCompleted();
        setRelationshipMessage("Typed relationships are confirmed; graph verification found no replacement needed.");
        return;
      }
      const submittedGraph = momentGraphKey(selectedRelationships);
      setVerifiedGraph(null);
      adapter.begin("graph");
      try {
        await saveCivicRelationships(supabase, "moment", moment.id, selectedRelationships);
        adapter.confirmDraft("graph", submittedGraph);
        relationshipSaver.clearCompleted();
        setRelationshipMessage("Typed and civic graph relationships are confirmed.");
      } catch (error) {
        console.error("Failed to save Moment civic graph:", error);
        adapter.markGraphVerificationRequired(momentGraphErrorHasResponse(error));
        setGraphVerificationRequired(true);
        throw new CivicRequestError("Typed relationships are saved, but civic graph relationships are unconfirmed. Verify the graph before another replacement.", true);
      }
    }).finally(() => { inFlight.current = false; });
  }

  async function verifyGraph() {
    if (!graphVerificationRequired || !adapter.isInitialized("graph")) return;
    let data: CivicRelationship[];
    try {
      data = await loadMomentGraphRelationships(supabase, moment.id);
    } catch (error) {
      console.error("Failed to verify Moment civic graph:", error);
      setRelationshipMessage("Graph verification failed. The write remains unconfirmed; another replacement is blocked.");
      return;
    }
    const result = adapter.verifyGraph(momentGraphKey(data));
    if (result === "matched") {
      setVerifiedGraph(data);
      relationshipSaver.clearCompleted();
      graphVerified.current = true;
      setGraphVerificationRequired(false);
      setRelationshipMessage("The complete persisted graph matches the requested set. No replacement was repeated.");
    } else if (result === "changed") {
      setVerifiedGraph(data);
      graphVerified.current = false;
      setGraphVerificationRequired(false);
      setRelationshipMessage("A settled response and fresh graph read confirmed the prior operation is resolved. Review and explicitly save the desired graph.");
    } else {
      setRelationshipMessage("The fresh read cannot prove that the earlier write settled. The graph remains unconfirmed and blocked.");
    }
  }

  function transition(action: "approve" | "hide" | "restore") {
    if (inFlight.current || !adapter.canStart("lifecycle")) return;
    void mutation.transition(action, {
      onStart: () => { inFlight.current = true; adapter.begin("lifecycle"); },
      onConfirmed: () => adapter.confirmLifecycle(),
      onFailure: (unknown) => adapter.fail("lifecycle", unknown),
    }).finally(() => { inFlight.current = false; });
  }

  const typedBlocked = !initialData.relationshipsLoaded || !protection.ready ||
    !adapter.canStart("typed") || relationshipPending || mutation.busy || mutation.unconfirmed;
  const graphBlocked = !initialData.relationshipsLoaded || !protection.ready ||
    !adapter.canStart("graph") || mutation.busy || mutation.unconfirmed;
  const metadataBlocked = !protection.ready || !adapter.canStart("metadata") ||
    mutation.busy || mutation.unconfirmed || !mutation.actions?.canEdit;

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <h1 className="text-3xl font-bold">Edit Moment</h1>
      <a className="civic-action-utility" href={`/${citySlug}/panoramas/moment/${moment.id}`}>Manage panoramas</a>
      {mutation.error && <p role="alert">{mutation.error}</p>}
      {validationError && <p role="alert">{validationError}</p>}
      {!initialData.relationshipsLoaded && <p role="alert">{initialData.relationshipsError || "Unable to load relationships."} Relationship changes are disabled.</p>}
      {mutation.message && <p role="status">{mutation.message}</p>}
      {relationshipMessage && <p role="status">{relationshipMessage}</p>}
      <MomentProtectionStatus />
      {protection.partiallySaved && <p role="status">Partially saved. Confirmed: {protection.confirmed.map((domain) => domain.domainKey).join(", ") || "none"}. Unresolved: {protection.unresolved.map((domain) => `${domain.domainKey} (${domain.state.status})`).join(", ") || "none"}.</p>}
      {protection.retryPending && <p role="alert">Typed relationship outcome is unknown. Retry will reuse the saver-owned key and exact payload; changed payloads are blocked.</p>}
      {graphVerificationRequired && <p role="alert">Civic graph outcome is unconfirmed. Verify the complete saved graph before any replacement.</p>}
      {verifiedGraph && <p role="status">Verified persisted graph: {verifiedGraph.length ? verifiedGraph.map(({ to_type, to_id }) => `${to_type}:${to_id}`).join(", ") : "no relationships"}.</p>}
      <p>Metadata and relationships are saved separately.</p>
      <CivicLifecycleControls {...mutation} busy={mutation.busy || protection.saving} unconfirmed={mutation.unconfirmed || protection.unconfirmed || protection.abandoned} transition={transition} />

      <fieldset disabled={metadataBlocked} className="space-y-6">
        <MomentBasicsForm
          title={title}
          setTitle={(value) => { setTitle(value); adapter.update("metadata", momentMetadataKey(metadataDraft({ title: value }))); }}
          slug={slug}
          setSlug={(value) => { setSlug(value); adapter.update("metadata", momentMetadataKey(metadataDraft({ slug: value }))); }}
          body={body}
          setBody={(value) => { setBody(value); adapter.update("metadata", momentMetadataKey(metadataDraft({ body: value }))); }}
        />
        <MomentTimelineForm
          momentTime={momentTime}
          setMomentTime={(value, badInput = momentTimeBadInput) => {
            setMomentTime(value);
            setMomentTimeBadInput(badInput);
            adapter.update("metadata", momentMetadataKey(metadataDraft({ momentTime: value, momentTimeBadInput: badInput })));
          }}
          eras={initialData.erasTargets ?? []}
          selectedEras={selectedEras}
          setSelectedEras={(value) => { setSelectedEras(value); updateTyped({ eras: value }); }}
          relationshipsDisabled={typedBlocked}
        />
        <Moment360Form
          thumbnail360Url={thumbnail360Url}
          setThumbnail360Url={(value) => { setThumbnail360Url(value); adapter.update("metadata", momentMetadataKey(metadataDraft({ thumbnail360Url: value }))); }}
          inline360Urls={inline360Urls}
          setInline360Urls={(value) => { setInline360Urls(value); adapter.update("metadata", momentMetadataKey(metadataDraft({ inline360Urls: value, inline360Input: "" }))); }}
          inline360Input={inline360Input}
          setInline360Input={(value) => { setInline360Input(value); adapter.update("metadata", momentMetadataKey(metadataDraft({ inline360Input: value }))); }}
        />
      </fieldset>

      <fieldset disabled={typedBlocked}>
        <MomentSpatialForm
          places={initialData.places ?? []}
          selectedPlaces={selectedPlaces}
          setSelectedPlaces={(value) => { setSelectedPlaces(value); updateTyped({ places: value }); }}
          neighborhoods={initialData.neighborhoods ?? []}
          selectedNeighborhoods={selectedNeighborhoods}
          setSelectedNeighborhoods={(value) => { setSelectedNeighborhoods(value); updateTyped({ neighborhoods: value }); }}
        />
      </fieldset>

      {initialData.relationshipsLoaded && <fieldset disabled={graphBlocked}>
        <RelationshipSelector
          fromType="moment"
          fromId={moment.id}
          availableTargets={[
            { type: "event", label: "Events", items: initialData.events },
            { type: "entity", label: "Entities", items: initialData.entities },
            { type: "artifact", label: "Artifacts", items: initialData.artifacts },
            { type: "story", label: "Stories", items: initialData.stories },
          ]}
          initialRelationships={initialData.relationships}
          onChange={(value) => { setSelectedRelationships(value); updateGraph(value); }}
        />
      </fieldset>}

      <div className="civic-action-bar">
        {mutation.actions?.canEdit && <button onClick={handleSave} disabled={metadataBlocked} className="civic-action-primary">Save Metadata</button>}
        {mutation.actions?.canEdit && initialData.relationshipsLoaded && <button onClick={handleRelationships} disabled={mutation.busy || mutation.unconfirmed || protection.abandoned || (!relationshipPending && !adapter.canStart("typed"))} className="civic-action-secondary">{relationshipPending ? "Retry Typed Relationships" : "Save Relationships"}</button>}
        {graphVerificationRequired && <button onClick={verifyGraph} disabled={mutation.busy}>Verify Graph</button>}
        <button className="civic-action-navigation" onClick={() => {
          if (navigate("cancel")) router.push(`/${citySlug}/moments`);
        }}>Cancel</button>
      </div>
    </div>
  );
}
