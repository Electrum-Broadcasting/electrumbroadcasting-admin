"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminContext } from "@/lib/admin/context";
import { createSupabaseServerActionClient } from "@/lib/supabase/server";

export async function editorialAction(formData: FormData) {
  const admin = await getAdminContext();
  if (admin.role !== "EDITOR") redirect("/login?error=Access denied");
  const storyId = String(formData.get("storyId") ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(storyId)) {
    throw new Error("Invalid story ID");
  }
  const action = formData.get("action");
  const notes = String(formData.get("notes") ?? "").trim();
  const path = `/editor/stories/${storyId}`;
  const supabase = createSupabaseServerActionClient();

  if (action !== "claim" && action !== "approve" && action !== "request_revision" && action !== "reject") {
    throw new Error("Invalid editorial action");
  }
  if (action !== "claim" && !notes) redirect(`${path}?error=${encodeURIComponent("Editorial notes are required.")}`);

  const { error } = action === "claim"
    ? await supabase.rpc("claim_civic_story_for_review", { p_story_id: storyId })
    : await supabase.rpc("decide_civic_story_review", { p_story_id: storyId, p_decision: action, p_notes: notes });

  if (error) redirect(`${path}?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/editor");
  revalidatePath(path);
  if (action === "claim") redirect(path);
  redirect("/editor");
}
