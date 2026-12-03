import type { ProtectionCoordinator } from "@/lib/protection/coordinator";
import type { ProtectionDomainState } from "@/lib/protection/types";

export const PLACE_METADATA_DOMAIN = "metadata";
export const PLACE_LIFECYCLE_DOMAIN = "lifecycle";

const PLACE_TEXT_FIELDS = [
  "name",
  "slug",
  "place_type",
  "description",
  "neighborhood",
] as const;

const PLACE_NUMBER_FIELDS = [
  "latitude",
  "longitude",
  "year_built",
  "year_demolished",
] as const;

export type PlaceTextField = (typeof PLACE_TEXT_FIELDS)[number];
export type PlaceNumberField = (typeof PLACE_NUMBER_FIELDS)[number];
export type PlaceDraft = Record<PlaceTextField | PlaceNumberField, string>;
export type PlaceMutationMode = "create" | "edit";

export type PlaceMutationData = {
  name: string;
  slug: string;
  place_type: string;
  description: string;
  latitude: number | null;
  longitude: number | null;
  year_built: number | null;
  year_demolished: number | null;
  neighborhood: string;
};

export type PlacePayloadResult =
  | { ok: true; data: PlaceMutationData }
  | { ok: false; error: string };

const EMPTY_PLACE_DRAFT: PlaceDraft = Object.freeze({
  name: "",
  slug: "",
  place_type: "",
  description: "",
  latitude: "",
  longitude: "",
  year_built: "",
  year_demolished: "",
  neighborhood: "",
});

export function createEmptyPlaceDraft(): PlaceDraft {
  return { ...EMPTY_PLACE_DRAFT };
}

export function placeDraftFromRecord(record: Record<string, unknown>): PlaceDraft {
  const draft = createEmptyPlaceDraft();
  for (const field of PLACE_TEXT_FIELDS) {
    const value = record[field];
    draft[field] = typeof value === "string" ? value : "";
  }
  for (const field of PLACE_NUMBER_FIELDS) {
    const value = record[field];
    draft[field] =
      (typeof value === "number" || (typeof value === "string" && value.trim() !== "")) &&
      Number.isFinite(Number(value))
        ? String(value)
        : "";
  }
  return draft;
}

function normalizedNumber(value: string) {
  if (!value.trim()) return "";
  const parsed = Number(value);
  return Number.isFinite(parsed) ? String(parsed) : value;
}

export function normalizePlaceDraft(draft: PlaceDraft): PlaceDraft {
  return {
    ...draft,
    name: draft.name.trim(),
    latitude: normalizedNumber(draft.latitude),
    longitude: normalizedNumber(draft.longitude),
    year_built: normalizedNumber(draft.year_built),
    year_demolished: normalizedNumber(draft.year_demolished),
  };
}

export function placeDraftsEqual(first: PlaceDraft, second: PlaceDraft) {
  const normalizedFirst = normalizePlaceDraft(first);
  const normalizedSecond = normalizePlaceDraft(second);
  return (
    PLACE_TEXT_FIELDS.every((field) => normalizedFirst[field] === normalizedSecond[field]) &&
    PLACE_NUMBER_FIELDS.every((field) => normalizedFirst[field] === normalizedSecond[field])
  );
}

function parseNumberField(value: string, field: PlaceNumberField): number | null | string {
  if (!value.trim()) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return `Enter a valid ${field.replaceAll("_", " ")}.`;
  if ((field === "year_built" || field === "year_demolished") && !Number.isInteger(parsed)) {
    return `Enter a whole number for ${field.replaceAll("_", " ")}.`;
  }
  return parsed;
}

export function placeDraftToMutationData(draft: PlaceDraft): PlacePayloadResult {
  const numbers = Object.fromEntries(
    PLACE_NUMBER_FIELDS.map((field) => [field, parseNumberField(draft[field], field)]),
  ) as Record<PlaceNumberField, number | null | string>;
  const invalid = PLACE_NUMBER_FIELDS.find((field) => typeof numbers[field] === "string");
  if (invalid) return { ok: false, error: numbers[invalid] as string };

  return {
    ok: true,
    data: {
      name: draft.name,
      slug: draft.slug,
      place_type: draft.place_type,
      description: draft.description,
      latitude: numbers.latitude as number | null,
      longitude: numbers.longitude as number | null,
      year_built: numbers.year_built as number | null,
      year_demolished: numbers.year_demolished as number | null,
      neighborhood: draft.neighborhood,
    },
  };
}

