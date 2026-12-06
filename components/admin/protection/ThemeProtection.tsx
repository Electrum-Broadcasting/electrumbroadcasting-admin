"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type MouseEvent,
  type ReactNode,
  type FormEvent,
} from "react";
import {
  ProtectionProvider,
  useProtectionCoordinator,
  useProtectionSnapshot,
} from "@/components/admin/protection/ProtectionProvider";
import { createNavigationGuard } from "@/lib/protection/policy";
import {
  ThemeProtectionAdapter,
  type ThemeProtectionDomain,
} from "@/lib/protection/themeAdapter";
import type { NavigationSource } from "@/lib/protection/types";

export function ThemeProtectionBoundary({ children }: { children: ReactNode }) {
  return (
    <ProtectionProvider>
      <ThemeNavigationBoundary>{children}</ThemeNavigationBoundary>
    </ProtectionProvider>
  );
}

function ThemeNavigationBoundary({ children }: { children: ReactNode }) {
  const snapshot = useProtectionSnapshot();
  const requestNavigation = useThemeNavigation();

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
    if (event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!(event.target instanceof Element)) return;
    const anchor = event.target.closest<HTMLAnchorElement>("a[href]");
    if (!anchor || anchor.hasAttribute("download") ||
        (anchor.target && anchor.target !== "_self")) return;
    const url = new URL(anchor.href, window.location.href);
    if (url.origin === window.location.origin &&
        url.pathname === window.location.pathname &&
        url.search === window.location.search) return;
    if (!requestNavigation("shell-link")) event.preventDefault();
  }

  function onSubmit(event: FormEvent<HTMLDivElement>) {
    if (!(event.target instanceof HTMLFormElement) ||
        event.target.dataset.protectionNavigation !== "logout") return;
    if (!requestNavigation("external-navigation")) event.preventDefault();
  }

  return (
    <div className="contents" onClickCapture={onClick} onSubmitCapture={onSubmit}>
      {children}
    </div>
  );
}

export function useThemeNavigation() {
  const coordinator = useProtectionCoordinator();
  return useCallback((source: NavigationSource) => {
    const evaluation = createNavigationGuard(coordinator).evaluate({
      source,
      kind: "in-app",
    });
    if (evaluation.decision === "allow") return true;
    const snapshot = coordinator.getSnapshot();
    const themeDomains = snapshot.domains.filter(({ sourceKey }) =>
      sourceKey.startsWith("theme:"));
    const confirmed = themeDomains
      .filter(({ state }) => state.status === "saved" || state.hasConfirmedWrite)
      .map(({ domainKey }) => domainKey);
    const unresolved = themeDomains
      .filter(({ state }) =>
        state.dirty || ["dirty", "failed", "saving", "unconfirmed", "retry-pending"]
          .includes(state.status))
      .map(({ domainKey, state }) => `${domainKey} (${state.status})`);
    const prompt = evaluation.prompt;
    if (!prompt) throw new Error("Missing Theme navigation prompt.");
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
    const leaveLabel = prompt.choices.find((choice) => choice.id === "leave")?.label;
    if (!leaveLabel || !window.confirm(
      `${message}\n\nPress OK to ${leaveLabel.toLowerCase()}. Press Cancel to stay.`,
    )) return false;
    return true;
  }, [coordinator]);
}

export function useThemeProtection(
  sourceKey: string,
  global = false,
  enabled = true,
) {
  const coordinator = useProtectionCoordinator();
  const snapshot = useProtectionSnapshot();
  const domains = useMemo<ThemeProtectionDomain[]>(() => [
    "draft-theme",
    "publication",
    "raw-json",
    ...(global ? ["logo-upload" as const, "logo-association" as const] : []),
  ], [global]);
  const adapter = useMemo(
    () => new ThemeProtectionAdapter(coordinator, sourceKey, domains),
    [coordinator, domains, sourceKey],
  );
  const [activeAdapter, setActiveAdapter] = useState<ThemeProtectionAdapter | null>(null);

  useEffect(() => {
    if (!enabled) return;
    adapter.activate();
    setActiveAdapter(adapter);
    return () => {
      adapter.deactivate();
    };
  }, [adapter, enabled]);

  const registered = snapshot.domains.filter(({ sourceKey: key }) => key === sourceKey);
  const ready = enabled && activeAdapter === adapter &&
    domains.every((domain) => registered.some((entry) => entry.domainKey === domain));

  return {
    adapter,
    ready,
    domains: registered,
    saving: registered.some(({ state }) => state.status === "saving"),
    unconfirmed: registered.some(({ state }) =>
      state.status === "unconfirmed" || state.status === "retry-pending"),
    dirty: registered.some(({ state }) => state.dirty),
    failed: registered.some(({ state }) => state.status === "failed"),
    canStart(domain: ThemeProtectionDomain) {
      return ready && adapter.canStart(domain);
    },
    state(domain: ThemeProtectionDomain) {
      return registered.find((entry) => entry.domainKey === domain)?.state;
    },
  };
}

export type ThemeProtectionHandle = ReturnType<typeof useThemeProtection>;

export function ThemeProtectionStatus() {
  const snapshot = useProtectionSnapshot();
  const domains = snapshot.domains.filter(({ sourceKey }) =>
    sourceKey.startsWith("theme:"));
  const visible = domains.filter(({ state }) =>
    state.status !== "clean" || state.hasConfirmedWrite);
  if (!visible.length) return null;
  return (
    <section aria-label="Theme save status" role="status" className="rounded border p-3">
      <h3 className="font-semibold">Theme protection status</h3>
      <ul className="text-sm">
        {visible.map(({ sourceKey, domainKey, state }) => (
          <li key={`${sourceKey}/${domainKey}`}>
            {domainKey}: {state.status}{state.dirty ? " (unsaved changes)" : ""}
          </li>
        ))}
      </ul>
    </section>
  );
}
