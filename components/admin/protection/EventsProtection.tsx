"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useProtectionCoordinator, useProtectionSnapshot } from "@/components/admin/protection/ProtectionProvider";
import { EventsProtectionAdapter, type EventDomain } from "@/lib/protection/eventsAdapter";

export {
  ErasProtectionBoundary as EventsProtectionBoundary,
  useEraNavigation as useEventNavigation,
} from "@/components/admin/protection/ErasProtection";

export function useEventProtection(sourceKey: string) {
  const coordinator = useProtectionCoordinator();
  const snapshot = useProtectionSnapshot();
  const adapter = useMemo(() => new EventsProtectionAdapter(coordinator, sourceKey), [coordinator, sourceKey]);
  const [initialized, setInitialized] = useState<EventsProtectionAdapter | null>(null);

  useEffect(() => {
    adapter.activate();
    return () => adapter.deactivate();
  }, [adapter]);

  const initialize = useCallback((domain: Extract<EventDomain, "metadata" | "eras" | "relationships">, value: string) => {
    adapter.initialize(domain, value);
    setInitialized(adapter);
  }, [adapter]);
  const domains = snapshot.domains.filter((domain) => domain.sourceKey === sourceKey);
  return {
    adapter,
    initialize,
    ready: initialized === adapter && domains.some((domain) => domain.domainKey === "metadata"),
    saving: domains.some((domain) => domain.state.status === "saving"),
    unconfirmed: domains.some((domain) => domain.state.status === "unconfirmed"),
    unconfirmedRelationships: domains.some((domain) =>
      (domain.domainKey === "eras" || domain.domainKey === "relationships") && domain.state.status === "unconfirmed",
    ),
    abandoned: domains.some((domain) => domain.state.status === "abandoned"),
  };
}
