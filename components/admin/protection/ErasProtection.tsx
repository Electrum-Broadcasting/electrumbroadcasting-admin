"use client";

import { useCallback, useEffect, useMemo, useState, type MouseEvent, type ReactNode } from "react";
import {
  ProtectionProvider,
  useProtectionCoordinator,
  useProtectionSnapshot,
} from "@/components/admin/protection/ProtectionProvider";
import { ErasProtectionAdapter, type EraDraft } from "@/lib/protection/erasAdapter";
import { createNavigationGuard } from "@/lib/protection/policy";
import type { NavigationSource } from "@/lib/protection/types";

export function ErasProtectionBoundary({ children }: { children: ReactNode }) {
  return <ProtectionProvider><EraGuard>{children}</EraGuard></ProtectionProvider>;
}

function EraGuard({ children }: { children: ReactNode }) {
  const snapshot = useProtectionSnapshot();
  const navigate = useEraNavigation();

  useEffect(() => {
    if (!snapshot.isUnsafeToLeave) return;
    function beforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [snapshot.isUnsafeToLeave]);

  function onClick(event: MouseEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!(event.target instanceof Element)) return;
    const anchor = event.target.closest<HTMLAnchorElement>("a[href]");
    if (!anchor || anchor.hasAttribute("download") || (anchor.target && anchor.target !== "_self")) return;
    const url = new URL(anchor.href, window.location.href);
    if (url.origin !== window.location.origin) return;
    if (url.pathname === window.location.pathname && url.search === window.location.search) return;
    if (!navigate("page-link")) event.preventDefault();
  }

  return <div onClickCapture={onClick}>{children}</div>;
}

export function useEraNavigation() {
  const coordinator = useProtectionCoordinator();
  return useCallback((source: NavigationSource) => {
    const evaluation = createNavigationGuard(coordinator).evaluate({ source, kind: "in-app" });
    if (evaluation.decision === "allow") return true;
    const prompt = evaluation.prompt;
    if (!prompt) throw new Error("Missing Era navigation prompt.");
    if (evaluation.decision === "block") {
      window.alert(`${prompt.title}\n\n${prompt.message}`);
      return false;
    }
    const leave = prompt.choices.find((choice) => choice.id === "leave");
    if (!leave) throw new Error("Missing Era leave choice.");
    if (!window.confirm(`${prompt.title}\n\n${prompt.message}\n\nPress OK to ${leave.label.toLowerCase()}. Press Cancel to stay.`)) return false;
    for (const domain of coordinator.getSnapshot().domains) {
      if (domain.state.status !== "abandoned") {
        coordinator.transitionDomain(domain.sourceKey, domain.domainKey, { type: "abandon" });
      }
    }
    return true;
  }, [coordinator]);
}

export function useEraProtection(sourceKey: string) {
  const coordinator = useProtectionCoordinator();
  const snapshot = useProtectionSnapshot();
  const adapter = useMemo(() => new ErasProtectionAdapter(coordinator, sourceKey), [coordinator, sourceKey]);
  const [initialized, setInitialized] = useState<ErasProtectionAdapter | null>(null);

  useEffect(() => {
    adapter.activate();
    return () => adapter.deactivate();
  }, [adapter]);

  const initialize = useCallback((draft: EraDraft) => {
    adapter.initialize(draft);
    setInitialized(adapter);
  }, [adapter]);
  const domains = snapshot.domains.filter((domain) => domain.sourceKey === sourceKey);
  return {
    adapter,
    initialize,
    ready: initialized === adapter && domains.some((domain) => domain.domainKey === "metadata"),
    saving: domains.some((domain) => domain.state.status === "saving"),
    unconfirmed: domains.some((domain) => domain.state.status === "unconfirmed"),
    abandoned: domains.some((domain) => domain.state.status === "abandoned"),
  };
}
