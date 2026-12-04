import type { CivicRelationship } from "@/lib/admin/civicObjectClient";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { MomentRelationshipSnapshot } from "@/lib/moments/relationships";
import type { ProtectionCoordinator } from "@/lib/protection/coordinator";
import type { ProtectionDomainEvent } from "@/lib/protection/types";

export type MomentDomain = "metadata" | "typed" | "graph" | "lifecycle";
type DraftDomain = Exclude<MomentDomain, "lifecycle">;

export type MomentMetadataDraft = {
  title: string;
  slug: string;
  body: string;
  momentTime: string;
  momentTimeBadInput: boolean;
  thumbnail360Url: string;
  inline360Urls: string[];
  inline360Input: string;
};

export function momentMetadataKey(draft: MomentMetadataDraft) {
  return JSON.stringify(draft);
}

export function momentTimeInputValue(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hour = String(date.getHours()).padStart(2, "0");
  const minute = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hour}:${minute}`;
}

export function momentTypedKey(snapshot: MomentRelationshipSnapshot) {
  return JSON.stringify(snapshot);
}

export function momentGraphErrorHasResponse(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const value = error as { code?: unknown; status?: unknown; message?: unknown };
  const databaseError = typeof value.code === "string" &&
    (/^[0-9A-Z]{5}$/.test(value.code) || /^PGRST[0-9]{3}$/.test(value.code)) &&
    typeof value.message === "string" &&
    Object.prototype.hasOwnProperty.call(value, "details") &&
    Object.prototype.hasOwnProperty.call(value, "hint");
  return databaseError ||
    (typeof value.status === "number" && value.status >= 100 && value.status <= 599);
}

export function momentGraphKey(relationships: CivicRelationship[]) {
  return JSON.stringify(relationships.map(({ to_type, to_id }) => [to_type, to_id]).sort(
    (first, second) => first[0].localeCompare(second[0]) || first[1].localeCompare(second[1]),
  ));
}

export async function loadMomentGraphRelationships(supabase: SupabaseClient, momentId: string) {
  const pageSize = 1000;
  const relationships: CivicRelationship[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from("civic_relationships")
      .select("from_type,from_id,to_type,to_id")
      .eq("from_type", "moment")
      .eq("from_id", momentId)
      .range(offset, offset + pageSize - 1);
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error("Moment graph verification returned an incomplete response.");
    for (const row of data) {
      if (row.from_type !== "moment" || row.from_id !== momentId ||
          typeof row.to_type !== "string" || typeof row.to_id !== "string") {
        throw new Error("Moment graph verification returned an invalid relationship.");
      }
      relationships.push({
        from_type: row.from_type,
        from_id: row.from_id,
        to_type: row.to_type,
        to_id: row.to_id,
      });
    }
    if (data.length < pageSize) return relationships;
  }
}

export class MomentsProtectionAdapter {
  private active = false;
  private readonly baseline = new Map<DraftDomain, string>();
  private readonly current = new Map<DraftDomain, string>();
  private graphRetryAllowedAfterVerification = false;

  constructor(private readonly coordinator: ProtectionCoordinator, readonly sourceKey: string) {}

  activate() {
    if (this.active) return;
    this.coordinator.registerSource(this.sourceKey);
    for (const domain of ["metadata", "typed", "graph", "lifecycle"] as const) {
      this.coordinator.registerDomain(this.sourceKey, domain);
    }
    this.active = true;
  }

  initialize(domain: DraftDomain, value: string) {
    if (!this.active) throw new Error("Moment protection is not active.");
    if (this.baseline.has(domain)) return;
    this.baseline.set(domain, value);
    this.current.set(domain, value);
  }

  update(domain: DraftDomain, value: string) {
    const baseline = this.baseline.get(domain);
    if (baseline === undefined) throw new Error(`Moment ${domain} baseline is not loaded.`);
    this.current.set(domain, value);
    const state = this.domain(domain);
    if (value === baseline) {
      if (state.status === "dirty" || state.status === "failed") {
        this.transition(domain, { type: "revert" });
      } else if (state.dirty) {
        this.coordinator.updateDomain(this.sourceKey, domain, { ...state, dirty: false });
      }
    } else if (!state.dirty || state.status === "failed") {
      this.transition(domain, { type: "edit" });
    }
  }

  rebase(domain: DraftDomain, persisted: string, draft: string) {
    if (!this.baseline.has(domain)) {
      this.initialize(domain, persisted);
    } else {
      this.baseline.set(domain, persisted);
    }
    this.current.set(domain, draft);
    const state = this.domain(domain);
    if (draft === persisted) {
      if (state.status === "dirty" || state.status === "failed") {
        this.transition(domain, { type: "revert" });
      } else if (state.dirty) {
        this.coordinator.updateDomain(this.sourceKey, domain, { ...state, dirty: false });
      }
    } else if (!state.dirty && state.status !== "saving" &&
        state.status !== "unconfirmed" && state.status !== "retry-pending") {
      this.transition(domain, { type: "edit" });
    }
  }

  begin(domain: MomentDomain) {
    this.transition(domain, { type: "begin" });
  }

  confirmDraft(domain: DraftDomain, submitted: string) {
    const current = this.current.get(domain);
    if (current === undefined) throw new Error(`Moment ${domain} baseline is not loaded.`);
    this.baseline.set(domain, submitted);
    this.transition(domain, { type: "confirm", dirtyAfterSave: current !== submitted });
  }

  confirmLifecycle() {
    this.transition("lifecycle", { type: "confirm" });
  }

  fail(domain: MomentDomain, unconfirmed: boolean) {
    this.transition(domain, { type: unconfirmed ? "unknown" : "fail" });
  }

  setRetryPending(key: string, fingerprint: string) {
    const state = this.domain("typed");
    const context = { key, fingerprint };
    if (state.status === "saving") {
      this.transition("typed", { type: "unknown" });
    }
    const updated = this.domain("typed");
    if (updated.status === "unconfirmed") {
      this.transition("typed", { type: "retry-pending", retryContext: context });
    } else if (updated.status === "retry-pending" &&
        (updated.retryContext?.key !== key || updated.retryContext?.fingerprint !== fingerprint)) {
      throw new Error("Moment saver retry identity changed while pending.");
    }
  }

  startTypedRetry() {
    this.transition("typed", { type: "retry-started" });
  }

  markGraphVerificationRequired(canWriteAfterVerification: boolean) {
    this.graphRetryAllowedAfterVerification = canWriteAfterVerification;
    const state = this.domain("graph");
    if (state.status === "saving") this.transition("graph", { type: "unknown" });
  }

  verifyGraph(actual: string) {
    const state = this.domain("graph");
    if (state.status !== "unconfirmed") {
      throw new Error("Moment graph verification is only valid for an unconfirmed write.");
    }
    const current = this.current.get("graph");
    if (current === undefined) throw new Error("Moment graph baseline is not loaded.");
    if (!this.graphRetryAllowedAfterVerification) return "unresolved" as const;
    if (actual === current) {
      this.baseline.set("graph", actual);
      this.transition("graph", { type: "reconcile", committed: true, dirtyAfterReconcile: false });
      this.graphRetryAllowedAfterVerification = false;
      return "matched" as const;
    }
    this.baseline.set("graph", actual);
    this.transition("graph", { type: "reconcile", committed: false, dirtyAfterReconcile: true });
    this.graphRetryAllowedAfterVerification = false;
    return "changed" as const;
  }

  isInitialized(domain: DraftDomain) {
    return this.baseline.has(domain);
  }

  canStart(domain: MomentDomain) {
    if (!this.active) return false;
    const status = this.domain(domain).status;
    return status !== "saving" && status !== "unconfirmed" &&
      status !== "retry-pending" && status !== "abandoned";
  }

  getDomain(domain: MomentDomain) {
    return this.domain(domain);
  }

  private domain(domain: MomentDomain) {
    const entry = this.coordinator.getSnapshot().domains.find(
      (item) => item.sourceKey === this.sourceKey && item.domainKey === domain,
    );
    if (!entry) throw new Error(`Moment protection domain ${domain} is not registered.`);
    return entry.state;
  }

  private transition(domain: MomentDomain, event: ProtectionDomainEvent) {
    this.coordinator.transitionDomain(this.sourceKey, domain, event);
  }

  deactivate() {
    if (!this.active) return;
    this.coordinator.unregisterSource(this.sourceKey);
    this.baseline.clear();
    this.current.clear();
    this.active = false;
  }
}
