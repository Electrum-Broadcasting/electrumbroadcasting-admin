"use client";

interface StoryHeroImageFormProps {
  heroImageUrl: string;
  setHeroImageUrl: (url: string) => void;
  citySlug: string;
  slug: string;
  onUploadStateChange?: (
    state: "saving" | "saved" | "failed" | "unconfirmed",
    url?: string,
  ) => boolean | void;
}

export default function StoryHeroImageForm({
  heroImageUrl,
  setHeroImageUrl,
  citySlug,
  slug,
  onUploadStateChange,
}: StoryHeroImageFormProps) {
  async function uploadHeroImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);
    formData.append("citySlug", citySlug);
    formData.append("slug", slug);

    if (!onUploadStateChange) {
      const response = await fetch("/api/upload/story-image", {
        method: "POST",
        body: formData,
      });
      const { url, error } = await response.json();
      if (error) {
        console.error(error);
        alert("Error uploading hero image.");
        return;
      }
      setHeroImageUrl(url);
      return;
    }

    if (onUploadStateChange?.("saving") === false) return;
    let response: Response;
    try {
      response = await fetch("/api/upload/story-image", {
        method: "POST",
        body: formData,
      });
    } catch (error) {
      console.error("Story hero upload outcome is unknown:", error);
      onUploadStateChange?.("unconfirmed");
      alert("The upload result is unknown. Verify it before uploading again.");
      return;
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch (error) {
      console.error("Story hero upload response could not be verified:", error);
      onUploadStateChange?.("unconfirmed");
      alert("The upload result is unknown. Verify it before uploading again.");
      return;
    }

    if (typeof payload !== "object" || payload === null) {
      onUploadStateChange?.("unconfirmed");
      alert("The upload result is unknown. Verify it before uploading again.");
      return;
    }
    const error = "error" in payload ? payload.error : undefined;
    const url = "url" in payload ? payload.url : undefined;
    if (!response.ok || error) {
      console.error(error ?? `Story hero upload failed (${response.status}).`);
      onUploadStateChange?.(
        response.status >= 500 ? "unconfirmed" : "failed",
      );
      alert("Error uploading hero image.");
      return;
    }

    if (typeof url !== "string" || !url) {
      onUploadStateChange?.("unconfirmed");
      alert("The upload result is unknown. Verify it before uploading again.");
      return;
    }

    setHeroImageUrl(url);
    onUploadStateChange?.("saved", url);
  }

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">Hero Image</h2>

      <div className="space-y-2">
        <label className="font-medium">Hero Image</label>

        <input
          type="file"
          accept="image/*"
          className="w-full border p-2 rounded"
          onChange={uploadHeroImage}
        />

        {heroImageUrl && (
          <img
            src={heroImageUrl}
            alt="Hero preview"
            className="w-full h-auto rounded border"
          />
        )}
      </div>
    </section>
  );
}
