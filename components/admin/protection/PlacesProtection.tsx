"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { CivicShell } from "@/components/admin/CivicShell";
import {
  ProtectionProvider,
  useProtectionCoordinator,
  useProtectionSnapshot,
} from "@/components/admin/protection/ProtectionProvider";
import type { ProtectionCoordinator } from "@/lib/protection/coordinator";
import { createNavigationGuard } from "@/lib/protection/policy";
import { PlacesProtectionAdapter, type PlaceMutationMode } from "@/lib/protection/placesAdapter";
import type { NavigationSource, ProtectionDomainRegistration } from "@/lib/protection/types";

function abandonRegisteredWork(
  coordinator: ProtectionCoordinator,
  domains: readonly ProtectionDomainRegistration[],
) {
  for (const domain of domains) {
    if (domain.state.status !== "abandoned") {
      coordinator.transitionDomain(domain.sourceKey, domain.domainKey, { type: "abandon" });
    }
  }
}

function requestPlacesNavigation(
  coordinator: ProtectionCoordinator,
  _href: string,
  source: NavigationSource,
  options?: { alreadyConfirmedLeave?: boolean; abandon?: boolean },
) {
  const domains = coordinator.getSnapshot().domains;
  if (options?.alreadyConfirmedLeave) {
    if (options.abandon !== false) abandonRegisteredWork(coordinator, domains);
    return true;
  }

  const evaluation = createNavigationGuard(coordinator).evaluate({
    source,
    kind: "in-app",
  });
  if (evaluation.decision === "allow") return true;

  const prompt = evaluation.prompt;
  if (!prompt) return false;
  if (evaluation.decision === "block") {
    window.alert(`${prompt.title}\n\n${prompt.message}`);
    return false;
  }

  const leaveChoice = prompt.choices.find((choice) => choice.id === "leave");
  const message = [
    prompt.title,
    prompt.message,
    leaveChoice
      ? `Press OK to ${leaveChoice.label.toLowerCase()}. Press Cancel to stay.`
      : "Press Cancel to stay.",
  ].join("\n\n");
  if (!window.confirm(message)) return false;
  abandonRegisteredWork(coordinator, domains);
  return true;
}

export function PlacesProtectionBoundary({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <ProtectionProvider>
      <PlacesProtectedShell title={title}>{children}</PlacesProtectedShell>
    </ProtectionProvider>
  );
}

function PlacesProtectedShell({ title, children }: { title: string; children: ReactNode }) {
  const coordinator = useProtectionCoordinator();
  const snapshot = useProtectionSnapshot();

  useEffect(() => {
    if (!snapshot.isUnsafeToLeave) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [snapshot.isUnsafeToLeave]);

  const requestNavigation = useCallback(
    (href: string, source: NavigationSource) =>
      requestPlacesNavigation(coordinator, href, source),
    [coordinator],
  );

  return (
    <CivicShell title={title} onBeforeNavigate={requestNavigation}>
      {children}
    </CivicShell>
  );
}

export function usePlacesProtection(sourceKey: string, mode: PlaceMutationMode) {
  const coordinator = useProtectionCoordinator();
  const snapshot = useProtectionSnapshot();
  const adapter = useMemo(
    () => new PlacesProtectionAdapter(coordinator, sourceKey, mode),
    [coordinator, mode, sourceKey],
  );
  const [initializedAdapter, setInitializedAdapter] =
    useState<PlacesProtectionAdapter | null>(null);

  useEffect(() => {
    adapter.activate();
    return () => adapter.deactivate();
  }, [adapter]);

  const initialize = useCallback(
    (draft: Parameters<PlacesProtectionAdapter["initialize"]>[0]) => {
      adapter.initialize(draft);
      setInitializedAdapter(adapter);
    },
    [adapter],
  );

  const domains = snapshot.domains.filter((domain) => domain.sourceKey === sourceKey);
  const metadataState = domains.find((domain) => domain.domainKey === "metadata")?.state;
  const lifecycleState = domains.find((domain) => domain.domainKey === "lifecycle")?.state;

  return {
    adapter,
    isReady: initializedAdapter === adapter && metadataState !== undefined,
    initialize,
    isSaving:
      metadataState?.status === "saving" || lifecycleState?.status === "saving",
    isUnconfirmed:
      metadataState?.status === "unconfirmed" ||
      metadataState?.status === "retry-pending",
    isAbandoned: metadataState?.status === "abandoned",
    lifecycleUnconfirmed:
      lifecycleState?.status === "unconfirmed" ||
      lifecycleState?.status === "retry-pending",
    hasUnsavedMetadata: metadataState?.dirty === true,
  };
}

export function usePlacesNavigation() {
  const coordinator = useProtectionCoordinator();
  const requestNavigation = useCallback(
    (
      href: string,
      source: NavigationSource,
      options?: { alreadyConfirmedLeave?: boolean; abandon?: boolean },
    ) => requestPlacesNavigation(coordinator, href, source, options),
    [coordinator],
  );

  return requestNavigation;
}
