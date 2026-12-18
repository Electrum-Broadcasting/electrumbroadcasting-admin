import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getAdminContextOrNull } from "@/lib/admin/context";
import { canAccessCity } from "@/lib/admin/permissions";
import { isValidCityId } from "@/lib/admin/guards";
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";

export async function PATCH(
  request: Request,
  { params }: { params: { storyId: string } },
) {
  const admin = await getAdminContextOrNull();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["CEO", "PLATFORM_ADMIN", "CITY_ADMIN"].includes(admin.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!isValidCityId(params.storyId)) {
    return NextResponse.json({ error: "Invalid Story ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const storyData = { ...(body as Record<string, unknown>) };
  delete storyData.city_id;
  delete storyData.is_frozen;
  delete storyData.is_published;
  if (typeof storyData.title !== "string" || !storyData.title.trim()) {
    return NextResponse.json({ error: "Story title is required" }, { status: 400 });
  }

  const service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: story, error: storyError } = await service
    .from("civic_stories")
    .select("id,city_id")
    .eq("id", params.storyId)
    .maybeSingle();
  if (storyError) {
    console.error("Failed to resolve Story:", storyError);
    return NextResponse.json({ error: "Unable to resolve Story" }, { status: 500 });
  }
  if (!story) return NextResponse.json({ error: "Story not found" }, { status: 404 });
  if (!story.city_id || !canAccessCity(admin, story.city_id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data, error } = await service.rpc("admin_mutate_civic_story", {
    p_actor_admin_id: admin.id,
    p_actor_auth_uid: admin.auth_uid,
    p_expected_city_id: story.city_id,
    p_operation: "edit",
    p_story_id: params.storyId,
    p_story_data: storyData,
  });
  if (error) {
    console.error("Guarded Story edit failed:", error);
    if (error.message?.includes("protected")) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error.message?.includes("outside") || error.message?.includes("authorized")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json({ error: "Story edit failed or could not be confirmed" }, { status: 500 });
  }
  if (!data || typeof data !== "object" || data.story_id !== params.storyId) {
    return NextResponse.json({ error: "Story edit outcome is unconfirmed" }, { status: 502 });
  }
  return NextResponse.json({ result: data });
}

export async function DELETE(
  _request: Request,
  { params }: { params: { storyId: string } },
) {
  const admin = await getAdminContextOrNull();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["CEO", "PLATFORM_ADMIN", "CITY_ADMIN"].includes(admin.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!isValidCityId(params.storyId)) {
    return NextResponse.json({ error: "Invalid Story ID" }, { status: 400 });
  }

  const service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: story, error } = await service
    .from("civic_stories")
    .select("id,city_id")
    .eq("id", params.storyId)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Unable to resolve Story" }, { status: 500 });
  if (!story) return NextResponse.json({ error: "Story not found" }, { status: 404 });
  if (!story.city_id || !canAccessCity(admin, story.city_id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data, error: rpcError } = await service.rpc("admin_mutate_civic_story", {
    p_actor_admin_id: admin.id,
    p_actor_auth_uid: admin.auth_uid,
    p_expected_city_id: story.city_id,
    p_operation: "delete",
    p_story_id: params.storyId,
    p_story_data: {},
  });
  if (rpcError) {
    console.error("Guarded Story delete failed:", rpcError);
    if (rpcError.message?.includes("protected")) {
      return NextResponse.json({ error: rpcError.message }, { status: 409 });
    }
    return NextResponse.json({ error: "Story delete failed" }, { status: 500 });
  }
  if (!data || typeof data !== "object" || data.story_id !== params.storyId) {
    return NextResponse.json({ error: "Story delete outcome is unconfirmed" }, { status: 502 });
  }
  return NextResponse.json({ result: data });
}
