import { NextResponse } from "next/server";
import { resolveAdminContext } from "@/lib/admin/context";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

// Presentation-only identity for the civic shell. It must never be used to
// authorize anything and must only be called from the browser, never during
// server rendering. Cookie writes are legal here (Route Handler context).
export async function GET() {
  try {
    const result = await resolveAdminContext();

    if (!result.ok) {
      const unauthenticated = result.reason === "unauthenticated";
      return NextResponse.json(
        { error: unauthenticated ? "Unauthorized" : "Forbidden" },
        { status: unauthenticated ? 401 : 403, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      { email: result.admin.email, role: result.admin.role },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("Shell identity resolution failed:", error);
    return NextResponse.json(
      { error: "Unable to resolve shell identity" },
      { status: 500, headers: NO_STORE },
    );
  }
}
