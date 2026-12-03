"use client";

import { useState } from "react";
import { createBrowserClient } from "@/lib/supabase/client";
import type { EntityUploadObserver } from "./uploadProtection";

export default function EntityHero360Upload({
  slug,
  citySlug,
  hero360Url,
  setHero360Url,
  protection,
}: {
  slug: string;
  citySlug: string;
  hero360Url: string;
  setHero360Url: (url: string) => void;
  protection: EntityUploadObserver;
}) {
  const supabase = createBrowserClient();

  const [uploading, setUploading] = useState(false);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !slug || !protection.start()) return;
    const filePath = `entities/${slug}/hero360-${Date.now()}.jpg`;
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

      setHero360Url(publicUrlData.publicUrl);
      protection.confirm();
    } catch (error) {
      console.error("Hero 360 upload outcome is unconfirmed:", error);
      protection.unknown(filePath);
      alert(`Upload outcome is unconfirmed. Verify ${filePath} before retrying.`);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <label className="font-semibold">Hero 360° Image</label>

      {hero360Url && (
        <img
          src={hero360Url}
          alt="Hero 360"
          className="w-full max-w-xl rounded border"
        />
      )}

      {hero360Url && (
        <button
          className="bg-red-600 text-white px-3 py-1 rounded"
          onClick={() => setHero360Url("")}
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
