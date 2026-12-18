import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getAdminContextOrNull } from "@/lib/admin/context";
import { canAccessCity } from "@/lib/admin/permissions";
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";

export async function POST(request: Request) {
  const admin = await getAdminContextOrNull();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["CEO", "PLATFORM_ADMIN", "CITY_ADMIN"].includes(admin.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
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
  const record = body as Record<string, unknown>;
  const citySlug = typeof record.citySlug === "string" ? record.citySlug.trim() : "";
  const storyData = { ...record };
  delete storyData.citySlug;
  delete storyData.city_id;
  delete storyData.is_frozen;
  delete storyData.is_published;
  if (!citySlug) return NextResponse.json({ error: "City is required" }, { status: 400 });
  if (typeof storyData.title !== "string" || !storyData.title.trim()) {
    return NextResponse.json({ error: "Story title is required" }, { status: 400 });
  }

  const service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: city, error: cityError } = await service
    .from("cities")
    .select("id,status")
    .eq("slug", citySlug)
    .maybeSingle();
  if (cityError) {
    console.error("Failed to resolve Story city:", cityError);
    return NextResponse.json({ error: "Unable to resolve city" }, { status: 500 });
  }
  if (!city) return NextResponse.json({ error: "City not found" }, { status: 404 });
  if (!canAccessCity(admin, city.id)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { data, error } = await service.rpc("admin_mutate_civic_story", {
    p_actor_admin_id: admin.id,
    p_actor_auth_uid: admin.auth_uid,
    p_expected_city_id: city.id,
    p_operation: "create",
    p_story_id: null,
    p_story_data: storyData,
  });
  if (error) {
    console.error("Guarded Story create failed:", error);
    return NextResponse.json({ error: "Story create failed or could not be confirmed" }, { status: 500 });
  }
  if (!data || typeof data !== "object" || typeof data.story_id !== "string") {
    return NextResponse.json({ error: "Story create outcome is unconfirmed" }, { status: 502 });
  }
  return NextResponse.json({ result: data });
}
