"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase/client";
import {
  StoriesProtectionBoundary,
  StoryProtectionStatus,
  useStoriesNavigation,
  useStoryProtection,
} from "@/components/admin/protection/StoriesProtection";
import {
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

export default function EditStoryPage({
  params,
}: {
  params: { citySlug: string; storySlug: string };
}) {
  return (
    <StoriesProtectionBoundary>
      <EditStoryForm params={params} />
    </StoriesProtectionBoundary>
  );
}

function EditStoryForm({
  params,
}: {
  params: { citySlug: string; storySlug: string };
}) {
  const { citySlug, storySlug } = params;
  const router = useRouter();
  const navigate = useStoriesNavigation();
  const protection = useStoryProtection(
    `stories:${citySlug}:edit:${storySlug}`,
  );

  const [supabase] = useState(createBrowserClient);

  const [loading, setLoading] = useState(true);
  const [cityId, setCityId] = useState<string | null>(null);
  const [storyId, setStoryId] = useState<string | null>(null);
  const [previouslyPublished, setPreviouslyPublished] = useState(false);
  const [relationshipLoadError, setRelationshipLoadError] = useState<string | null>(null);
  const [baselineReady, setBaselineReady] = useState(false);
  const [storyRowBaseline, setStoryRowBaseline] = useState<string | null>(null);
  const [relationshipBaseline, setRelationshipBaseline] = useState<string | null>(null);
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

  useEffect(() => {
    if (
      !baselineReady ||
      ready ||
      storyRowBaseline === null ||
      relationshipBaseline === null
    ) {
      return;
    }
    initialize({
      "story-row": storyRowBaseline,
      relationships: relationshipBaseline,
    });
  }, [
    baselineReady,
    initialize,
    relationshipBaseline,
    ready,
    storyRowBaseline,
  ]);

  useEffect(() => {
    if (!ready) return;
    update("story-row", storyRowDraft);
    update("relationships", relationshipDraft);
  }, [ready, relationshipDraft, storyRowDraft, update]);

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

      // Load story
      const { data: story } = await supabase
        .from("civic_stories")
        .select("*")
        .eq("slug", storySlug)
        .eq("city_id", city.id)
        .single();

      if (!story) {
        setLoading(false);
        return;
      }

      setStoryId(story.id);
      setPreviouslyPublished(story.published_at !== null || story.published_by !== null);

      // Populate fields
      setTitle(story.title);
      setSlug(story.slug);
      setSummary(story.summary || "");
      setBody(story.body || "");
      setCategory(story.category || "");
      setTags((story.tags || []).join(", "));
      setYear(story.year || null);
      setDateRange(story.date_range || "");
      setNeighborhood(story.neighborhood || "");

      setHero360Url(story.hero_360_url || "");
      setThumbnail360Url(story.thumbnail_360_url || "");
      setNeighborhood360Url(story.neighborhood_360_url || "");

      setSponsor360Url(story.sponsor_360_url || "");
      setSponsorFlatUrl(story.sponsor_flat_url || "");
      setSponsorName(story.sponsor_name || "");
      setSponsorLink(story.sponsor_link || "");
      setSponsorAltText(story.sponsor_alt_text || "");

      setIsPublished(story.is_published || false);
      setIsFrozen(story.is_frozen || false);
      setStoryRowBaseline(
        storyDraftKey({
          title: story.title,
          slug: story.slug,
          summary: story.summary || "",
          body: story.body || "",
          category: story.category || "",
          tags: (story.tags || []).join(", "),
          year: story.year || null,
          dateRange: story.date_range || "",
          neighborhood: story.neighborhood || "",
          hero360Url: story.hero_360_url || "",
          thumbnail360Url: story.thumbnail_360_url || "",
          neighborhood360Url: story.neighborhood_360_url || "",
          sponsor360Url: story.sponsor_360_url || "",
          sponsorFlatUrl: story.sponsor_flat_url || "",
          sponsorName: story.sponsor_name || "",
          sponsorLink: story.sponsor_link || "",
          sponsorAltText: story.sponsor_alt_text || "",
          isPublished: story.is_published || false,
          isFrozen: story.is_frozen || false,
        }),
      );

      // Neighborhood dropdown
      const { data: neighborhoodList } = await supabase
        .from("civic_neighborhoods")
        .select("name")
        .eq("city_id", city.id)
        .order("name");

      setNeighborhoods(neighborhoodList || []);

      // Load related civic objects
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

      const { data: artifactList } = await supabase
        .from("civic_artifacts")
        .select("id, title")
        .eq("city_id", city.id)
        .order("title");

      setArtifacts(artifactList || []);

      const { data: storyList } = await supabase
        .from("civic_stories")
        .select("id, title")
        .eq("city_id", city.id)
        .order("title");

      setStories(storyList || []);

      try {
        const unified = await loadStoryRelationships(supabase, story.id);
        setSelectedRelationships(unified);
        setRelationshipBaseline(storyRelationshipsKey(unified));
        setRelationshipLoadError(null);
        setBaselineReady(true);
      } catch (error) {
        console.error("Unable to load the complete Story relationship set:", error);
        setRelationshipLoadError(
          "Story relationships could not be loaded completely. Saving is disabled until the relationship set can be verified.",
        );
      }

      setLoading(false);
    }

    load();
  }, [citySlug, storySlug, supabase]);

  async function retryRelationshipLoad() {
    if (!storyId) return;
    setRelationshipLoadError(null);
    try {
      const relationships = await loadStoryRelationships(supabase, storyId);
      setSelectedRelationships(relationships);
      setRelationshipBaseline(storyRelationshipsKey(relationships));
      setBaselineReady(true);
    } catch (error) {
      console.error("Unable to load the complete Story relationship set:", error);
      setRelationshipLoadError(
        "Story relationships are still unavailable. No clean baseline was established.",
      );
    }
  }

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
    if (
      !storyId ||
      !protection.ready ||
      !protection.adapter.canStartSave()
    ) {
      return;
    }
    setOperationBusy(true);
    setSaveError(null);
    const submittedRow = storyRowDraft;
    const submittedSlug = slug;
    const submittedRelationships = selectedRelationships.map(
      ({ to_type, to_id }) => ({ to_type, to_id }),
    );
    const submittedRelationshipKey = storyRelationshipsKey(submittedRelationships);
    const rowData = {
        title,
        slug,
        summary,
        body,
        category,
        tags: tags ? tags.split(",").map((t) => t.trim()) : [],
        year,
        date_range: dateRange,
        neighborhood,

        hero_360_url: hero360Url,
        thumbnail_360_url: thumbnail360Url,
        neighborhood_360_url: neighborhood360Url,

        sponsor_360_url: sponsor360Url,
        sponsor_flat_url: sponsorFlatUrl,
        sponsor_name: sponsorName,
        sponsor_link: sponsorLink,
        sponsor_alt_text: sponsorAltText,

        is_frozen: isFrozen,
      };

    protection.adapter.begin("story-row");
    try {
      const response = await fetch(`/api/admin/stories/${encodeURIComponent(storyId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(rowData),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.result) {
        protection.adapter.failDraft(
          "story-row",
          response.status >= 500,
        );
        setSaveError(
          body?.error ?? "Story save outcome is unknown. Verify the Story before retrying.",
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
      router.push(`/${citySlug}/stories/${submittedSlug}`);
    }
  }

  async function handleDelete() {
    if (!confirm("Are you sure you want to delete this story? This cannot be undone.")) {
      return;
    }
    if (!navigate("cancel", { abandon: false })) return;
    if (!storyId) return;

    const response = await fetch(`/api/admin/stories/${encodeURIComponent(storyId)}`, {
      method: "DELETE",
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || !body?.result) {
      console.error(body?.error ?? "Error deleting story.");
      alert(body?.error ?? "Error deleting story.");
      return;
    }

    if (
      navigate("router-push", {
        alreadyConfirmedLeave: true,
        abandon: true,
      })
    ) {
      router.push(`/${citySlug}/stories`);
    }
  }

  function handleCancel() {
    if (navigate("cancel")) router.push(`/${citySlug}/stories`);
  }

  if (loading) return <div className="p-6">Loading…</div>;
  if (!storyId) return <div className="p-6">Story not found</div>;
  if (!baselineReady) {
    return (
      <div className="p-6 space-y-3">
        <p role="alert">{relationshipLoadError ?? "Loading Story relationships…"}</p>
        {relationshipLoadError && (
          <button type="button" onClick={retryRelationshipLoad}>
            Retry relationship load
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <h1 className="text-3xl font-bold">Edit Story</h1>
      <StoryProtectionStatus />
      {saveError && <p role="alert" className="text-red-700">{saveError}</p>}
      {storyId && <a className="text-blue-600 underline" href={`/${citySlug}/panoramas/story/${storyId}`}>Manage panoramas</a>}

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
        setDateRange={setDateRange} neighborhood={""} setNeighborhood={function (neighborhood: string): void {
          throw new Error("Function not implemented.");
        } }      />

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
        fromId={storyId}
        availableTargets={[
          { type: "event", label: "Events", items: events },
          { type: "entity", label: "Entities", items: entities },
          { type: "artifact", label: "Artifacts", items: artifacts },
          { type: "story", label: "Stories", items: stories },
        ]}
        initialRelationships={selectedRelationships}
        onChange={setSelectedRelationships}
      />

      <StoryPublishForm
        isPublished={isPublished}
        previouslyPublished={previouslyPublished}
        storyId={storyId}
        cityId={cityId}
        canPublish
        canSubmit={
          protection.ready &&
          storyRowDraft === storyRowBaseline &&
          relationshipDraft === relationshipBaseline &&
          !operationBusy &&
          protection.adapter.canStartSave()
        }
        onPublished={() => {
          const publishedDraft = storyDraftKey({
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
            isPublished: true,
            isFrozen,
          });
          protection.adapter.confirmDraft("story-row", publishedDraft);
          setStoryRowBaseline(publishedDraft);
          setIsPublished(true);
          setPreviouslyPublished(true);
          router.refresh();
        }}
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
        disabled={operationBusy || !protection.ready || !protection.adapter.canStartSave()}
        className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
      >
        Save Changes
      </button>

      <button
        onClick={handleDelete}
        className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700"
      >
        Delete Story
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
