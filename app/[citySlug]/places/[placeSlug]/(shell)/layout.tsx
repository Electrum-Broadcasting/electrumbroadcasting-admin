import type { ReactNode } from "react";
import { CivicShell } from "@/components/admin/CivicShell";

// Route group: owns Place edit only; public Place detail is outside it.
export default function PlaceEditShellLayout({ children }: { children: ReactNode }) {
  return <CivicShell title="Places">{children}</CivicShell>;
}
