import type { ProtectionCoordinator } from "@/lib/protection/coordinator";
import type { ProtectionDomainEvent } from "@/lib/protection/types";
import type { CivicRelationship } from "@/lib/admin/civicObjectClient";

export type EventDomain = "metadata" | "eras" | "relationships" | "upload" | "lifecycle";
type DraftDomain = "metadata" | "eras" | "relationships";

export type EventMetadataDraft = {
  name: string;
  slug: string;
  eventType: string;
  description: string;
  startDate: string;
  endDate: string;
  startDateBadInput: boolean;
  endDateBadInput: boolean;
  tags: string;
  thumbnail360Url: string;
};

export type EventEraDraft = { selected: string[]; automatic: string[] };

export function eventMetadataKey(draft: EventMetadataDraft) {
  return JSON.stringify(draft);
}

export function eventEraKey(draft: EventEraDraft) {
  return JSON.stringify({ selected: [...draft.selected].sort(), automatic: [...draft.automatic].sort() });
}

export function eventRelationshipsKey(relationships: CivicRelationship[]) {
  return JSON.stringify(relationships.map(({ to_type, to_id }) => [to_type, to_id]).sort(
    (a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]),
  ));
}

export class EventsProtectionAdapter {
  private active = false;
  private readonly baseline = new Map<DraftDomain, string>();
  private readonly current = new Map<DraftDomain, string>();

  constructor(private readonly coordinator: ProtectionCoordinator, readonly sourceKey: string) {}

  activate() {
    if (this.active) return;
    this.coordinator.registerSource(this.sourceKey);
    for (const domain of ["metadata", "eras", "relationships", "upload", "lifecycle"]) {
      this.coordinator.registerDomain(this.sourceKey, domain);
    }
    this.active = true;
  }

  initialize(domain: DraftDomain, value: string) {
    if (!this.active) throw new Error("Event protection is not active.");
    if (this.baseline.has(domain)) return;
    this.baseline.set(domain, value);
    this.current.set(domain, value);
  }

  update(domain: DraftDomain, value: string) {
    const baseline = this.baseline.get(domain);
    if (baseline === undefined) throw new Error(`Event ${domain} baseline is not loaded.`);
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

  begin(domain: EventDomain) {
    this.transition(domain, { type: "begin" });
  }

  confirmDraft(domain: DraftDomain, submitted: string) {
    const current = this.current.get(domain);
    if (current === undefined) throw new Error(`Event ${domain} baseline is not loaded.`);
    this.baseline.set(domain, submitted);
    this.transition(domain, { type: "confirm", dirtyAfterSave: current !== submitted });
  }

  confirm(domain: "upload" | "lifecycle") {
    this.transition(domain, { type: "confirm" });
  }

  fail(domain: EventDomain, unconfirmed: boolean) {
    this.transition(domain, { type: unconfirmed ? "unknown" : "fail" });
  }

  isInitialized(domain: DraftDomain) {
    return this.baseline.has(domain);
  }

  canStart() {
    return this.active && (["metadata", "eras", "relationships", "upload", "lifecycle"] as const).every((key) => {
      const status = this.domain(key).status;
      return status !== "saving" && status !== "unconfirmed" &&
        status !== "retry-pending" && status !== "abandoned";
    });
  }

  private domain(domain: EventDomain) {
    const entry = this.coordinator.getSnapshot().domains.find(
      (item) => item.sourceKey === this.sourceKey && item.domainKey === domain,
    );
    if (!entry) throw new Error(`Event protection domain ${domain} is not registered.`);
    return entry.state;
  }

  private transition(domain: EventDomain, event: ProtectionDomainEvent) {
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
