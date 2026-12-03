import type { ProtectionCoordinator } from "@/lib/protection/coordinator";
import type { ProtectionDomainEvent } from "@/lib/protection/types";
export { eventRelationshipsKey as entityRelationshipsKey } from "@/lib/protection/eventsAdapter";

type DraftDomain = "metadata" | "media" | "relationships";
export type EntityUploadDomain = "thumbnail-upload" | "hero-upload" | "hero360-upload" | "media-upload";
type Domain = DraftDomain | EntityUploadDomain | "lifecycle";
const domains: Domain[] = ["metadata", "media", "relationships", "thumbnail-upload", "hero-upload", "hero360-upload", "media-upload", "lifecycle"];

export type EntityMetadataDraft = {
  name: string; slug: string; entityType: string; roles: string; summary: string; description: string;
  birthYear: number | null; deathYear: number | null; year: number | null;
  birthBadInput: boolean; deathBadInput: boolean; yearRaw: string | null;
  tags: string; eraId: string;
};
export type EntityMediaDraft = {
  thumbnailUrl: string; heroImageUrl: string; hero360Url: string; mediaUrls: string[];
};
export function entityMetadataKey(draft: EntityMetadataDraft) {
  return JSON.stringify({ ...draft,
    birthYear: draft.birthYear === null ? null : String(draft.birthYear),
    deathYear: draft.deathYear === null ? null : String(draft.deathYear),
    year: draft.year === null ? null : String(draft.year),
  });
}
export function entitySubmittedMetadataKey(draft: EntityMetadataDraft) {
  const submitted = (value: number | null) => value !== null && Number.isFinite(value) ? value : null;
  return entityMetadataKey({ ...draft, birthYear: submitted(draft.birthYear), deathYear: submitted(draft.deathYear),
    year: submitted(draft.year), birthBadInput: false, deathBadInput: false, yearRaw: null });
}
export function entityMediaKey(draft: EntityMediaDraft) { return JSON.stringify(draft); }

export class EntitiesProtectionAdapter {
  private active = false;
  private baseline = new Map<DraftDomain, string>();
  private current = new Map<DraftDomain, string>();
  constructor(private readonly coordinator: ProtectionCoordinator, readonly sourceKey: string) {}
  activate() {
    if (this.active) return;
    this.coordinator.registerSource(this.sourceKey);
    for (const domain of domains) this.coordinator.registerDomain(this.sourceKey, domain);
    this.active = true;
  }
  initialize(domain: DraftDomain, value: string) {
    if (!this.active) throw new Error("Entity protection is not active.");
    if (this.baseline.has(domain)) return;
    this.baseline.set(domain, value); this.current.set(domain, value);
  }
  isInitialized(domain: DraftDomain) { return this.baseline.has(domain); }
  update(domain: DraftDomain, value: string) {
    const baseline = this.baseline.get(domain);
    if (baseline === undefined) throw new Error(`Entity ${domain} baseline is not loaded.`);
    this.current.set(domain, value);
    const state = this.domain(domain);
    if (value === baseline) {
      if (state.status === "dirty" || state.status === "failed") this.transition(domain, { type: "revert" });
      else if (state.dirty) this.coordinator.updateDomain(this.sourceKey, domain, { ...state, dirty: false });
    } else if (!state.dirty || state.status === "failed") this.transition(domain, { type: "edit" });
  }
  begin(domain: Domain) { this.transition(domain, { type: "begin" }); }
  confirmDraft(domain: DraftDomain, submitted: string) {
    const current = this.current.get(domain);
    if (current === undefined) throw new Error(`Entity ${domain} baseline is not loaded.`);
    this.baseline.set(domain, submitted);
    this.transition(domain, { type: "confirm", dirtyAfterSave: current !== submitted });
  }
  confirm(domain: EntityUploadDomain | "lifecycle") { this.transition(domain, { type: "confirm" }); }
  fail(domain: Domain, unconfirmed: boolean) { this.transition(domain, { type: unconfirmed ? "unknown" : "fail" }); }
  canStart() {
    return this.active && domains.every((domain) =>
      !["saving", "unconfirmed", "retry-pending", "abandoned"].includes(this.domain(domain).status));
  }
  private domain(domain: Domain) {
    const entry = this.coordinator.getSnapshot().domains.find((item) => item.sourceKey === this.sourceKey && item.domainKey === domain);
    if (!entry) throw new Error(`Entity protection domain ${domain} is not registered.`);
    return entry.state;
  }
  private transition(domain: Domain, event: ProtectionDomainEvent) {
    this.coordinator.transitionDomain(this.sourceKey, domain, event);
  }
  deactivate() {
    if (!this.active) return;
    this.coordinator.unregisterSource(this.sourceKey);
    this.baseline.clear(); this.current.clear(); this.active = false;
  }
}
