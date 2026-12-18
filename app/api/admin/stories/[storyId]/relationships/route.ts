import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getAdminContextOrNull } from "@/lib/admin/context";
import { canAccessCity } from "@/lib/admin/permissions";
import { isValidCityId } from "@/lib/admin/guards";
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";

export async function POST(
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
  if (!body || typeof body !== "object" || Array.isArray(body)
      || !Array.isArray((body as Record<string, unknown>).targets)) {
    return NextResponse.json({ error: "Invalid relationship request" }, { status: 400 });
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

  const { data, error: rpcError } = await service.rpc(
    "admin_replace_civic_story_relationships",
    {
      p_actor_admin_id: admin.id,
      p_actor_auth_uid: admin.auth_uid,
      p_expected_city_id: story.city_id,
      p_story_id: params.storyId,
      p_targets: (body as Record<string, unknown>).targets,
    },
  );
  if (rpcError) {
    console.error("Story relationship RPC failed:", rpcError);
    if (rpcError.message?.includes("protected")) {
      return NextResponse.json({ error: rpcError.message }, { status: 409 });
    }
    if (rpcError.message?.includes("outside")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json({ error: "Story relationship update failed" }, { status: 500 });
  }
  return NextResponse.json({ result: data });
}
