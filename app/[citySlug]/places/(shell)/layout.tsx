import type { ReactNode } from "react";
import { PlacesProtectionBoundary } from "@/components/admin/protection/PlacesProtection";

// Route group: owns Place list and create only; public Place detail is outside it.
export default function PlacesShellLayout({ children }: { children: ReactNode }) {
  return <PlacesProtectionBoundary title="Places">{children}</PlacesProtectionBoundary>;
}
