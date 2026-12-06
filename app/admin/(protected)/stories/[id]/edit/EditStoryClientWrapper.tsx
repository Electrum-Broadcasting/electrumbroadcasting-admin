"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { saveStory } from "@/lib/stories/saveStory";
import {
  StoriesProtectionBoundary,
  StoryProtectionStatus,
  useStoriesNavigation,
  useStoryProtection,
} from "@/components/admin/protection/StoriesProtection";
import {
  STORY_ADMIN_EDIT_CONFIG,
  storyDraftKey,
} from "@/lib/protection/storiesAdapter";

import StoryBasicsForm from "@/components/stories/StoryBasicsForm";
import StoryHeroImageForm from "@/components/stories/StoryHeroImageForm";
import Story360Form from "@/components/stories/Story360Form";
import StoryEventsForm from "@/components/stories/StoryEventsForm";
import StoryMetadataForm from "@/components/stories/StoryMetadataForm";
import StorySponsorForm from "@/components/stories/StorySponsorForm";
import StoryPublishForm from "@/components/stories/StoryPublishForm";

type EditStoryClientWrapperProps = {
  story: {
    id: string;
    title: string;
    slug: string;
    summary: string;
    body: string;
    category: string;
    tags: string[];
    hero_image_url: string;
    hero_360_url: string;
    thumbnail_360_url: string;
    neighborhood_360_url: string;
    inline_360_urls?: string[];
    year: number;
    date_range: string;
    neighborhood: string;
    sponsor_360_url: string;
    sponsor_flat_url: string;
    sponsor_name: string;
    sponsor_link: string;
    sponsor_alt_text: string;
    is_published: boolean;
  };
  citySlug: string;
};

export default function EditStoryClientWrapper({
  story,
  citySlug,
}: EditStoryClientWrapperProps) {
  return (
    <StoriesProtectionBoundary>
      <ProtectedEditStoryForm story={story} citySlug={citySlug} />
    </StoriesProtectionBoundary>
  );
}

