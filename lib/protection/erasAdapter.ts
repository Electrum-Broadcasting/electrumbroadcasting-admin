import type { ProtectionCoordinator } from "@/lib/protection/coordinator";
import type { ProtectionDomainEvent } from "@/lib/protection/types";

export type EraDraft = {
  name: string;
  slug: string;
  description: string;
  startYear: number | null;
  endYear: number | null;
  startYearBadInput: boolean;
  endYearBadInput: boolean;
};

function sameDraft(a: EraDraft, b: EraDraft) {
  return a.name === b.name && a.slug === b.slug && a.description === b.description &&
    Object.is(a.startYear, b.startYear) && Object.is(a.endYear, b.endYear) &&
    !a.startYearBadInput && !a.endYearBadInput;
}

export class ErasProtectionAdapter {
  private active = false;
  private baseline: EraDraft | null = null;
  private current: EraDraft | null = null;

  constructor(private readonly coordinator: ProtectionCoordinator, readonly sourceKey: string) {}

  activate() {
    if (this.active) return;
    this.coordinator.registerSource(this.sourceKey);
    this.coordinator.registerDomain(this.sourceKey, "metadata");
    this.coordinator.registerDomain(this.sourceKey, "lifecycle");
    this.active = true;
  }

  initialize(draft: EraDraft) {
    if (!this.active) throw new Error("Era protection is not active.");
    if (this.baseline) return;
    this.baseline = { ...draft };
    this.current = { ...draft };
  }

  update(draft: EraDraft) {
    if (!this.baseline) throw new Error("Era baseline is not loaded.");
    this.current = { ...draft };
    const state = this.domain("metadata");
    if (sameDraft(draft, this.baseline)) {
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

  confirmMetadata(submitted: EraDraft) {
    if (!this.current) throw new Error("Era baseline is not loaded.");
    this.baseline = { ...submitted, startYearBadInput: false, endYearBadInput: false };
    this.transition("metadata", {
      type: "confirm",
      dirtyAfterSave: !sameDraft(this.current, this.baseline),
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
    if (!entry) throw new Error(`Era protection domain ${domain} is not registered.`);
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
