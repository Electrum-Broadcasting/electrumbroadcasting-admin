import type { ReactNode } from "react";
import { CivicShell } from "@/components/admin/CivicShell";

// Route group: owns Place list and create only; public Place detail is outside it.
export default function PlacesShellLayout({ children }: { children: ReactNode }) {
  return <CivicShell title="Places">{children}</CivicShell>;
}
