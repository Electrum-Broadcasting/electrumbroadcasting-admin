import type {
  ProtectionAggregateStatus,
  ProtectionDomainEvent,
  ProtectionDomainRegistration,
  ProtectionDomainState,
  ProtectionSnapshot,
} from "@/lib/protection/types";

export function createCleanProtectionState(): ProtectionDomainState {
  return {
    status: "clean",
    dirty: false,
    hasConfirmedWrite: false,
  };
}

function assertRetryContext(context: { key: string; fingerprint: string }) {
  if (!context.key.trim() || !context.fingerprint.trim()) {
    throw new Error("Retry context requires a non-empty key and fingerprint.");
  }
}

export function transitionProtectionState(
  current: ProtectionDomainState,
  event: ProtectionDomainEvent,
): ProtectionDomainState {
  if (current.status === "abandoned" && event.type !== "abandon") {
    throw new Error("An abandoned protection source cannot transition.");
  }

  switch (event.type) {
    case "edit":
      return {
        ...current,
        status:
          current.status === "saving" ||
          current.status === "unconfirmed" ||
          current.status === "retry-pending"
            ? current.status
            : "dirty",
        dirty: true,
      };

    case "begin":
      if (
        current.status === "saving" ||
        current.status === "unconfirmed" ||
        current.status === "retry-pending" ||
        current.status === "abandoned"
      ) {
        throw new Error(`Cannot begin an operation while state is ${current.status}.`);
      }
      return { ...current, status: "saving", retryContext: undefined };

    case "confirm": {
      if (
        current.status !== "saving" &&
        current.status !== "unconfirmed" &&
        current.status !== "retry-pending"
      ) {
        throw new Error(`Cannot confirm an operation while state is ${current.status}.`);
      }
      const dirty = event.dirtyAfterSave ?? false;
      return {
        status: dirty ? "dirty" : "saved",
        dirty,
        hasConfirmedWrite: true,
      };
    }

    case "fail":
      if (current.status === "saving" || current.status === "clean" || current.status === "dirty") {
        if (current.retryContext) {
          throw new Error("Cannot fail a retry while an earlier outcome is unconfirmed.");
        }
        return {
          ...current,
          status: "failed",
          dirty: event.dirty ?? current.dirty,
          retryContext: undefined,
        };
      }
      throw new Error(`Cannot fail an operation while state is ${current.status}.`);

    case "unknown":
      if (current.status !== "saving") {
        throw new Error(`Cannot mark an operation unconfirmed while state is ${current.status}.`);
      }
      return { ...current, status: "unconfirmed" };

    case "retry-pending":
      if (current.status !== "unconfirmed") {
        throw new Error(`Cannot set retry pending while state is ${current.status}.`);
      }
      assertRetryContext(event.retryContext);
      if (current.retryContext &&
          (current.retryContext.key !== event.retryContext.key ||
            current.retryContext.fingerprint !== event.retryContext.fingerprint)) {
        throw new Error("Cannot replace the context of an unconfirmed retry.");
      }
      return {
        ...current,
        status: "retry-pending",
        retryContext: { ...event.retryContext },
      };

    case "retry-started":
      if (current.status !== "retry-pending" || !current.retryContext) {
        throw new Error("A retry can start only when retry context is pending.");
      }
      return { ...current, status: "saving" };

    case "reconcile": {
      if (current.status !== "unconfirmed" && current.status !== "retry-pending") {
        throw new Error(`Cannot reconcile an operation while state is ${current.status}.`);
      }
      const dirty = event.dirtyAfterReconcile ?? current.dirty;
      if (event.committed) {
        return {
          status: dirty ? "dirty" : "saved",
          dirty,
          hasConfirmedWrite: true,
        };
      }
      return {
        status: dirty ? "dirty" : current.hasConfirmedWrite ? "saved" : "clean",
        dirty,
        hasConfirmedWrite: current.hasConfirmedWrite,
      };
    }

    case "revert":
      if (current.status !== "dirty" && current.status !== "failed") {
        throw new Error(`Cannot revert while state is ${current.status}.`);
      }
      if (current.status === "failed" && !current.dirty) {
        return { ...createCleanProtectionState(), hasConfirmedWrite: current.hasConfirmedWrite };
      }
      return {
        status: current.hasConfirmedWrite ? "saved" : "clean",
        dirty: false,
        hasConfirmedWrite: current.hasConfirmedWrite,
      };

    case "abandon":
      return {
        status: "abandoned",
        dirty: false,
        hasConfirmedWrite: current.hasConfirmedWrite,
      };
  }
}

