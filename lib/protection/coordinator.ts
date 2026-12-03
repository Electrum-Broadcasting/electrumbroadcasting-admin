import {
  aggregateProtectionStates,
  createCleanProtectionState,
  transitionProtectionState,
  validateProtectionDomainState,
} from "@/lib/protection/state";
import type {
  ProtectionDomainEvent,
  ProtectionDomainRegistration,
  ProtectionDomainState,
  ProtectionSnapshot,
} from "@/lib/protection/types";

function validateKey(key: string, label: string) {
  if (!key.trim()) throw new Error(`${label} must be a non-empty stable key.`);
}

function copyState(state: ProtectionDomainState): ProtectionDomainState {
  return {
    ...state,
    retryContext: state.retryContext ? { ...state.retryContext } : undefined,
  };
}

function sameState(first: ProtectionDomainState, second: ProtectionDomainState) {
  return (
    first.status === second.status &&
    first.dirty === second.dirty &&
    first.hasConfirmedWrite === second.hasConfirmedWrite &&
    first.retryContext?.key === second.retryContext?.key &&
    first.retryContext?.fingerprint === second.retryContext?.fingerprint
  );
}

export class ProtectionCoordinator {
  private readonly sources = new Map<string, Map<string, ProtectionDomainState>>();
  private readonly listeners = new Set<() => void>();
  private snapshot: ProtectionSnapshot = {
    ...aggregateProtectionStates([]),
    domains: [],
  };

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getSnapshot = () => this.snapshot;

  registerSource(sourceKey: string) {
    validateKey(sourceKey, "Protection source key");
    if (this.sources.has(sourceKey)) return;
    this.sources.set(sourceKey, new Map());
    this.refresh();
  }

  registerDomain(
    sourceKey: string,
    domainKey: string,
    initialState: ProtectionDomainState = createCleanProtectionState(),
  ) {
    validateKey(sourceKey, "Protection source key");
    validateKey(domainKey, "Protection domain key");
    const source = this.sources.get(sourceKey);
    if (!source) throw new Error(`Protection source "${sourceKey}" is not registered.`);
    validateProtectionDomainState(initialState);

    const existing = source.get(domainKey);
    if (existing) {
      if (!sameState(existing, initialState)) {
        throw new Error(`Protection domain "${sourceKey}/${domainKey}" is already registered.`);
      }
      return;
    }

    source.set(domainKey, copyState(initialState));
    this.refresh();
  }

  updateDomain(sourceKey: string, domainKey: string, state: ProtectionDomainState) {
    const source = this.sources.get(sourceKey);
    const previous = source?.get(domainKey);
    if (!source || !previous) {
      throw new Error(`Protection domain "${sourceKey}/${domainKey}" is not registered.`);
    }
    validateProtectionDomainState(state);
    if (sameState(previous, state)) return;
    source.set(domainKey, copyState(state));
    this.refresh();
  }

  transitionDomain(sourceKey: string, domainKey: string, event: ProtectionDomainEvent) {
    const source = this.sources.get(sourceKey);
    const current = source?.get(domainKey);
    if (!current) {
      throw new Error(`Protection domain "${sourceKey}/${domainKey}" is not registered.`);
    }
    const next = transitionProtectionState(current, event);
    this.updateDomain(sourceKey, domainKey, next);
    return next;
  }

  unregisterDomain(sourceKey: string, domainKey: string) {
    const source = this.sources.get(sourceKey);
    if (!source?.delete(domainKey)) return;
    this.refresh();
  }

  unregisterSource(sourceKey: string) {
    if (!this.sources.delete(sourceKey)) return;
    this.refresh();
  }

  private refresh() {
    const domains: ProtectionDomainRegistration[] = [];
    for (const [sourceKey, source] of this.sources) {
      for (const [domainKey, state] of source) {
        domains.push({
          sourceKey,
          domainKey,
          state: Object.freeze(copyState(state)),
        });
      }
    }

    this.snapshot = Object.freeze({
      ...aggregateProtectionStates(domains),
      domains: Object.freeze(domains),
    });
    this.listeners.forEach((listener) => listener());
  }
}

export function createProtectionCoordinator() {
  return new ProtectionCoordinator();
}
