"use client";

import { useCallback, useEffect, useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { ProtectionProvider, useProtectionCoordinator, useProtectionSnapshot } from "@/components/admin/protection/ProtectionProvider";
import { MomentsProtectionAdapter, type MomentDomain } from "@/lib/protection/momentsAdapter";
import { createNavigationGuard } from "@/lib/protection/policy";
import type { NavigationSource } from "@/lib/protection/types";

export function MomentsProtectionBoundary({ children }: { children: ReactNode }) {
  return <ProtectionProvider><MomentGuard>{children}</MomentGuard></ProtectionProvider>;
}

function MomentGuard({ children }: { children: ReactNode }) {
  const snapshot = useProtectionSnapshot();
  const navigate = useMomentNavigation();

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

export function useMomentNavigation() {
  const coordinator = useProtectionCoordinator();
  return useCallback((source: NavigationSource) => {
    const guard = createNavigationGuard(coordinator);
    const evaluation = guard.evaluate({ source, kind: "in-app" });
    if (evaluation.decision === "allow") return true;
    const snapshot = coordinator.getSnapshot();
    const sourceDomains = snapshot.domains.filter((domain) => domain.sourceKey.startsWith("moments:"));
    const confirmed = sourceDomains
      .filter(({ domainKey }) => domainKey !== "lifecycle")
      .filter(({ state }) => state.status === "saved" || state.hasConfirmedWrite)
      .map(({ domainKey }) => domainKey);
    const unresolved = sourceDomains
      .filter(({ state }) => state.dirty || ["dirty", "failed", "unconfirmed", "retry-pending", "saving"].includes(state.status))
      .map(({ domainKey, state }) => `${domainKey} (${state.status})`);
    const prompt = evaluation.prompt;
    if (!prompt) throw new Error("Missing Moment navigation prompt.");
    const message = [
      prompt.title,
      prompt.message,
      confirmed.length ? `Confirmed work: ${confirmed.join(", ")}.` : "",
      unresolved.length ? `Unresolved work: ${unresolved.join(", ")}.` : "",
    ].filter(Boolean).join("\n\n");
    if (evaluation.decision === "block") {
      window.alert(message);
      return false;
    }
    if (!window.confirm(`${message}\n\nPress OK to ${prompt.choices.find((choice) => choice.id === "leave")?.label.toLowerCase() ?? "leave"}. Press Cancel to stay.`)) {
      return false;
    }
    for (const domain of sourceDomains) {
      if (domain.state.status !== "abandoned") {
        coordinator.transitionDomain(domain.sourceKey, domain.domainKey, { type: "abandon" });
      }
    }
    return true;
  }, [coordinator]);
}

export function useMomentProtection(sourceKey: string) {
  const coordinator = useProtectionCoordinator();
  const snapshot = useProtectionSnapshot();
  const adapter = useMemo(() => new MomentsProtectionAdapter(coordinator, sourceKey), [coordinator, sourceKey]);
  const [initialized, setInitialized] = useState<MomentsProtectionAdapter | null>(null);

  useEffect(() => {
    adapter.activate();
    return () => adapter.deactivate();
  }, [adapter]);

  const initialize = useCallback((domain: Exclude<MomentDomain, "lifecycle">, value: string) => {
    adapter.initialize(domain, value);
    setInitialized(adapter);
  }, [adapter]);
  const domains = snapshot.domains.filter((domain) => domain.sourceKey === sourceKey);
  const ready = initialized === adapter && ["metadata", "typed", "graph"].every((key) =>
    domains.some((domain) => domain.domainKey === key));
  const confirmed = domains.filter(({ domainKey, state }) =>
    domainKey !== "lifecycle" && (state.status === "saved" || state.hasConfirmedWrite));
  const unresolved = domains.filter(({ state }) =>
    state.dirty || ["dirty", "failed", "unconfirmed", "retry-pending", "saving"].includes(state.status));

  return {
    adapter,
    initialize,
    ready,
    domains,
    saving: domains.some((domain) => domain.state.status === "saving"),
    unconfirmed: domains.some((domain) => domain.state.status === "unconfirmed"),
    retryPending: domains.some((domain) => domain.state.status === "retry-pending"),
    abandoned: domains.some((domain) => domain.state.status === "abandoned"),
    confirmed,
    unresolved,
    partiallySaved: confirmed.length > 0 && unresolved.some(({ domainKey }) => domainKey !== "lifecycle"),
    state(domain: MomentDomain) {
      return domains.find((item) => item.domainKey === domain)?.state;
    },
  };
}

export function MomentProtectionStatus() {
  const snapshot = useProtectionSnapshot();
  const domains = snapshot.domains.filter((domain) => domain.sourceKey.startsWith("moments:"));
  const visible = domains.filter(({ state }) => state.status !== "clean" || state.hasConfirmedWrite);
  if (!visible.length) return null;
  return (
    <section aria-label="Moment save status" role="status" className="space-y-1">
      <h2 className="font-semibold">Save status by domain</h2>
      <ul>
        {visible.map(({ domainKey, state }) => {
          const value = state.status === "dirty" && state.hasConfirmedWrite
            ? "earlier write confirmed; current edits are unsaved"
            : state.status === "retry-pending"
              ? "outcome unknown; same-key, same-payload retry pending"
              : state.status === "unconfirmed"
                ? "outcome unknown; verification required"
                : state.status;
          return <li key={domainKey}>{domainKey}: {value}</li>;
        })}
      </ul>
    </section>
  );
}
