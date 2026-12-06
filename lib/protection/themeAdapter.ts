import type { ProtectionCoordinator } from "@/lib/protection/coordinator";
import type { ProtectionDomainEvent } from "@/lib/protection/types";

export type ThemeProtectionDomain =
  | "draft-theme"
  | "publication"
  | "raw-json"
  | "logo-upload"
  | "logo-association";

export type ThemeWriteOutcome = "failed" | "unconfirmed" | "partial";

export const THEME_WRITE_TIMEOUT_MS = 30_000;

export class ThemeWriteError extends Error {
  constructor(
    message: string,
    readonly outcome: ThemeWriteOutcome,
  ) {
    super(message);
    this.name = "ThemeWriteError";
  }
}

export function stableThemeSerialize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableThemeSerialize).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record).sort().map((key) =>
      `${JSON.stringify(key)}:${stableThemeSerialize(record[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function stringsMatch(first: string | null, second: string | null) {
  return first === second;
}

export class ThemeProtectionAdapter {
  private active = false;
  private readonly baseline = new Map<ThemeProtectionDomain, string>();
  private readonly current = new Map<ThemeProtectionDomain, string>();
  private readonly rawBaseline = new Map<string, string>();
  private readonly rawCurrent = new Map<string, string>();
  private readonly numberValidity = new Map<string, boolean>();

  constructor(
    private readonly coordinator: ProtectionCoordinator,
    readonly sourceKey: string,
    readonly domains: readonly ThemeProtectionDomain[],
  ) {}

  activate() {
    if (this.active) return;
    this.coordinator.registerSource(this.sourceKey);
    for (const domain of this.domains) {
      this.coordinator.registerDomain(this.sourceKey, domain);
    }
    this.active = true;
  }

  initializeDraft(theme: unknown) {
    this.initialize("draft-theme", this.serializeDraft(theme, new Map()));
  }

  initializePublication(value: unknown) {
    this.initialize("publication", stableThemeSerialize(value));
  }

  updateDraft(theme: unknown) {
    this.update("draft-theme", this.serializeDraft(theme, this.numberValidity));
  }

  updateNumberValidity(path: string, badInput: boolean) {
    if (badInput) this.numberValidity.set(path, true);
    else this.numberValidity.delete(path);
    const current = this.current.get("draft-theme");
    if (current === undefined) throw new Error("Theme draft baseline is not loaded.");
    const parsed = JSON.parse(current) as { theme: unknown };
    this.updateDraft(parsed.theme);
  }

  initializeRawInputs(inputs: Readonly<Record<string, string>>) {
    let added = false;
    for (const [path, text] of Object.entries(inputs)) {
      if (!this.rawBaseline.has(path)) {
        const value = JSON.stringify({ text, parseError: "" });
        this.rawBaseline.set(path, value);
        this.rawCurrent.set(path, value);
        added = true;
      }
    }
    this.initializeRawDomain();
    if (added && this.baseline.has("raw-json")) {
      this.baseline.set("raw-json", this.serializeRaw(this.rawBaseline));
      this.update("raw-json", this.serializeRaw(this.rawCurrent));
    }
  }

  initializeRaw(path: string, text: string) {
    if (!this.rawBaseline.has(path)) {
      const value = JSON.stringify({ text, parseError: "" });
      this.rawBaseline.set(path, value);
      this.rawCurrent.set(path, value);
      this.initializeRawDomain();
    }
  }

  updateRaw(path: string, text: string, parseError: string) {
    if (!this.rawBaseline.has(path)) this.initializeRaw(path, text);
    this.rawCurrent.set(path, JSON.stringify({ text, parseError }));
    this.updateRawDomain();
  }

  applyRaw(path: string, text: string) {
    if (!this.rawBaseline.has(path)) this.initializeRaw(path, text);
    const value = JSON.stringify({ text, parseError: "" });
    this.rawBaseline.set(path, value);
    this.rawCurrent.set(path, value);
    if (this.baseline.has("raw-json")) {
      this.baseline.set("raw-json", this.serializeRaw(this.rawBaseline));
    }
    this.updateRawDomain();
  }

  confirmRawReset(theme: unknown) {
    this.rawBaseline.clear();
    this.rawCurrent.clear();
    this.initializeRawInputs(this.collectRawInputs(theme));
    const value = this.serializeRaw(this.rawBaseline);
    this.baseline.set("raw-json", value);
    this.current.set("raw-json", value);
    const state = this.state("raw-json");
    if (state?.status === "dirty" || state?.status === "failed") {
      this.transition("raw-json", { type: "revert" });
    }
  }

  beginDraft() {
    this.transition("draft-theme", { type: "begin" });
  }

  beginPublish() {
    if (!this.canStart("draft-theme") || !this.canStart("publication")) {
      throw new Error("Theme publish cannot start while a related operation is unresolved.");
    }
    this.transition("draft-theme", { type: "begin" });
    this.transition("publication", { type: "begin" });
    if (this.domains.includes("logo-association")) {
      this.transition("logo-association", { type: "begin" });
    }
  }

  confirmDraft(submitted: unknown, current: unknown) {
    this.baseline.set("draft-theme", this.serializeDraft(submitted, new Map()));
    this.current.set("draft-theme", this.serializeDraft(current, this.numberValidity));
    this.transition("draft-theme", {
      type: "confirm",
      dirtyAfterSave: !stringsMatch(
        this.baseline.get("draft-theme") ?? null,
        this.current.get("draft-theme") ?? null,
      ),
    });
  }

  confirmPublish(
    submitted: unknown,
    current: unknown,
    options: {
      draftCleared: boolean;
      logoAssociation?: { draftId: string | null; publishedId: string | null };
    },
  ) {
    this.baseline.set("draft-theme", this.serializeDraft(submitted, new Map()));
    this.current.set("draft-theme", this.serializeDraft(current, this.numberValidity));
    this.transition("draft-theme", {
      type: "confirm",
      dirtyAfterSave: !stringsMatch(
        this.baseline.get("draft-theme") ?? null,
        this.current.get("draft-theme") ?? null,
      ),
    });
    this.transition("publication", { type: "confirm" });
    const publication = stableThemeSerialize({
      published: submitted,
      draft: options.draftCleared ? null : submitted,
    });
    this.baseline.set("publication", publication);
    this.current.set("publication", publication);
    if (options.logoAssociation) {
      this.confirmLogoAssociation(
        options.logoAssociation.draftId,
        options.logoAssociation.publishedId,
      );
    }
  }

  failDraft(unknown: boolean) {
    this.fail("draft-theme", unknown);
  }

  failPublish(unknown: boolean) {
    this.fail("draft-theme", unknown);
    this.fail("publication", unknown);
    if (this.domains.includes("logo-association")) {
      this.fail("logo-association", unknown);
    }
  }

  markPartialPublish() {
    if (this.state("draft-theme")?.status === "saving") {
      this.transition("draft-theme", { type: "unknown" });
    }
    if (this.state("publication")?.status === "saving") {
      this.transition("publication", { type: "unknown" });
    }
    if (this.state("logo-association")?.status === "saving") {
      this.transition("logo-association", { type: "unknown" });
    }
  }

  initializeLogoAssociation(draftId: string | null, publishedId: string | null) {
    this.initialize("logo-association", JSON.stringify({ draftId, publishedId }));
  }

  updateLogoAssociation(draftId: string | null, publishedId: string | null) {
    this.update("logo-association", JSON.stringify({ draftId, publishedId }));
  }

  beginLogoUpload() {
    this.transition("logo-upload", { type: "begin" });
  }

  confirmLogoUpload(assetId: string) {
    this.baseline.set("logo-upload", assetId);
    this.current.set("logo-upload", assetId);
    this.transition("logo-upload", { type: "confirm" });
  }

  failLogoUpload(unknown: boolean) {
    this.fail("logo-upload", unknown);
  }

  beginLogoAssociation() {
    this.transition("logo-association", { type: "begin" });
  }

  confirmLogoAssociation(draftId: string | null, publishedId: string | null) {
    const value = JSON.stringify({ draftId, publishedId });
    this.baseline.set("logo-association", value);
    this.current.set("logo-association", value);
    this.transition("logo-association", { type: "confirm" });
  }

  failLogoAssociation(unknown: boolean) {
    this.fail("logo-association", unknown);
  }

  canStart(domain: ThemeProtectionDomain) {
    if (!this.active) return false;
    if (domain !== "logo-upload" && !this.baseline.has(domain)) return false;
    const status = this.state(domain)?.status;
    return status !== undefined && ![
      "saving", "unconfirmed", "retry-pending", "abandoned",
    ].includes(status);
  }

  state(domain: ThemeProtectionDomain) {
    return this.coordinator.getSnapshot().domains.find(
      (item) => item.sourceKey === this.sourceKey && item.domainKey === domain,
    )?.state;
  }

  deactivate() {
    if (!this.active) return;
    this.coordinator.unregisterSource(this.sourceKey);
    this.baseline.clear();
    this.current.clear();
    this.rawBaseline.clear();
    this.rawCurrent.clear();
    this.numberValidity.clear();
    this.active = false;
  }

  private initialize(domain: ThemeProtectionDomain, value: string) {
    if (!this.baseline.has(domain)) {
      this.baseline.set(domain, value);
      this.current.set(domain, value);
    }
  }

  private serializeDraft(
    theme: unknown,
    validity: ReadonlyMap<string, boolean>,
  ) {
    return stableThemeSerialize({
      theme,
      numberValidity: Object.fromEntries(
        [...validity].sort(([first], [second]) => first.localeCompare(second)),
      ),
    });
  }

  private update(domain: ThemeProtectionDomain, value: string) {
    const baseline = this.baseline.get(domain);
    if (baseline === undefined) throw new Error(`Theme ${domain} baseline is not loaded.`);
    this.current.set(domain, value);
    const state = this.state(domain);
    if (!state) throw new Error(`Theme ${domain} domain is not registered.`);
    if (value === baseline) {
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

  private updateRawDomain() {
    if (!this.domains.includes("raw-json") || !this.active) return;
    const baseline = this.serializeRaw(this.rawBaseline);
    const current = this.serializeRaw(this.rawCurrent);
    if (!this.baseline.has("raw-json")) {
      this.baseline.set("raw-json", baseline);
      this.current.set("raw-json", current);
      return;
    }
    this.update("raw-json", current);
  }

  private initializeRawDomain() {
    if (!this.active || !this.domains.includes("raw-json")) return;
    const initial = this.serializeRaw(this.rawBaseline);
    if (!this.baseline.has("raw-json")) {
      this.baseline.set("raw-json", initial);
      this.current.set("raw-json", initial);
    }
  }

  private serializeRaw(values: ReadonlyMap<string, string>) {
    return JSON.stringify(Object.fromEntries(
      [...values].sort(([first], [second]) => first.localeCompare(second)),
    ));
  }

  private collectRawInputs(theme: unknown) {
    const values: Record<string, string> = {};
    function visit(value: unknown, path: string[]) {
      if (Array.isArray(value)) {
        values[path.join(".")] = JSON.stringify(value, null, 2);
      } else if (value && typeof value === "object") {
        for (const [key, child] of Object.entries(value)) visit(child, [...path, key]);
      }
    }
    visit(theme, []);
    return values;
  }

  private fail(domain: ThemeProtectionDomain, unknown: boolean) {
    const status = this.state(domain)?.status;
    if (unknown && status === "saving") this.transition(domain, { type: "unknown" });
    else if (!unknown && (status === "saving" || status === "dirty" || status === "clean")) {
      this.transition(domain, { type: "fail" });
    }
  }

  private transition(domain: ThemeProtectionDomain, event: ProtectionDomainEvent) {
    this.coordinator.transitionDomain(this.sourceKey, domain, event);
  }
}
