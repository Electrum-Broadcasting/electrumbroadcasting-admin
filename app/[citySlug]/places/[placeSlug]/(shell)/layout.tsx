import type { ReactNode } from "react";
import { PlacesProtectionBoundary } from "@/components/admin/protection/PlacesProtection";

// Route group: owns Place edit only; public Place detail is outside it.
export default function PlaceEditShellLayout({ children }: { children: ReactNode }) {
  return <PlacesProtectionBoundary title="Places">{children}</PlacesProtectionBoundary>;
}