function slugFromName(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function confirmedPlaceDraft(
  draft: PlaceDraft,
  mode: PlaceMutationMode,
): PlaceDraft {
  const confirmed = normalizePlaceDraft(draft);
  if (mode === "create" && !confirmed.slug.trim()) {
    confirmed.slug = slugFromName(confirmed.name);
  }
  return confirmed;
}

export function isPlaceMutationConfirmation(
  value: unknown,
  options: {
    operation: "create_pending" | "edit_metadata" | "approve" | "hide" | "restore";
    cityId?: string;
    placeId?: string;
  },
): value is {
  place_id: string;
  city_id: string;
  audit_id: string;
  operation: typeof options.operation;
} {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const result = value as Record<string, unknown>;
  return (
    typeof result.place_id === "string" &&
    result.place_id.length > 0 &&
    typeof result.city_id === "string" &&
    result.city_id.length > 0 &&
    (options.cityId === undefined || result.city_id === options.cityId) &&
    typeof result.audit_id === "string" &&
    result.audit_id.length > 0 &&
    result.operation === options.operation &&
    (options.placeId === undefined || result.place_id === options.placeId)
  );
}

export class PlacesProtectionAdapter {
  private active = false;
  private baseline: PlaceDraft | null = null;
  private current: PlaceDraft | null = null;
  private metadataState: ProtectionDomainState = {
    status: "clean",
    dirty: false,
    hasConfirmedWrite: false,
  };
  private lifecycleState: ProtectionDomainState = {
    status: "clean",
    dirty: false,
    hasConfirmedWrite: false,
  };

  constructor(
    private readonly coordinator: ProtectionCoordinator,
    readonly sourceKey: string,
    private readonly mode: PlaceMutationMode,
  ) {}

  activate() {
    if (this.active) return;
    this.coordinator.registerSource(this.sourceKey);
    this.coordinator.registerDomain(this.sourceKey, PLACE_METADATA_DOMAIN, this.metadataState);
    this.coordinator.registerDomain(this.sourceKey, PLACE_LIFECYCLE_DOMAIN, this.lifecycleState);
    this.active = true;
  }

  initialize(draft: PlaceDraft) {
    if (!this.active) throw new Error("Places protection adapter is not active.");
    const normalized = normalizePlaceDraft(draft);
    if (this.baseline) {
      if (!placeDraftsEqual(this.baseline, normalized)) {
        throw new Error("Places protection baseline is already initialized.");
      }
      return;
    }
    this.baseline = normalized;
    this.current = normalized;
  }

  updateDraft(draft: PlaceDraft) {
    if (!this.active || !this.baseline) {
      throw new Error("Places protection requires a loaded baseline before edits.");
    }
    const next = normalizePlaceDraft(draft);
    const changed = !placeDraftsEqual(this.current ?? this.baseline, next);
    this.current = next;
    if (!changed) return;

    if (placeDraftsEqual(next, this.baseline)) {
      if (this.metadataState.status === "dirty" || this.metadataState.status === "failed") {
        this.metadataState = this.coordinator.transitionDomain(
          this.sourceKey,
          PLACE_METADATA_DOMAIN,
          { type: "revert" },
        );
      }
      return;
    }

    if (this.metadataState.status !== "abandoned") {
      this.metadataState = this.coordinator.transitionDomain(
        this.sourceKey,
        PLACE_METADATA_DOMAIN,
        { type: "edit" },
      );
    }
  }

  beginMetadataSave() {
    this.metadataState = this.coordinator.transitionDomain(
      this.sourceKey,
      PLACE_METADATA_DOMAIN,
      { type: "begin" },
    );
  }

  confirmMetadataSave(submittedDraft: PlaceDraft) {
    const confirmed = confirmedPlaceDraft(submittedDraft, this.mode);
    const submitted = normalizePlaceDraft(submittedDraft);
    if (placeDraftsEqual(this.current ?? submitted, submitted)) {
      this.current = confirmed;
    }
    this.baseline = confirmed;
    this.metadataState = this.coordinator.transitionDomain(
      this.sourceKey,
      PLACE_METADATA_DOMAIN,
      {
        type: "confirm",
        dirtyAfterSave: !placeDraftsEqual(this.current ?? confirmed, confirmed),
      },
    );
    return confirmed;
  }

  failMetadataSave() {
    this.metadataState = this.coordinator.transitionDomain(
      this.sourceKey,
      PLACE_METADATA_DOMAIN,
      {
        type: "fail",
        dirty: this.baseline !== null && !placeDraftsEqual(this.current ?? this.baseline, this.baseline),
      },
    );
  }

  markMetadataUnconfirmed() {
    this.metadataState = this.coordinator.transitionDomain(
      this.sourceKey,
      PLACE_METADATA_DOMAIN,
      { type: "unknown" },
    );
  }

  beginLifecycle() {
    this.lifecycleState = this.coordinator.transitionDomain(
      this.sourceKey,
      PLACE_LIFECYCLE_DOMAIN,
      { type: "begin" },
    );
  }

  confirmLifecycle() {
    this.lifecycleState = this.coordinator.transitionDomain(
      this.sourceKey,
      PLACE_LIFECYCLE_DOMAIN,
      { type: "confirm" },
    );
  }

  failLifecycle() {
    this.lifecycleState = this.coordinator.transitionDomain(
      this.sourceKey,
      PLACE_LIFECYCLE_DOMAIN,
      { type: "fail" },
    );
  }

  markLifecycleUnconfirmed() {
    this.lifecycleState = this.coordinator.transitionDomain(
      this.sourceKey,
      PLACE_LIFECYCLE_DOMAIN,
      { type: "unknown" },
    );
  }

  abandon() {
    if (!this.active) return;
    this.abandonMetadata();
    if (this.lifecycleState.status !== "abandoned") {
      this.lifecycleState = this.coordinator.transitionDomain(
        this.sourceKey,
        PLACE_LIFECYCLE_DOMAIN,
        { type: "abandon" },
      );
    }
  }

  abandonMetadata() {
    if (!this.active || this.metadataState.status === "abandoned") return;
    this.metadataState = this.coordinator.transitionDomain(
      this.sourceKey,
      PLACE_METADATA_DOMAIN,
      { type: "abandon" },
    );
  }

  get metadataStatus() {
    return this.metadataState.status;
  }

  get lifecycleStatus() {
    return this.lifecycleState.status;
  }

  deactivate() {
    if (!this.active) return;
    this.coordinator.unregisterSource(this.sourceKey);
    this.active = false;
  }
}
