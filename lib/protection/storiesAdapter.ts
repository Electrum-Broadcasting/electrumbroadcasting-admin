import type { ProtectionCoordinator } from "@/lib/protection/coordinator";
import type { ProtectionDomainEvent, ProtectionDomainState } from "@/lib/protection/types";

export type StoryDraftDomain = "story-row" | "relationships";
export type StoryUploadDomain =
  | "media-upload-hero-image"
  | "media-upload-hero-360"
  | "media-upload-thumbnail-360"
  | "media-upload-neighborhood-360";
export type StoryDomain = StoryDraftDomain | StoryUploadDomain;
export type StoriesProtectionConfig = {
  draftDomains: readonly StoryDraftDomain[];
  uploadDomains: readonly StoryUploadDomain[];
};

export const STORY_UPLOAD_DOMAINS: readonly StoryUploadDomain[] = [
  "media-upload-hero-image",
  "media-upload-hero-360",
  "media-upload-thumbnail-360",
  "media-upload-neighborhood-360",
];
export const STORY_CITY_EDITOR_CONFIG: StoriesProtectionConfig = {
  draftDomains: ["story-row", "relationships"],
  uploadDomains: [
    "media-upload-hero-360",
    "media-upload-thumbnail-360",
    "media-upload-neighborhood-360",
  ],
};
export const STORY_ADMIN_EDIT_CONFIG: StoriesProtectionConfig = {
  draftDomains: ["story-row"],
  uploadDomains: STORY_UPLOAD_DOMAINS,
};

export function storyDraftKey(value: unknown) {
  return JSON.stringify(value);
}

export function isAmbiguousStoryOutcome(error: unknown) {
  if (typeof error !== "object" || error === null) return true;
  if ("status" in error && typeof error.status === "number") {
    return error.status >= 500;
  }
  if (!("code" in error) || typeof error.code !== "string") return true;
  if (/^PGRST\d+$/.test(error.code)) return false;
  if (!/^[0-9A-Z]{5}$/i.test(error.code)) return true;
  return ["08", "53", "57", "58", "XX"].includes(error.code.slice(0, 2).toUpperCase());
}

export function storyRelationshipsKey(
  relationships: readonly { to_type: string; to_id: string }[],
) {
  return JSON.stringify(
    relationships
      .map(({ to_type, to_id }) => [to_type, to_id] as const)
      .sort(([firstType, firstId], [secondType, secondId]) =>
        firstType.localeCompare(secondType) || firstId.localeCompare(secondId),
      ),
  );
}

export class StoriesProtectionAdapter {
  private active = false;
  private readonly baseline = new Map<StoryDraftDomain, string>();
  private readonly current = new Map<StoryDraftDomain, string>();
  private readonly uploadedUrls = new Map<StoryUploadDomain, string>();
  private readonly initializedUploads = new Set<StoryUploadDomain>();

  constructor(
    private readonly coordinator: ProtectionCoordinator,
    readonly sourceKey: string,
    private readonly config: StoriesProtectionConfig,
  ) {}

  activate() {
    if (this.active) return;
    this.coordinator.registerSource(this.sourceKey);
    for (const domain of [...this.config.draftDomains, ...this.config.uploadDomains]) {
      this.coordinator.registerDomain(this.sourceKey, domain);
    }
    this.active = true;
  }

  initialize(domain: StoryDraftDomain, value: string) {
    if (!this.active) throw new Error("Story protection is not active.");
    if (!this.config.draftDomains.includes(domain)) {
      throw new Error(`Story ${domain} domain is not registered.`);
    }
    if (this.baseline.has(domain)) return;
    this.baseline.set(domain, value);
    this.current.set(domain, value);
  }

  initializeUpload(domain: StoryUploadDomain) {
    if (!this.active) throw new Error("Story protection is not active.");
    if (!this.config.uploadDomains.includes(domain)) {
      throw new Error(`Story ${domain} domain is not registered.`);
    }
    this.initializedUploads.add(domain);
  }

