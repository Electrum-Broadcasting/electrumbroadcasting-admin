import type { ProtectionCoordinator } from "@/lib/protection/coordinator";
import type { ProtectionDomainEvent } from "@/lib/protection/types";

export type NeighborhoodDraft = {
  name: string;
  slug: string;
  description: string;
};

function equal(a: NeighborhoodDraft, b: NeighborhoodDraft) {
  return a.name === b.name && a.slug === b.slug && a.description === b.description;
}

export class NeighborhoodsProtectionAdapter {
  private active = false;
  private baseline: NeighborhoodDraft | null = null;
  private current: NeighborhoodDraft | null = null;

  constructor(private readonly coordinator: ProtectionCoordinator, readonly sourceKey: string) {}

  activate() {
    if (this.active) return;
    this.coordinator.registerSource(this.sourceKey);
    this.coordinator.registerDomain(this.sourceKey, "metadata");
    this.coordinator.registerDomain(this.sourceKey, "lifecycle");
    this.active = true;
  }

  initialize(draft: NeighborhoodDraft) {
    if (!this.active) throw new Error("Neighborhood protection is not active.");
    if (this.baseline) return;
    this.baseline = { ...draft };
    this.current = { ...draft };
  }

  update(draft: NeighborhoodDraft) {
    if (!this.baseline) throw new Error("Neighborhood baseline is not loaded.");
    this.current = { ...draft };
    const state = this.domain("metadata");
    if (equal(draft, this.baseline)) {
      if (state.status === "dirty" || state.status === "failed") {
        this.transition("metadata", { type: "revert" });
      } else if (state.dirty) {
        this.coordinator.updateDomain(this.sourceKey, "metadata", { ...state, dirty: false });
      }
    } else if (!state.dirty || state.status === "failed") {
      this.transition("metadata", { type: "edit" });
    }
  }

  begin(domain: "metadata" | "lifecycle") {
    this.transition(domain, { type: "begin" });
  }

  confirmMetadata(submitted: NeighborhoodDraft) {
    if (!this.current) throw new Error("Neighborhood baseline is not loaded.");
    this.baseline = { ...submitted };
    this.transition("metadata", {
      type: "confirm",
      dirtyAfterSave: !equal(this.current, submitted),
    });
  }

  confirmLifecycle() {
    this.transition("lifecycle", { type: "confirm" });
  }

  fail(domain: "metadata" | "lifecycle", unconfirmed: boolean) {
    this.transition(domain, { type: unconfirmed ? "unknown" : "fail" });
  }

  canStart() {
    return this.active && this.baseline !== null && (["metadata", "lifecycle"] as const).every((key) => {
      const status = this.domain(key).status;
      return status !== "saving" && status !== "unconfirmed" &&
        status !== "retry-pending" && status !== "abandoned";
    });
  }

  private domain(domain: "metadata" | "lifecycle") {
    const entry = this.coordinator.getSnapshot().domains.find(
      (item) => item.sourceKey === this.sourceKey && item.domainKey === domain,
    );
    if (!entry) throw new Error(`Neighborhood protection domain ${domain} is not registered.`);
    return entry.state;
  }

  private transition(domain: "metadata" | "lifecycle", event: ProtectionDomainEvent) {
    this.coordinator.transitionDomain(this.sourceKey, domain, event);
  }

  deactivate() {
    if (!this.active) return;
    this.coordinator.unregisterSource(this.sourceKey);
    this.active = false;
    this.baseline = null;
    this.current = null;
  }
}
