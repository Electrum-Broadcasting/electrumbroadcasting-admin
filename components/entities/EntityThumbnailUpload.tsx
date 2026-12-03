"use client";

import { useState } from "react";
import { createBrowserClient } from "@/lib/supabase/client";
import type { EntityUploadObserver } from "./uploadProtection";

export default function EntityThumbnailUpload({
  slug,
  citySlug,
  thumbnailUrl,
  setThumbnailUrl,
  protection,
}: {
  slug: string;
  citySlug: string;
  thumbnailUrl: string;
  setThumbnailUrl: (url: string) => void;
  protection: EntityUploadObserver;
}) {
  const supabase = createBrowserClient();

  const [uploading, setUploading] = useState(false);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !slug || !protection.start()) return;
    const filePath = `entities/${slug}/thumbnail-${Date.now()}.jpg`;
    try {
      setUploading(true);

      const { data, error } = await supabase.storage
        .from("universal-media")
        .upload(filePath, file, { upsert: true });

      if (error) {
        console.error(error);
        protection.unknown(filePath);
        alert(`Upload outcome is unconfirmed. Verify ${filePath} before retrying.`);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from("universal-media")
        .getPublicUrl(filePath);

      setThumbnailUrl(publicUrlData.publicUrl);
      protection.confirm();
    } catch (error) {
      console.error("Thumbnail upload outcome is unconfirmed:", error);
      protection.unknown(filePath);
      alert(`Upload outcome is unconfirmed. Verify ${filePath} before retrying.`);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <label className="font-semibold">Thumbnail</label>

      {thumbnailUrl && (
        <img
          src={thumbnailUrl}
          alt="Thumbnail"
          className="w-48 h-48 object-cover rounded border"
        />
      )}

      {thumbnailUrl && (
        <button
          className="bg-red-600 text-white px-3 py-1 rounded"
          onClick={() => setThumbnailUrl("")}
        >
          Remove
        </button>
      )}

      <input
        type="file"
        accept="image/*"
        disabled={!slug || uploading}
        onChange={handleUpload}
        className="border p-2 w-full"
      />

      {!slug && (
        <div className="text-sm text-red-600">
          Enter a slug before uploading media.
        </div>
      )}
    </div>
  );
}
