"use client";

import {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  createProtectionCoordinator,
  type ProtectionCoordinator,
} from "@/lib/protection/coordinator";
import type { ProtectionSnapshot } from "@/lib/protection/types";

const ProtectionContext = createContext<ProtectionCoordinator | null>(null);

export function ProtectionProvider({ children }: { children: ReactNode }) {
  const [coordinator] = useState(createProtectionCoordinator);
  return (
    <ProtectionContext.Provider value={coordinator}>
      {children}
    </ProtectionContext.Provider>
  );
}

export function useProtectionCoordinator() {
  const coordinator = useContext(ProtectionContext);
  if (!coordinator) {
    throw new Error("Protection hooks must be used within ProtectionProvider.");
  }
  return coordinator;
}

export function useProtectionSnapshot(): ProtectionSnapshot {
  const coordinator = useProtectionCoordinator();
  return useSyncExternalStore(
    coordinator.subscribe,
    coordinator.getSnapshot,
    coordinator.getSnapshot,
  );
}
