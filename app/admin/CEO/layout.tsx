import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { requirePlatformAdmin } from "@/lib/admin/guards";
import { ThemeProtectionBoundary } from "@/components/admin/protection/ThemeProtection";

export default async function CeoAreaLayout({
  children,
}: {
  children: ReactNode;
}) {
  const admin = await requirePlatformAdmin();

  return (
    <ThemeProtectionBoundary>
      <AdminShell email={admin.email} role={admin.role} title="CEO Dashboard">
        {children}
      </AdminShell>
    </ThemeProtectionBoundary>
  );
}