export function validateProtectionDomainState(state: ProtectionDomainState) {
  if (state.status === "retry-pending" && !state.retryContext) {
    throw new Error("Retry-pending state requires retry context.");
  }
  if (state.status !== "retry-pending" && state.status !== "saving" &&
      state.status !== "unconfirmed" && state.retryContext) {
    throw new Error("Retry context is only valid while retry is unconfirmed, pending or in flight.");
  }
  if ((state.status === "clean" || state.status === "saved" || state.status === "abandoned") && state.dirty) {
    throw new Error(`${state.status} state cannot be dirty.`);
  }
  if (state.status === "dirty" && !state.dirty) {
    throw new Error("Dirty state must contain dirty input.");
  }
  if (
    state.retryContext &&
    (!state.retryContext.key.trim() || !state.retryContext.fingerprint.trim())
  ) {
    throw new Error("Retry context requires a non-empty key and fingerprint.");
  }
}

export function aggregateProtectionStates(
  registrations: readonly ProtectionDomainRegistration[],
): Omit<ProtectionSnapshot, "domains"> {
  const domains = registrations.map((registration) => registration.state);
  domains.forEach(validateProtectionDomainState);

  const hasDirty = domains.some((domain) => domain.dirty);
  const hasSaving = domains.some((domain) => domain.status === "saving");
  const hasSaved = domains.some((domain) => domain.status === "saved");
  const hasFailed = domains.some((domain) => domain.status === "failed");
  const hasUnconfirmed = domains.some((domain) => domain.status === "unconfirmed");
  const hasRetryPending = domains.some((domain) => domain.status === "retry-pending");
  const hasAbandoned = domains.length > 0 && domains.every((domain) => domain.status === "abandoned");
  const sourceDomains = new Map<string, ProtectionDomainState[]>();
  for (const registration of registrations) {
    const source = sourceDomains.get(registration.sourceKey) ?? [];
    source.push(registration.state);
    sourceDomains.set(registration.sourceKey, source);
  }
  const isPartiallySaved = [...sourceDomains.values()].some((source) => {
    const hasConfirmedDomain = source.some((domain) => domain.status === "saved");
    const hasUnresolvedDomain = source.some(
      (domain) =>
        domain.dirty ||
        domain.status === "saving" ||
        domain.status === "unconfirmed" ||
        domain.status === "retry-pending" ||
        domain.status === "failed",
    );
    return hasConfirmedDomain && hasUnresolvedDomain;
  });
  const isUnsafeToLeave =
    hasDirty || hasSaving || hasUnconfirmed || hasRetryPending || isPartiallySaved;

  let status: ProtectionAggregateStatus = "clean";
  if (domains.length > 0 && hasAbandoned) status = "abandoned";
  else if (hasSaving) status = "saving";
  else if (hasRetryPending) status = "retry-pending";
  else if (hasUnconfirmed) status = "unconfirmed";
  else if (isPartiallySaved) status = "partially-saved";
  else if (hasDirty) status = "dirty";
  else if (hasFailed) status = "failed";
  else if (hasSaved) status = "saved";

  return {
    status,
    hasDirty,
    hasSaving,
    hasSaved,
    hasFailed,
    hasUnconfirmed,
    hasRetryPending,
    hasAbandoned,
    isPartiallySaved,
    isUnsafeToLeave,
  };
}
