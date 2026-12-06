"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  ProtectionProvider,
  useProtectionCoordinator,
  useProtectionSnapshot,
} from "@/components/admin/protection/ProtectionProvider";
import {
  StoriesProtectionAdapter,
  STORY_CITY_EDITOR_CONFIG,
  type StoriesProtectionConfig,
  type StoryDraftDomain,
  type StoryUploadDomain,
} from "@/lib/protection/storiesAdapter";
import { createNavigationGuard } from "@/lib/protection/policy";
import type { NavigationSource } from "@/lib/protection/types";

export function StoriesProtectionBoundary({ children }: { children: ReactNode }) {
  return (
    <ProtectionProvider>
      <StoryNavigationGuard>{children}</StoryNavigationGuard>
    </ProtectionProvider>
  );
}

function StoryNavigationGuard({ children }: { children: ReactNode }) {
  const snapshot = useProtectionSnapshot();
  const requestNavigation = useStoriesNavigation();

  useEffect(() => {
    if (!snapshot.isUnsafeToLeave) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [snapshot.isUnsafeToLeave]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>("a[href]");
      if (
        !anchor ||
        anchor.hasAttribute("download") ||
        (anchor.target && anchor.target !== "_self")
      ) {
        return;
      }
      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin !== window.location.origin) return;
      if (
        destination.pathname === window.location.pathname &&
        destination.search === window.location.search &&
        destination.hash === window.location.hash
      ) {
        return;
      }

      const source: NavigationSource = anchor.closest(
        "header, [aria-label='Admin navigation']",
      )
        ? "shell-link"
        : anchor.pathname?.includes("/panoramas/")
          ? "panorama-link"
          : "page-link";
      if (!requestNavigation(source)) event.preventDefault();
    }

    function onSubmit(event: SubmitEvent) {
      const form = event.target;
      if (
        form instanceof HTMLFormElement &&
        form.dataset.protectionNavigation === "logout" &&
        !requestNavigation("shell-link")
      ) {
        event.preventDefault();
      }
    }

    window.addEventListener("click", onClick, true);
    window.addEventListener("submit", onSubmit, true);
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("submit", onSubmit, true);
    };
  }, [requestNavigation]);

  return <>{children}</>;
}

export function useStoriesNavigation() {
  const coordinator = useProtectionCoordinator();
  return useCallback(
    (
      source: NavigationSource,
      options?: { alreadyConfirmedLeave?: boolean; abandon?: boolean },
    ) => {
      const domains = coordinator
        .getSnapshot()
        .domains.filter(({ sourceKey }) => sourceKey.startsWith("stories:"));

      if (options?.alreadyConfirmedLeave) {
        if (options.abandon !== false) {
          for (const domain of domains) {
            if (domain.state.status !== "abandoned") {
              coordinator.transitionDomain(domain.sourceKey, domain.domainKey, {
                type: "abandon",
              });
            }
          }
        }
        return true;
      }

      const evaluation = createNavigationGuard(coordinator).evaluate({
        source,
        kind: "in-app",
      });
      if (evaluation.decision === "allow") return true;
      const prompt = evaluation.prompt;
      if (!prompt) throw new Error("Missing Story navigation prompt.");

      const confirmed = domains
        .filter(({ state }) => state.status === "saved" || state.hasConfirmedWrite)
        .map(({ domainKey }) => domainKey);
      const unresolved = domains
        .filter(
          ({ state }) =>
            state.dirty ||
            ["saving", "failed", "unconfirmed", "retry-pending"].includes(
              state.status,
            ),
        )
        .map(({ domainKey, state }) => `${domainKey} (${state.status})`);
      const message = [
        prompt.title,
        prompt.message,
        confirmed.length ? `Confirmed work: ${confirmed.join(", ")}.` : "",
        unresolved.length ? `Unresolved work: ${unresolved.join(", ")}.` : "",
      ]
        .filter(Boolean)
        .join("\n\n");

      if (evaluation.decision === "block") {
        window.alert(message);
        return false;
      }
      const leave = prompt.choices.find((choice) => choice.id === "leave");
      if (!leave) throw new Error("Missing Story leave choice.");
      if (
        !window.confirm(
          `${message}\n\nPress OK to ${leave.label.toLowerCase()}. Press Cancel to stay.`,
        )
      ) {
        return false;
      }
      if (options?.abandon !== false) {
        for (const domain of domains) {
          if (domain.state.status !== "abandoned") {
            coordinator.transitionDomain(domain.sourceKey, domain.domainKey, {
              type: "abandon",
            });
          }
        }
      }
      return true;
    },
    [coordinator],
  );
}

