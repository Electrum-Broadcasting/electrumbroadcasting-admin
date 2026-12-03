import type { AdminRole } from "@/lib/admin/types";

export const SHELL_IDENTITY_ENDPOINT = "/api/admin/shell-identity";

export interface ShellIdentity {
  email: string;
  role: AdminRole;
}

const ROLES: readonly string[] = ["CEO", "PLATFORM_ADMIN", "CITY_ADMIN", "EDITOR"];

// Fails open: every failure (status, network, abort, malformed body) is null,
// and only email and role are ever returned.
export async function loadShellIdentity(
  options: { signal?: AbortSignal; fetcher?: typeof fetch } = {},
): Promise<ShellIdentity | null> {
  try {
    const fetcher = options.fetcher ?? fetch;
    const response = await fetcher(SHELL_IDENTITY_ENDPOINT, {
      cache: "no-store",
      credentials: "same-origin",
      signal: options.signal,
    });
    if (!response.ok) return null;

    const body = await response.json();
    if (!body || typeof body.email !== "string" || !ROLES.includes(body.role)) return null;
    return { email: body.email, role: body.role as AdminRole };
  } catch {
    return null;
  }
}
