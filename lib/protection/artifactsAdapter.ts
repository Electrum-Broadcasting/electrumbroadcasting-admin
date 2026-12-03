import type { ProtectionCoordinator } from "@/lib/protection/coordinator";
import type { ProtectionDomainEvent } from "@/lib/protection/types";
export { eventRelationshipsKey as artifactRelationshipsKey } from "@/lib/protection/eventsAdapter";

type DraftDomain = "metadata" | "media" | "relationships";
type ArtifactDomain = DraftDomain | "lifecycle";

export type ArtifactMetadataDraft = {
  title: string;
  slug: string;
  description: string;
  artifactType: string;
  year: number | null;
  yearBadInput: boolean;
  tags: string;
};

export type ArtifactMediaDraft = {
  heroImageUrl: string;
  hero360Url: string;
  mediaUrls: string[];
};

export function artifactMetadataKey(draft: ArtifactMetadataDraft) {
  return JSON.stringify({ ...draft, year: draft.year === null ? null : String(draft.year) });
}

export function artifactSubmittedMetadataKey(draft: ArtifactMetadataDraft) {
  return artifactMetadataKey({
    ...draft,
    year: draft.year !== null && Number.isFinite(draft.year) ? draft.year : null,
    yearBadInput: false,
  });
}

export function artifactMediaKey(draft: ArtifactMediaDraft) {
  return JSON.stringify(draft);
}

export class ArtifactsProtectionAdapter {
  private active = false;
  private readonly baseline = new Map<DraftDomain, string>();
  private readonly current = new Map<DraftDomain, string>();

  constructor(private readonly coordinator: ProtectionCoordinator, readonly sourceKey: string) {}

  activate() {
    if (this.active) return;
    this.coordinator.registerSource(this.sourceKey);
    for (const domain of ["metadata", "media", "relationships", "lifecycle"]) {
      this.coordinator.registerDomain(this.sourceKey, domain);
    }
    this.active = true;
  }

  initialize(domain: DraftDomain, value: string) {
    if (!this.active) throw new Error("Artifact protection is not active.");
    if (this.baseline.has(domain)) return;
    this.baseline.set(domain, value);
    this.current.set(domain, value);
  }

  update(domain: DraftDomain, value: string) {
    const baseline = this.baseline.get(domain);
    if (baseline === undefined) throw new Error(`Artifact ${domain} baseline is not loaded.`);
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

  begin(domain: ArtifactDomain) {
    this.transition(domain, { type: "begin" });
  }

  confirmDraft(domain: DraftDomain, submitted: string) {
    const current = this.current.get(domain);
    if (current === undefined) throw new Error(`Artifact ${domain} baseline is not loaded.`);
    this.baseline.set(domain, submitted);
    this.transition(domain, { type: "confirm", dirtyAfterSave: current !== submitted });
  }

  confirmLifecycle() {
    this.transition("lifecycle", { type: "confirm" });
  }

  fail(domain: ArtifactDomain, unconfirmed: boolean) {
    this.transition(domain, { type: unconfirmed ? "unknown" : "fail" });
  }

  isInitialized(domain: DraftDomain) {
    return this.baseline.has(domain);
  }

  canStart() {
    return this.active && (["metadata", "media", "relationships", "lifecycle"] as const).every((key) => {
      const status = this.domain(key).status;
      return status !== "saving" && status !== "unconfirmed" &&
        status !== "retry-pending" && status !== "abandoned";
    });
  }

  private domain(domain: ArtifactDomain) {
    const entry = this.coordinator.getSnapshot().domains.find(
      (item) => item.sourceKey === this.sourceKey && item.domainKey === domain,
    );
    if (!entry) throw new Error(`Artifact protection domain ${domain} is not registered.`);
    return entry.state;
  }

  private transition(domain: ArtifactDomain, event: ProtectionDomainEvent) {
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
