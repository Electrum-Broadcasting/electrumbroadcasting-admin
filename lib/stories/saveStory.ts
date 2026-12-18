"use client";


type StoryProtectionCallbacks = {
  onSaveStart: () => void;
  onSaveOutcome: (outcome: {
    status: "saved" | "failed" | "unconfirmed";
    error?: unknown;
  }) => void;
  beforeRedirect: (href: string) => boolean;
};

export async function saveStory({
  storyId,
  citySlug,
  router,

  // Basics
  title,
  slug,
  summary,
  body,
  category,
  tags,

  // Hero
  heroImageUrl,

  // 360°
  hero360Url,
  thumbnail360Url,
  neighborhood360Url,
  inline360Urls,

  // Metadata
  year,
  dateRange,
  neighborhood,

  // Sponsor
  sponsor360Url,
  sponsorFlatUrl,
  sponsorName,
  sponsorLink,
  sponsorAltText,

  // Unified relationships
  existingRelationships,
  protection,
}: {
  storyId: string;
  citySlug: string;
  router: any;
  title: string;
  slug: string;
  summary: string;
  body: string;
  category: string;
  tags: string;
  heroImageUrl: string;
  hero360Url: string;
  thumbnail360Url: string;
  neighborhood360Url: string;
  inline360Urls: string[];
  year: number;
  dateRange: string;
  neighborhood: string;
  sponsor360Url: string;
  sponsorFlatUrl: string;
  sponsorName: string;
  sponsorLink: string;
  sponsorAltText: string;
  existingRelationships: any;
  protection?: StoryProtectionCallbacks;
}) {
  const payload = {
      title,
      slug,
      summary,
      body,
      category,
      tags: tags ? tags.split(",").map((t) => t.trim()) : [],
      year,
      date_range: dateRange,
      neighborhood,

      hero_image_url: heroImageUrl,
      hero_360_url: hero360Url,
      thumbnail_360_url: thumbnail360Url,
      neighborhood_360_url: neighborhood360Url,
      inline_360_urls: inline360Urls,

      sponsor_360_url: sponsor360Url,
      sponsor_flat_url: sponsorFlatUrl,
      sponsor_name: sponsorName,
      sponsor_link: sponsorLink,
      sponsor_alt_text: sponsorAltText,
  };

  if (!protection) {
    try {
      const response = await fetch(`/api/admin/stories/${encodeURIComponent(storyId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        alert(body?.error ?? "Failed to save story");
        return;
      }
    } catch (error) {
      console.error(error);
      alert("Failed to save story");
      return;
    }

    router.push(`/${citySlug}/stories`);
    return;
  }

  protection.onSaveStart();
  let response: Response;
  try {
    response = await fetch(`/api/admin/stories/${encodeURIComponent(storyId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    protection.onSaveOutcome({ status: "unconfirmed", error });
    console.error("Story save outcome is unknown:", error);
    alert("The Story save result is unknown. Verify it before saving again.");
    return;
  }

  let responseBody: { result?: unknown; error?: unknown } | null = null;
  try {
    responseBody = await response.json();
  } catch {
    responseBody = null;
  }
  if (!response.ok || !responseBody?.result) {
    protection.onSaveOutcome({
      status: response.status >= 500 ? "unconfirmed" : "failed",
      error: responseBody?.error,
    });
    if (responseBody?.error) console.error("Story save failed:", responseBody.error);
    alert("Failed to save story");
    return;
  }

  protection.onSaveOutcome({ status: "saved" });

  const href = `/${citySlug}/stories`;
  if (protection.beforeRedirect(href)) router.push(href);
}
