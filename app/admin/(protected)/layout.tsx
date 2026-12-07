import { AdminShell } from "@/components/admin/AdminShell";
import { getAdminContext } from "@/lib/admin/context";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { ThemeProtectionBoundary } from "@/components/admin/protection/ThemeProtection";

export default async function AdminProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { email, role } = await getAdminContext();

  return (
    <ToastProvider>
      <ThemeProtectionBoundary>
        <AdminShell email={email ?? "Unknown user"} role={role} title="Admin">
          {children}
        </AdminShell>
      </ThemeProtectionBoundary>
    </ToastProvider>
  );
}
