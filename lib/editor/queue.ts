import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import { createSupabaseServerActionClient } from "@/lib/supabase/server";

type QueueRow = Database["public"]["Functions"]["get_editorial_review_queue"]["Returns"][number];

export type EditorialStory = QueueRow & {
  city_name: string | null;
  review_notes: string | null;
  blocked: boolean;
};

// The RPC is the authority for which stories the caller may see. Supplement only
// those rows with fields absent from its response, and recheck their assignment.
export async function getEditorialQueue(editorId: string): Promise<EditorialStory[]> {
  const supabase = createSupabaseServerActionClient();
  const { data, error } = await supabase.rpc("get_editorial_review_queue");
  if (error) throw new Error(`Could not load review queue: ${error.message}`);
  const rows: QueueRow[] = data ?? [];
  if (!rows.length) return [];

  const service = createClient<Database>(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const cityIds = Array.from(new Set(rows.flatMap((row) => row.city_id ? [row.city_id] : [])));
  const [storiesResult, citiesResult] = await Promise.all([
    service.from("civic_stories")
      .select("id, city_id, review_status, editor_id, safety_hold, is_frozen, review_notes")
      .in("id", rows.map((row) => row.story_id)),
    cityIds.length
      ? service.from("cities").select("id, name").in("id", cityIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (storiesResult.error) throw new Error(`Could not load story review details: ${storiesResult.error.message}`);
  if (citiesResult.error) throw new Error(`Could not load queue cities: ${citiesResult.error.message}`);

  const details = new Map(storiesResult.data.map((story) => [story.id, story]));
  const cities = new Map(citiesResult.data.map((city) => [city.id, city.name]));
  return rows.flatMap((row) => {
    const story = details.get(row.story_id);
    if (!story || story.city_id !== row.city_id || story.review_status !== row.review_status ||
        (story.review_status === "in_review" && story.editor_id !== editorId)) return [];
    return [{
      ...row,
      city_name: row.city_id ? cities.get(row.city_id) ?? null : null,
      review_notes: story.review_notes,
      blocked: Boolean(story.safety_hold || story.is_frozen),
    }];
  });
}

export function aiStatus(value: string): string {
  switch (value) {
    case "awaiting_ai": return "Awaiting AI Review";
    case "completed": return "Completed";
    case "failed": return "AI Review Failed";
    case "not_requested": return "Not Requested";
    default: return `Unknown (${value})`;
  }
}

export function recommendation(value: string | null): string {
  switch (value) {
    case "ready": return "Editorial Ready";
    case "needs_attention": return "Needs Attention";
    case "inconclusive": return "Inconclusive";
    case null: return "Not available";
    default: return value;
  }
}
