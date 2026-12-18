import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

export type StoryRelationship = {
  from_type: string;
  from_id: string;
  to_type: string;
  to_id: string;
};

const PAGE_SIZE = 1000;

export async function loadStoryRelationships(
  supabase: SupabaseClient<Database>,
  storyId: string,
): Promise<StoryRelationship[]> {
  const relationships: StoryRelationship[] = [];
  const seen = new Set<string>();
  let offset = 0;
  let expectedCount: number | null = null;

  while (expectedCount === null || relationships.length < expectedCount) {
    const { data, error, count } = await supabase
      .from("civic_relationships")
      .select("from_type, from_id, to_type, to_id", { count: "exact" })
      .eq("from_type", "story")
      .eq("from_id", storyId)
      .order("to_type")
      .order("to_id")
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) throw error;
    if (!Array.isArray(data)) {
      throw new Error("Story relationships did not return a complete record set.");
    }
    if (count === null) {
      throw new Error("Story relationship count was not confirmed.");
    }
    if (expectedCount !== null && count !== expectedCount) {
      throw new Error("Story relationship count changed while loading.");
    }
    expectedCount = count;

    for (const relationship of data) {
      if (
        relationship.from_type !== "story" ||
        relationship.from_id !== storyId ||
        typeof relationship.to_type !== "string" ||
        typeof relationship.to_id !== "string"
      ) {
        throw new Error("Story relationship data was incomplete or invalid.");
      }
      const key = `${relationship.to_type}\u0000${relationship.to_id}`;
      if (seen.has(key)) {
        throw new Error("Story relationship snapshot contains duplicate edges.");
      }
      seen.add(key);
    }

    relationships.push(...data);
    if (data.length < PAGE_SIZE) break;
    offset += data.length;
  }

  if (expectedCount !== relationships.length) {
    throw new Error("Story relationship load was incomplete.");
  }
  return relationships;
}

export async function replaceStoryRelationships(
  supabase: SupabaseClient<Database>,
  storyId: string,
  selected: readonly Pick<StoryRelationship, "to_type" | "to_id">[],
) {
  const unique = new Set<string>();
  const rows = selected.map(({ to_type, to_id }) => {
    if (!to_type || !to_id) {
      throw new Error("A Story relationship is missing its target type or ID.");
    }
    const key = `${to_type}\u0000${to_id}`;
    if (unique.has(key)) {
      throw new Error("Duplicate Story relationships cannot be saved.");
    }
    unique.add(key);
    return {
      from_type: "story",
      from_id: storyId,
      to_type,
      to_id,
    };
  });

  const targets = rows.map(({ to_type, to_id }) => ({ type: to_type, id: to_id }));
  const response = await fetch(
    `/api/admin/stories/${encodeURIComponent(storyId)}/relationships`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targets }),
    },
  );
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? "Story relationship update failed");
  }
  const body = await response.json();
  if (!body.result) {
    throw new Error("Story relationship update outcome is unconfirmed");
  }
}
