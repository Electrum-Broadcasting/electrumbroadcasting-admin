import "server-only";

import { createClient } from "@supabase/supabase-js";
import { resolveAdminContext, type ResolvedAdminContext } from "@/lib/admin/context";
import { canAccessCity } from "@/lib/admin/permissions";
import { isValidCityId } from "@/lib/admin/guards";
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import { CivicObjectMutationError } from "@/lib/admin/civicObjectMutations";

export type CivicRelationshipSource =
  | "entity"
  | "event"
  | "artifact"
  | "neighborhood"
  | "era"
  | "moment"
  | "place";

const sourceTables: Record<CivicRelationshipSource, string> = {
  entity: "civic_entities",
  event: "civic_events",
  artifact: "civic_artifacts",
  neighborhood: "civic_neighborhoods",
  era: "civic_eras",
  moment: "civic_moments",
  place: "civic_places",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

async function requireAdmin(): Promise<ResolvedAdminContext> {
  const context = await resolveAdminContext();
  if (!context.ok) {
    throw new CivicObjectMutationError(
      context.reason === "unauthenticated" ? "Unauthorized" : "Forbidden",
      context.reason === "unauthenticated" ? 401 : 403,
      context.reason === "unauthenticated" ? "unauthorized" : "forbidden",
    );
  }
  if (!["CEO", "PLATFORM_ADMIN", "CITY_ADMIN"].includes(context.admin.role)) {
    throw new CivicObjectMutationError("Forbidden", 403, "forbidden");
  }
  return context.admin;
}

export async function replaceCivicRelationships(
  sourceType: CivicRelationshipSource,
  sourceId: unknown,
  input: unknown,
) {
  if (!isValidCityId(sourceId)) {
    throw new CivicObjectMutationError("Invalid relationship source ID", 400, "invalid_input");
  }
  if (!isRecord(input)
      || !Array.isArray(input.targets)
      || !isValidCityId(input.idempotencyKey)) {
    throw new CivicObjectMutationError("A relationship snapshot and retry key are required", 400, "invalid_input");
  }

  const targets: Array<{ type: string; id: string }> = [];
  for (const target of input.targets) {
    if (!isRecord(target)
        || typeof target.type !== "string"
        || typeof target.id !== "string"
        || !isValidCityId(target.id)
        || !["entity", "event", "artifact", "neighborhood", "era", "moment", "place"].includes(target.type)) {
      throw new CivicObjectMutationError("A relationship target is invalid", 400, "invalid_input");
    }
    targets.push({ type: target.type, id: target.id });
  }

  const admin = await requireAdmin();
  const service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const table = sourceTables[sourceType];
  const { data: source, error: sourceError } = await service
    .from(table)
    .select("id,city_id")
    .eq("id", sourceId)
    .maybeSingle();
  if (sourceError) {
    console.error("Failed to resolve relationship source:", sourceError);
    throw new CivicObjectMutationError("Unable to resolve relationship source", 500, "lookup_failed");
  }
  if (!source) {
    throw new CivicObjectMutationError("Relationship source not found", 404, "not_found");
  }
  const cityId = source.city_id as string | null;
  if (!isValidCityId(cityId) || !canAccessCity(admin, cityId)) {
    throw new CivicObjectMutationError("Forbidden", 403, "forbidden");
  }

  let response;
  try {
    response = await service.rpc("admin_replace_civic_relationship_set", {
      p_actor_admin_id: admin.id,
      p_actor_auth_uid: admin.auth_uid,
      p_expected_city_id: cityId,
      p_source_type: sourceType,
      p_source_id: sourceId,
      p_targets: targets,
      p_idempotency_key: input.idempotencyKey,
    });
  } catch (error) {
    console.error("Civic relationship RPC transport failed:", error);
    throw new CivicObjectMutationError("Relationship save outcome is unconfirmed. Retry the same request.", 502, "unconfirmed");
  }
  if (response.error) {
    console.error("Civic relationship RPC failed:", response.error);
    if (response.status === 0 || response.status >= 500) {
      throw new CivicObjectMutationError("Relationship save outcome is unconfirmed. Retry the same request.", 502, "unconfirmed");
    }
    throw new CivicObjectMutationError("Relationship save was rejected.", 400, "relationship_rejected");
  }
  const result = response.data as unknown;
  if (!isRecord(result)
      || result.sourceId !== sourceId
      || result.cityId !== cityId
      || typeof result.changed !== "boolean"
      || typeof result.addedCount !== "number"
      || typeof result.removedCount !== "number") {
    throw new CivicObjectMutationError("Relationship save outcome is unconfirmed. Retry the same request.", 502, "unconfirmed");
  }
  return result;
}

export async function replaceEventEras(
  eventId: unknown,
  input: unknown,
) {
  if (!isValidCityId(eventId)
      || !isRecord(input)
      || !Array.isArray(input.eraIds)
      || !isValidCityId(input.idempotencyKey)
      || input.eraIds.some((id) => !isValidCityId(id))) {
    throw new CivicObjectMutationError("A complete Era snapshot and retry key are required", 400, "invalid_input");
  }

  const admin = await requireAdmin();
  const service = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: event, error } = await service
    .from("civic_events")
    .select("id,city_id")
    .eq("id", eventId)
    .maybeSingle();
  if (error) {
    throw new CivicObjectMutationError("Unable to resolve Event", 500, "lookup_failed");
  }
  if (!event) {
    throw new CivicObjectMutationError("Event not found", 404, "not_found");
  }
  const cityId = event.city_id as string | null;
  if (!isValidCityId(cityId) || !canAccessCity(admin, cityId)) {
    throw new CivicObjectMutationError("Forbidden", 403, "forbidden");
  }

  let response;
  try {
    response = await service.rpc("admin_replace_event_eras", {
      p_actor_admin_id: admin.id,
      p_actor_auth_uid: admin.auth_uid,
      p_expected_city_id: cityId,
      p_event_id: eventId,
      p_era_ids: input.eraIds,
      p_idempotency_key: input.idempotencyKey,
    });
  } catch (error) {
    console.error("Event-Era RPC transport failed:", error);
    throw new CivicObjectMutationError("Event-Era save outcome is unconfirmed. Retry the same request.", 502, "unconfirmed");
  }
  if (response.error) {
    if (response.status === 0 || response.status >= 500) {
      throw new CivicObjectMutationError("Event-Era save outcome is unconfirmed. Retry the same request.", 502, "unconfirmed");
    }
    throw new CivicObjectMutationError("Event-Era save was rejected.", 400, "relationship_rejected");
  }
  return response.data;
}