  update(domain: StoryDraftDomain, value: string) {
    if (!this.config.draftDomains.includes(domain)) {
      throw new Error(`Story ${domain} domain is not registered.`);
    }
    const baseline = this.baseline.get(domain);
    if (baseline === undefined) throw new Error(`Story ${domain} baseline is not loaded.`);
    this.current.set(domain, value);
    const state = this.state(domain);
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

  begin(domain: StoryDraftDomain) {
    this.transition(domain, { type: "begin" });
  }

  failDraft(domain: StoryDraftDomain, unconfirmed: boolean) {
    this.transition(domain, unconfirmed ? { type: "unknown" } : { type: "fail" });
  }

  confirmDraft(domain: StoryDraftDomain, submitted: string) {
    const current = this.current.get(domain);
    if (current === undefined) throw new Error(`Story ${domain} baseline is not loaded.`);
    this.baseline.set(domain, submitted);
    this.transition(domain, {
      type: "confirm",
      dirtyAfterSave: current !== submitted,
    });
  }

  reconcileDraft(domain: StoryDraftDomain, persisted: string, attempted: string) {
    const priorBaseline = this.baseline.get(domain);
    const current = this.current.get(domain);
    if (priorBaseline === undefined || current === undefined) {
      throw new Error(`Story ${domain} baseline is not loaded.`);
    }

    this.baseline.set(domain, persisted);
    const dirty = current !== persisted;
    const state = this.state(domain);
    const outcomeResolved = persisted === attempted;
    this.coordinator.updateDomain(this.sourceKey, domain, {
      status: dirty ? (outcomeResolved ? "dirty" : "failed") : "saved",
      dirty,
      hasConfirmedWrite:
        state.hasConfirmedWrite || priorBaseline !== persisted || outcomeResolved,
    });
  }

  beginUpload(domain: StoryUploadDomain) {
    if (!this.initializedUploads.has(domain)) {
      throw new Error(`Story ${domain} baseline is not loaded.`);
    }
    const state = this.state(domain);
    if (state.status === "saving" || state.status === "unconfirmed") {
      throw new Error(`Cannot start Story upload while ${domain} is ${state.status}.`);
    }
    this.uploadedUrls.delete(domain);
    this.transition(domain, { type: "begin" });
  }

  confirmUpload(domain: StoryUploadDomain, url: string) {
    this.uploadedUrls.set(domain, url);
    this.transition(domain, { type: "confirm", dirtyAfterSave: true });
  }

  failUpload(domain: StoryUploadDomain, unconfirmed: boolean) {
    this.transition(domain, unconfirmed ? { type: "unknown" } : { type: "fail", dirty: true });
  }

  confirmUploadReference(domain: StoryUploadDomain, url: string) {
    if (this.uploadedUrls.get(domain) !== url) return;
    const state = this.state(domain);
    if (!state.dirty) return;
    this.coordinator.updateDomain(this.sourceKey, domain, {
      status: "saved",
      dirty: false,
      hasConfirmedWrite: true,
    });
    this.uploadedUrls.delete(domain);
  }

  canStartSave() {
    return [...this.config.draftDomains, ...this.config.uploadDomains].every((domain) => {
      const status = this.state(domain).status;
      return status !== "saving" && status !== "unconfirmed" &&
        status !== "retry-pending" && status !== "abandoned";
    });
  }

  isInitialized(domain: StoryDraftDomain) {
    return this.baseline.has(domain);
  }

  state(domain: StoryDomain): ProtectionDomainState {
    const entry = this.coordinator.getSnapshot().domains.find(
      (item) => item.sourceKey === this.sourceKey && item.domainKey === domain,
    );
    if (!entry) throw new Error(`Story protection domain ${domain} is not registered.`);
    return entry.state;
  }

  private transition(domain: StoryDomain, event: ProtectionDomainEvent) {
    this.coordinator.transitionDomain(this.sourceKey, domain, event);
  }

  deactivate() {
    if (!this.active) return;
    this.coordinator.unregisterSource(this.sourceKey);
    this.baseline.clear();
    this.current.clear();
    this.uploadedUrls.clear();
    this.initializedUploads.clear();
    this.active = false;
  }
}
