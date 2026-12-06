"use client";

interface Story360FormProps {
  hero360Url: string;
  setHero360Url: (url: string) => void;
  thumbnail360Url: string;
  setThumbnail360Url: (url: string) => void;
  neighborhood360Url: string;
  setNeighborhood360Url: (url: string) => void;
  citySlug: string;
  slug: string;
  onUploadStateChange?: (
    filename: "hero360" | "thumbnail360" | "neighborhood360",
    state: "saving" | "saved" | "failed" | "unconfirmed",
    url?: string,
  ) => boolean | void;
}

export default function Story360Form({
  hero360Url,
  setHero360Url,
  thumbnail360Url,
  setThumbnail360Url,
  neighborhood360Url,
  setNeighborhood360Url,
  citySlug,
  slug,
  onUploadStateChange,
}: Story360FormProps) {
  async function uploadSingle360(
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (url: string) => void,
    filename: "hero360" | "thumbnail360" | "neighborhood360"
  ) {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);
    formData.append("citySlug", citySlug);
    formData.append("slug", slug);
    formData.append("filename", filename);

    if (!onUploadStateChange) {
      const response = await fetch("/api/upload/story-360", {
        method: "POST",
        body: formData,
      });
      const { url, error } = await response.json();
      if (error) {
        console.error(error);
        alert("Error uploading 360° image.");
        return;
      }
      setter(url);
      return;
    }

    if (onUploadStateChange?.(filename, "saving") === false) return;
    let response: Response;
    try {
      response = await fetch("/api/upload/story-360", {
        method: "POST",
        body: formData,
      });
    } catch (error) {
      console.error("Story 360 upload outcome is unknown:", error);
      onUploadStateChange?.(filename, "unconfirmed");
      alert("The upload result is unknown. Verify it before uploading again.");
      return;
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch (error) {
      console.error("Story 360 upload response could not be verified:", error);
      onUploadStateChange?.(filename, "unconfirmed");
      alert("The upload result is unknown. Verify it before uploading again.");
      return;
    }

    if (typeof payload !== "object" || payload === null) {
      onUploadStateChange?.(filename, "unconfirmed");
      alert("The upload result is unknown. Verify it before uploading again.");
      return;
    }
    const error = "error" in payload ? payload.error : undefined;
    const url = "url" in payload ? payload.url : undefined;
    if (!response.ok || error) {
      console.error(error ?? `Story 360 upload failed (${response.status}).`);
      onUploadStateChange?.(
        filename,
        response.status >= 500 ? "unconfirmed" : "failed",
      );
      alert("Error uploading 360° image.");
      return;
    }

    if (typeof url !== "string" || !url) {
      onUploadStateChange?.(filename, "unconfirmed");
      alert("The upload result is unknown. Verify it before uploading again.");
      return;
    }

    setter(url);
    onUploadStateChange?.(filename, "saved", url);
  }

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">360° Visuals</h2>

      {/* Hero 360 */}
      <div className="space-y-2">
        <label className="font-medium">Hero 360° Image</label>
        <input
          type="file"
          accept="image/*"
          className="w-full border p-2 rounded"
          onChange={(e) => uploadSingle360(e, setHero360Url, "hero360")}
        />
        {hero360Url && <img src={hero360Url} className="rounded border" />}
      </div>

      {/* Thumbnail 360 */}
      <div className="space-y-2">
        <label className="font-medium">Thumbnail 360° Image</label>
        <input
          type="file"
          accept="image/*"
          className="w-full border p-2 rounded"
          onChange={(e) =>
            uploadSingle360(e, setThumbnail360Url, "thumbnail360")
          }
        />
        {thumbnail360Url && (
          <img src={thumbnail360Url} className="rounded border" />
        )}
      </div>

      {/* Neighborhood 360 */}
      <div className="space-y-2">
        <label className="font-medium">Neighborhood 360° Image</label>
        <input
          type="file"
          accept="image/*"
          className="w-full border p-2 rounded"
          onChange={(e) =>
            uploadSingle360(e, setNeighborhood360Url, "neighborhood360")
          }
        />
        {neighborhood360Url && (
          <img src={neighborhood360Url} className="rounded border" />
        )}
      </div>
    </section>
  );
}