export function useStoryProtection(
  sourceKey: string,
  config: StoriesProtectionConfig = STORY_CITY_EDITOR_CONFIG,
) {
  const coordinator = useProtectionCoordinator();
  const snapshot = useProtectionSnapshot();
  const adapter = useMemo(
    () => new StoriesProtectionAdapter(coordinator, sourceKey, config),
    [config, coordinator, sourceKey],
  );
  const [initializedAdapter, setInitializedAdapter] =
    useState<StoriesProtectionAdapter | null>(null);

  useEffect(() => {
    adapter.activate();
    return () => adapter.deactivate();
  }, [adapter]);

  const initialize = useCallback(
    (
      drafts: Partial<Record<StoryDraftDomain, string>>,
    ) => {
      for (const domain of config.draftDomains) {
        const value = drafts[domain];
        if (value !== undefined) adapter.initialize(domain, value);
      }
      for (const domain of config.uploadDomains) adapter.initializeUpload(domain);
      setInitializedAdapter(adapter);
    },
    [adapter, config.draftDomains, config.uploadDomains],
  );

  const update = useCallback(
    (domain: StoryDraftDomain, value: string) => adapter.update(domain, value),
    [adapter],
  );
  const uploadState = useCallback(
    (
      domain: StoryUploadDomain,
      state: "saving" | "saved" | "failed" | "unconfirmed",
      url?: string,
    ) => {
      if (state === "saving") {
        const status = adapter.state(domain).status;
        if (
          status === "saving" ||
          status === "unconfirmed" ||
          status === "retry-pending" ||
          status === "abandoned"
        ) {
          return false;
        }
        adapter.beginUpload(domain);
      } else if (state === "saved") {
        if (!url) throw new Error("A confirmed Story upload requires its URL.");
        adapter.confirmUpload(domain, url);
      } else {
        adapter.failUpload(domain, state === "unconfirmed");
      }
      return true;
    },
    [adapter],
  );
  const confirmUploadReference = useCallback(
    (domain: StoryUploadDomain, url: string) =>
      adapter.confirmUploadReference(domain, url),
    [adapter],
  );
  const domains = snapshot.domains.filter(
    ({ sourceKey: registeredSource }) => registeredSource === sourceKey,
  );

  return {
    adapter,
    initialize,
    update,
    uploadState,
    confirmUploadReference,
    ready:
      initializedAdapter === adapter &&
      adapter.isInitialized("story-row") &&
      (!config.draftDomains.includes("relationships") ||
        adapter.isInitialized("relationships")),
    domains,
    isSaving: domains.some(({ state }) => state.status === "saving"),
    isUnconfirmed: domains.some(
      ({ state }) =>
        state.status === "unconfirmed" || state.status === "retry-pending",
    ),
    isAbandoned: domains.some(({ state }) => state.status === "abandoned"),
  };
}

export function StoryProtectionStatus() {
  const snapshot = useProtectionSnapshot();
  const domains = snapshot.domains.filter(({ sourceKey }) =>
    sourceKey.startsWith("stories:"),
  );
  const visible = domains.filter(
    ({ state }) => state.status !== "clean" && state.status !== "saved",
  );
  if (!visible.length) return null;

  return (
    <section aria-label="Story protection status" role="status" className="space-y-1">
      <h2 className="font-semibold">Story work status</h2>
      {snapshot.isPartiallySaved && (
        <p>Some Story changes are confirmed; other work remains unresolved.</p>
      )}
      <ul>
        {visible.map(({ domainKey, state }) => (
          <li key={domainKey}>
            {domainKey}:{" "}
            {state.status === "unconfirmed"
              ? "outcome unknown; verify persisted state before saving again"
              : state.status}
          </li>
        ))}
      </ul>
    </section>
  );
}
