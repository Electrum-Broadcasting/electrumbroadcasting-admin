"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useProtectionCoordinator, useProtectionSnapshot } from "@/components/admin/protection/ProtectionProvider";
import { EntitiesProtectionAdapter, type EntityUploadDomain } from "@/lib/protection/entitiesAdapter";

export { ErasProtectionBoundary as EntitiesProtectionBoundary, useEraNavigation as useEntityNavigation }
  from "@/components/admin/protection/ErasProtection";

export function useEntityProtection(sourceKey: string) {
  const coordinator = useProtectionCoordinator();
  const snapshot = useProtectionSnapshot();
  const adapter = useMemo(() => new EntitiesProtectionAdapter(coordinator, sourceKey), [coordinator, sourceKey]);
  const [initialized, setInitialized] = useState<EntitiesProtectionAdapter | null>(null);
  const [unconfirmedUpload, setUnconfirmedUpload] = useState<string | null>(null);
  useEffect(() => { adapter.activate(); return () => adapter.deactivate(); }, [adapter]);
  const initialize = useCallback((domain: "metadata" | "media" | "relationships", value: string) => {
    adapter.initialize(domain, value); setInitialized(adapter);
  }, [adapter]);
  const entries = snapshot.domains.filter((domain) => domain.sourceKey === sourceKey);
  const uploadObserver = useCallback((domain: EntityUploadDomain) => ({
    start: () => { if (!adapter.canStart()) return false; adapter.begin(domain); return true; },
    confirm: () => adapter.confirm(domain),
    unknown: (path: string) => { adapter.fail(domain, true); setUnconfirmedUpload(path); },
  }), [adapter]);
  return {
    adapter, initialize, uploadObserver, unconfirmedUpload,
    ready: initialized === adapter && entries.some((entry) => entry.domainKey === "metadata"),
    saving: entries.some((entry) => entry.state.status === "saving"),
    unconfirmed: entries.some((entry) => entry.state.status === "unconfirmed"),
    abandoned: entries.some((entry) => entry.state.status === "abandoned"),
  };
}
