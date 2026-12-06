import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { getAdminContext } from "@/lib/admin/context";
import { ThemeProtectionBoundary } from "@/components/admin/protection/ThemeProtection";

export default async function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getAdminContext();
  if (admin.role !== "CEO" && admin.role !== "PLATFORM_ADMIN") {
    redirect("/admin");
  }

  return (
    <ThemeProtectionBoundary>
      <AdminShell email={admin.email} role={admin.role} title="Platform Settings">
        {children}
      </AdminShell>
    </ThemeProtectionBoundary>
  );
}
