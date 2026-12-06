"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createBrowserClient } from "@/lib/supabase/client";
import {
  StoriesProtectionBoundary,
  StoryProtectionStatus,
  useStoriesNavigation,
  useStoryProtection,
} from "@/components/admin/protection/StoriesProtection";
import {
  isAmbiguousStoryOutcome,
  storyDraftKey,
  storyRelationshipsKey,
  type StoryUploadDomain,
} from "@/lib/protection/storiesAdapter";
import {
  loadStoryRelationships,
  replaceStoryRelationships,
} from "@/lib/protection/storyRelationships";

import StoryBasicsForm from "@/components/stories/StoryBasicsForm";
import StoryMetadataForm from "@/components/stories/StoryMetadataForm";
import Story360Form from "@/components/stories/Story360Form";
import StorySponsorForm from "@/components/stories/StorySponsorForm";
import StoryPublishForm from "@/components/stories/StoryPublishForm";
import RelationshipSelector from "@/components/relationships/RelationshipSelector";

export default function CreateStoryPage({ params }: { params: { citySlug: string } }) {
  return (
    <StoriesProtectionBoundary>
      <CreateStoryForm params={params} />
    </StoriesProtectionBoundary>
  );
}

function CreateStoryForm({ params }: { params: { citySlug: string } }) {
  const { citySlug } = params;
  const router = useRouter();
  const navigate = useStoriesNavigation();
  const protection = useStoryProtection(`stories:${citySlug}:create`);

  const [supabase] = useState(createBrowserClient);

  const [loading, setLoading] = useState(true);
  const [cityId, setCityId] = useState<string | null>(null);
  const [storyCreatedId, setStoryCreatedId] = useState<string | null>(null);
  const [operationBusy, setOperationBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Basics
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [summary, setSummary] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState("");

  // Metadata
  const [year, setYear] = useState<number | null>(null);
  const [dateRange, setDateRange] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [neighborhoods, setNeighborhoods] = useState<any[]>([]);

  // 360° Media
  const [hero360Url, setHero360Url] = useState("");
  const [thumbnail360Url, setThumbnail360Url] = useState("");
  const [neighborhood360Url, setNeighborhood360Url] = useState("");
  

  // Sponsorship
  const [sponsor360Url, setSponsor360Url] = useState("");
  const [sponsorFlatUrl, setSponsorFlatUrl] = useState("");
  const [sponsorName, setSponsorName] = useState("");
  const [sponsorLink, setSponsorLink] = useState("");
  const [sponsorAltText, setSponsorAltText] = useState("");

  // Publish
  const [isPublished, setIsPublished] = useState(false);
  const [isFrozen, setIsFrozen] = useState(false);

  // Relationships
  const [events, setEvents] = useState<any[]>([]);
  const [entities, setEntities] = useState<any[]>([]);
  const [artifacts, setArtifacts] = useState<any[]>([]);
  const [stories, setStories] = useState<any[]>([]);
  const [selectedRelationships, setSelectedRelationships] = useState<any[]>([]);

  const storyRowDraft = storyDraftKey({
    title,
    slug,
    summary,
    body,
    category,
    tags,
    year,
    dateRange,
    neighborhood,
    hero360Url,
    thumbnail360Url,
    neighborhood360Url,
    sponsor360Url,
    sponsorFlatUrl,
    sponsorName,
    sponsorLink,
    sponsorAltText,
    isPublished,
    isFrozen,
  });
  const relationshipDraft = storyRelationshipsKey(selectedRelationships);
  const { initialize, ready, update } = protection;
  const initialStoryRowDraft = storyDraftKey({
    title: "",
    slug: "",
    summary: "",
    body: "",
    category: "",
    tags: "",
    year: null,
    dateRange: "",
    neighborhood: "",
    hero360Url: "",
    thumbnail360Url: "",
    neighborhood360Url: "",
    sponsor360Url: "",
    sponsorFlatUrl: "",
    sponsorName: "",
    sponsorLink: "",
    sponsorAltText: "",
    isPublished: false,
    isFrozen: false,
  });
  const initialRelationshipDraft = storyRelationshipsKey([]);

  useEffect(() => {
    if (loading || !cityId || ready) return;
    initialize({
      "story-row": initialStoryRowDraft,
      relationships: initialRelationshipDraft,
    });
  }, [
    cityId,
    initialize,
    initialRelationshipDraft,
    initialStoryRowDraft,
    loading,
    ready,
  ]);

  useEffect(() => {
    if (!ready) return;
    update("story-row", storyRowDraft);
    update("relationships", relationshipDraft);
  }, [ready, relationshipDraft, storyRowDraft, update]);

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

      // Neighborhood dropdown
      const { data: neighborhoodList } = await supabase
        .from("civic_neighborhoods")
        .select("name")
        .eq("city_id", city.id)
        .order("name");

      setNeighborhoods(neighborhoodList || []);

      // Events
      const { data: eventList } = await supabase
        .from("civic_events")
        .select("id, name")
        .eq("city_id", city.id)
        .order("name");

      setEvents(eventList || []);

      // Entities
      const { data: entityList } = await supabase
        .from("civic_entities")
        .select("id, name")
        .eq("city_id", city.id)
        .order("name");

      setEntities(entityList || []);

      // Artifacts
      const { data: artifactList } = await supabase
        .from("civic_artifacts")
        .select("id, title")
        .eq("city_id", city.id)
        .order("title");

      setArtifacts(artifactList || []);

      // Stories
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

  function report360Upload(
    filename: "hero360" | "thumbnail360" | "neighborhood360",
    state: "saving" | "saved" | "failed" | "unconfirmed",
    url?: string,
  ) {
    const domainByFilename: Record<
      typeof filename,
      StoryUploadDomain
    > = {
      hero360: "media-upload-hero-360",
      thumbnail360: "media-upload-thumbnail-360",
      neighborhood360: "media-upload-neighborhood-360",
    };
    return protection.uploadState(domainByFilename[filename], state, url);
  }

  async function handleSave() {
    if (!cityId || !protection.ready || !protection.adapter.canStartSave()) return;
    setOperationBusy(true);
    setSaveError(null);
    const submittedRow = storyRowDraft;
    const submittedSlug = slug;
    const submittedRelationships = selectedRelationships.map(
      ({ to_type, to_id }) => ({ to_type, to_id }),
    );
    const submittedRelationshipKey = storyRelationshipsKey(submittedRelationships);
    const rowData = {
        city_id: cityId,

        // Basics
        title,
        slug,
        summary,
        body,
        category,
        tags: tags ? tags.split(",").map((t) => t.trim()) : [],

        // Metadata
        year,
        date_range: dateRange,
        neighborhood,

        // 360° Media
        hero_360_url: hero360Url,
        thumbnail_360_url: thumbnail360Url,
        neighborhood_360_url: neighborhood360Url,

        // Sponsorship
        sponsor_360_url: sponsor360Url,
        sponsor_flat_url: sponsorFlatUrl,
        sponsor_name: sponsorName,
        sponsor_link: sponsorLink,
        sponsor_alt_text: sponsorAltText,

        // Publish
        is_published: isPublished,
        is_frozen: isFrozen,
      };

    let storyId = storyCreatedId;
    if (!storyId) {
      protection.adapter.begin("story-row");
      try {
        const { data: newStory, error } = await supabase
          .from("civic_stories")
          .insert(rowData)
          .select("id")
          .single();

        if (error || !newStory) {
          if (error) console.error("Story create failed:", error);
          protection.adapter.failDraft(
            "story-row",
            !error || isAmbiguousStoryOutcome(error),
          );
          setSaveError(
            error?.message ?? "Story creation outcome is unknown. Do not retry until it is verified.",
          );
          return;
        }

        storyId = newStory.id;
        setStoryCreatedId(storyId);
        protection.adapter.confirmDraft("story-row", submittedRow);
      } catch (error) {
        console.error("Story create outcome is unknown:", error);
        protection.adapter.failDraft("story-row", true);
        setSaveError("Story creation outcome is unknown. Do not retry until it is verified.");
        return;
      } finally {
        setOperationBusy(false);
      }
    } else {
      protection.adapter.begin("story-row");
      try {
        const { data: updatedStory, error } = await supabase
          .from("civic_stories")
          .update(rowData)
          .eq("id", storyId)
          .select("id")
          .single();

        if (error || !updatedStory) {
          if (error) console.error("Story update failed:", error);
          protection.adapter.failDraft(
            "story-row",
            !error || isAmbiguousStoryOutcome(error),
          );
          setSaveError(
            error?.message ?? "Story save outcome is unknown. Verify the Story before retrying.",
          );
          return;
        }

        protection.adapter.confirmDraft("story-row", submittedRow);
      } catch (error) {
        console.error("Story update outcome is unknown:", error);
        protection.adapter.failDraft("story-row", true);
        setSaveError("Story save outcome is unknown. Verify the Story before retrying.");
        return;
      } finally {
        setOperationBusy(false);
      }
    }

    if (!storyId) {
      setSaveError("The Story ID was not confirmed; relationship saving is blocked.");
      return;
    }

    const storyUrlReferences = {
      "media-upload-hero-360": hero360Url,
      "media-upload-thumbnail-360": thumbnail360Url,
      "media-upload-neighborhood-360": neighborhood360Url,
    } as const;
    for (const [domain, url] of Object.entries(storyUrlReferences) as [
      StoryUploadDomain,
      string,
    ][]) {
      protection.confirmUploadReference(domain, url);
    }

    protection.adapter.begin("relationships");
    try {
      await replaceStoryRelationships(
        supabase,
        storyId,
        submittedRelationships,
      );
      protection.adapter.confirmDraft("relationships", submittedRelationshipKey);
    } catch (error) {
      console.error("Story relationship replacement failed:", error);
      try {
        const persisted = await loadStoryRelationships(supabase, storyId);
        protection.adapter.reconcileDraft(
          "relationships",
          storyRelationshipsKey(persisted),
          submittedRelationshipKey,
        );
        setSaveError(
          "The relationship write did not complete as requested. The current saved set was reloaded; review it before saving again.",
        );
      } catch (readError) {
        console.error("Story relationship result could not be verified:", readError);
        protection.adapter.failDraft("relationships", true);
        setSaveError(
          "The relationship save result is unknown. Do not retry until the saved set can be reloaded.",
        );
      }
      return;
    } finally {
      setOperationBusy(false);
    }

    if (navigate("save-redirect")) {
      router.push(`/${citySlug}/stories/${submittedSlug}/edit`);
    }
  }

  function handleCancel() {
    if (navigate("cancel")) router.push(`/${citySlug}/stories`);
  }

  if (loading) return <div className="p-6">Loading…</div>;
  if (!cityId) return <p className="p-6" role="alert">City not found.</p>;

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <h1 className="text-3xl font-bold">Create Story</h1>
      <StoryProtectionStatus />
      {saveError && <p role="alert" className="text-red-700">{saveError}</p>}

      <StoryBasicsForm
        title={title}
        setTitle={setTitle}
        slug={slug}
        setSlug={setSlug}
        summary={summary}
        setSummary={setSummary}
        body={body}
        setBody={setBody}
        category={category}
        setCategory={setCategory}
        tags={tags}
        setTags={setTags}
        categoryOptions={[
          "History",
          "Culture",
          "People",
          "Neighborhood",
          "Event",
        ]}
      />

      {/* Neighborhood Dropdown */}
      <select
        className="border p-2 w-full"
        value={neighborhood}
        onChange={(e) => setNeighborhood(e.target.value)}
      >
        <option value="">Select Neighborhood</option>
        {neighborhoods.map((n) => (
          <option key={n.name} value={n.name}>
            {n.name}
          </option>
        ))}
      </select>

      <StoryMetadataForm
        year={year}
        setYear={setYear}
        dateRange={dateRange}
        setDateRange={setDateRange}
        neighborhood={neighborhood}
        setNeighborhood={setNeighborhood}
      />

      <Story360Form
        hero360Url={hero360Url}
        setHero360Url={setHero360Url}
        thumbnail360Url={thumbnail360Url}
        setThumbnail360Url={setThumbnail360Url}
        neighborhood360Url={neighborhood360Url}
        setNeighborhood360Url={setNeighborhood360Url}
        citySlug={citySlug}
        slug={slug}
        onUploadStateChange={report360Upload}
      />

      <StorySponsorForm
        sponsor360Url={sponsor360Url}
        setSponsor360Url={setSponsor360Url}
        sponsorFlatUrl={sponsorFlatUrl}
        setSponsorFlatUrl={setSponsorFlatUrl}
        sponsorName={sponsorName}
        setSponsorName={setSponsorName}
        sponsorLink={sponsorLink}
        setSponsorLink={setSponsorLink}
        sponsorAltText={sponsorAltText}
        setSponsorAltText={setSponsorAltText}
      />

      <RelationshipSelector
        fromType="story"
        fromId={null}
        availableTargets={[
          { type: "event", label: "Events", items: events },
          { type: "entity", label: "Entities", items: entities },
          { type: "artifact", label: "Artifacts", items: artifacts },
          { type: "story", label: "Stories", items: stories },
        ]}
        initialRelationships={[]}
        onChange={setSelectedRelationships}
      />

      <StoryPublishForm
        isPublished={isPublished}
        setIsPublished={setIsPublished}
      />

      {/* Frozen checkbox */}
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={isFrozen}
          onChange={(e) => setIsFrozen(e.target.checked)}
        />
        Frozen
      </label>

      <button
        onClick={handleSave}
        disabled={!protection.ready || operationBusy || !protection.adapter.canStartSave()}
        className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
      >
        {storyCreatedId ? "Save remaining Story changes" : "Create Story"}
      </button>

      <button
        onClick={handleCancel}
        disabled={operationBusy}
        className="bg-gray-300 text-gray-800 px-4 py-2 rounded hover:bg-gray-400"
      >
        Cancel
      </button>
    </div>
  );
}
