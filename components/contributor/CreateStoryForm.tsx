"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase/client";

export default function CreateStoryForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  async function createStory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsCreating(true);

    const supabase = createBrowserClient();
    const { data: storyId, error: createError } = await supabase.rpc(
      "create_contributor_story_draft",
      { p_title: title },
    );

    if (createError) {
      setError(createError.message);
      setIsCreating(false);
      return;
    }
    if (!storyId) {
      setError("The story draft was not created. Please try again.");
      setIsCreating(false);
      return;
    }

    router.push(`/contributor/stories/${storyId}`);
    router.refresh();
  }

  return (
    <form onSubmit={createStory} className="space-y-4">
      <div>
        <label htmlFor="story-title" className="mb-1 block text-sm font-medium">Title</label>
        <input
          id="story-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          required
          maxLength={200}
          className="w-full rounded-md border border-slate-300 px-3 py-2"
        />
      </div>
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
      <button
        type="submit"
        disabled={isCreating}
        className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {isCreating ? "Creating…" : "Create Draft"}
      </button>
    </form>
  );
}
