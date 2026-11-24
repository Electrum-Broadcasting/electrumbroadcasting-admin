import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { requirePlatformAdmin } from "@/lib/admin/guards";

export default async function CeoAreaLayout({
  children,
}: {
  children: ReactNode;
}) {
  const admin = await requirePlatformAdmin();

  return (
    <AdminShell email={admin.email} role={admin.role} title="CEO Dashboard">
      {children}
    </AdminShell>
  );
}