function ProtectedEditStoryForm({
  story,
  citySlug,
}: EditStoryClientWrapperProps) {
  const router = useRouter();
  const navigate = useStoriesNavigation();
  const protection = useStoryProtection(
    `stories:admin-edit:${story.id}`,
    STORY_ADMIN_EDIT_CONFIG,
  );

  // Basics
  const [title, setTitle] = useState(story.title);
  const [slug, setSlug] = useState(story.slug);
  const [summary, setSummary] = useState(story.summary);
  const [body, setBody] = useState(story.body);
  const [category, setCategory] = useState(story.category);
  const [tags, setTags] = useState(story.tags.join(", "));

  // Hero
  const [heroImageUrl, setHeroImageUrl] = useState(story.hero_image_url);

// 360°
const [hero360Url, setHero360Url] = useState(story.hero_360_url);
const [thumbnail360Url, setThumbnail360Url] = useState(story.thumbnail_360_url);
const [neighborhood360Url, setNeighborhood360Url] = useState(story.neighborhood_360_url);

// Keep inline360Urls for saving, but do NOT edit it
const [inline360Urls] = useState(story.inline_360_urls ?? []);

  // Metadata
  const [year, setYear] = useState(story.year);
  const [dateRange, setDateRange] = useState(story.date_range);
  const [neighborhood, setNeighborhood] = useState(story.neighborhood);

  // Sponsor
  const [sponsor360Url, setSponsor360Url] = useState(story.sponsor_360_url);
  const [sponsorFlatUrl, setSponsorFlatUrl] = useState(story.sponsor_flat_url);
  const [sponsorName, setSponsorName] = useState(story.sponsor_name);
  const [sponsorLink, setSponsorLink] = useState(story.sponsor_link);
  const [sponsorAltText, setSponsorAltText] = useState(story.sponsor_alt_text);

  // Publish
  const [isPublished, setIsPublished] = useState(story.is_published);

  const storyRowDraft = storyDraftKey({
    title,
    slug,
    summary,
    body,
    category,
    tags,
    heroImageUrl,
    hero360Url,
    thumbnail360Url,
    neighborhood360Url,
    inline360Urls,
    year,
    dateRange,
    neighborhood,
    sponsor360Url,
    sponsorFlatUrl,
    sponsorName,
    sponsorLink,
    sponsorAltText,
    isPublished,
  });
  const { initialize, ready, update } = protection;

  const initialStoryRowDraft = storyDraftKey({
    title: story.title,
    slug: story.slug,
    summary: story.summary,
    body: story.body,
    category: story.category,
    tags: story.tags.join(", "),
    heroImageUrl: story.hero_image_url,
    hero360Url: story.hero_360_url,
    thumbnail360Url: story.thumbnail_360_url,
    neighborhood360Url: story.neighborhood_360_url,
    inline360Urls: story.inline_360_urls ?? [],
    year: story.year,
    dateRange: story.date_range,
    neighborhood: story.neighborhood,
    sponsor360Url: story.sponsor_360_url,
    sponsorFlatUrl: story.sponsor_flat_url,
    sponsorName: story.sponsor_name,
    sponsorLink: story.sponsor_link,
    sponsorAltText: story.sponsor_alt_text,
    isPublished: story.is_published,
  });

  useEffect(() => {
    initialize({ "story-row": initialStoryRowDraft });
  }, [initialStoryRowDraft, initialize]);

  useEffect(() => {
    if (!ready) return;
    update("story-row", storyRowDraft);
  }, [ready, storyRowDraft, update]);

  function report360Upload(
    filename: "hero360" | "thumbnail360" | "neighborhood360",
    state: "saving" | "saved" | "failed" | "unconfirmed",
    url?: string,
  ) {
    const domainByFilename = {
      hero360: "media-upload-hero-360",
      thumbnail360: "media-upload-thumbnail-360",
      neighborhood360: "media-upload-neighborhood-360",
    } as const;
    return protection.uploadState(domainByFilename[filename], state, url);
  }

  async function handleSave() {
    if (!protection.ready || !protection.adapter.canStartSave()) return;
    const submittedRow = storyRowDraft;
    const submittedReferences = {
      "media-upload-hero-image": heroImageUrl,
      "media-upload-hero-360": hero360Url,
      "media-upload-thumbnail-360": thumbnail360Url,
      "media-upload-neighborhood-360": neighborhood360Url,
    } as const;
    await saveStory({
      storyId: story.id,
      citySlug: citySlug,
      router,

      title,
      slug,
      summary,
      body,
      category,
      tags,

      heroImageUrl,

      hero360Url,
      thumbnail360Url,
      neighborhood360Url,
      inline360Urls,

      year,
      dateRange,
      neighborhood,

      sponsor360Url,
      sponsorFlatUrl,
      sponsorName,
      sponsorLink,
      sponsorAltText,

      isPublished,

      existingRelationships: [],
      protection: {
        onSaveStart: () => protection.adapter.begin("story-row"),
        onSaveOutcome: (outcome) => {
          if (outcome.status === "saved") {
            protection.adapter.confirmDraft("story-row", submittedRow);
            for (const [domain, url] of Object.entries(submittedReferences) as [
              keyof typeof submittedReferences,
              string,
            ][]) {
              protection.confirmUploadReference(domain, url);
            }
            return;
          }
          protection.adapter.failDraft(
            "story-row",
            outcome.status === "unconfirmed",
          );
        },
        beforeRedirect: () => navigate("save-redirect"),
      },
    });
  }

  return (
    <div className="space-y-6">
      <StoryProtectionStatus />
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
      />

      <StoryHeroImageForm
        heroImageUrl={heroImageUrl}
        setHeroImageUrl={setHeroImageUrl}
        citySlug={citySlug}
        slug={slug}
        onUploadStateChange={(state, url) =>
          protection.uploadState("media-upload-hero-image", state, url)
        }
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

      <StoryEventsForm events={[]} />

      <StoryMetadataForm
        year={year}
        setYear={setYear}
        dateRange={dateRange}
        setDateRange={setDateRange}
        neighborhood={neighborhood}
        setNeighborhood={setNeighborhood}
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

      <StoryPublishForm
  isPublished={isPublished}
  setIsPublished={setIsPublished}
/>

<button
  onClick={handleSave}
  disabled={!protection.ready || !protection.adapter.canStartSave()}
  className="px-4 py-2 bg-blue-600 text-white rounded"
>
  Save Story
</button>

    </div>
  );
}
