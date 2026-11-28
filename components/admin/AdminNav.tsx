"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { AdminRole } from "@/lib/admin/types";
import { adminTables } from "@/lib/admin/config";

interface AdminNavProps {
  role: AdminRole;
  cityId?: string;
}

const ceoLinks = [
  { href: "/admin/CEO", label: "Dashboard" },
  { href: "/admin/CEO/cities", label: "Cities" },
  { href: "/admin/CEO/users", label: "Users" },
  { href: "/admin/CEO/stories", label: "Stories" },
  { href: "/admin/CEO/contributors", label: "Contributors" },
  { href: "/admin/CEO/themes", label: "Themes" },
  { href: "/admin/CEO/safety", label: "Safety" },
  { href: "/admin/ingestion", label: "Ingestion" },
  { href: "/admin/platform/system-logs", label: "System Logs" },
  { href: "/admin/platform/settings", label: "Settings" }
];

const cityAdminLinks = (cityId: string) => [
  { href: `/admin/city/${cityId}/pages`, label: "Pages" },
  { href: "/admin/ingestion", label: "Ingestion" }
];

const platformAdminLinks = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin/ingestion", label: "Ingestion" },
  ...Object.values(adminTables).filter((table) => table.key !== "admin_users").map((table) => ({
    href: table.route,
    label: table.label
  }))
];

function getLinks(role: AdminRole, pathname: string, cityId?: string) {
  switch (role) {
    case "CEO":
      return ceoLinks;

    case "CITY_ADMIN":
      return cityId && (pathname === `/admin/city/${cityId}/pages` || pathname.startsWith(`/admin/city/${cityId}/pages/`))
        ? cityAdminLinks(cityId)
        : [{ href: "/admin/ingestion", label: "Ingestion" }];

    case "EDITOR":
      return [];

    case "PLATFORM_ADMIN":
      return platformAdminLinks;

    default:
      return [];
  }
}

export function AdminNav({ role, cityId }: AdminNavProps) {
  const pathname = usePathname();
  const links = getLinks(role, pathname, cityId);
  const activeHref = links
    .filter((link) => pathname === link.href || pathname.startsWith(`${link.href}/`))
    .sort((first, second) => second.href.length - first.href.length)[0]?.href;

  return (
    <nav aria-label="Admin navigation" className="flex gap-1 overflow-x-auto lg:flex-col">
      {links.map((link) => {
        const active = link.href === activeHref;

        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`block shrink-0 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
