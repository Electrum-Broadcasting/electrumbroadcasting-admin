import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getAdminContext } from "@/lib/admin/context";
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";

function canManageContributors(role: string) {
  return role === "CEO" || role === "PLATFORM_ADMIN";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

async function rollbackContributorProvisioning(
  operationId: string,
  rollbackToken: string
) {
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const { data, error } = await supabase.rpc(
    "admin_rollback_contributor_provisioning",
    {
      p_operation_id: operationId,
      p_rollback_token: rollbackToken,
    }
  );
  if (
    error ||
    !isRecord(data) ||
    data.rolled_back !== true
  ) {
    console.error("Failed to roll back Contributor provisioning:", error ?? data);
    return false;
  }

  if (typeof data.auth_user_id === "string") {
    const { error: authDeleteError } = await supabase.auth.admin.deleteUser(data.auth_user_id);
    if (authDeleteError) {
      console.error("Failed to remove operation-created Contributor Auth user:", authDeleteError);
      return false;
    }
  }

  return true;
}

type ContributorSafety = {
  id: string;
  city: string;
  fraud_score: number;
  fraud_level: string;
  locked: boolean;
};

export async function GET() {
  const admin = await getAdminContext();
  if (!canManageContributors(admin.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const [contributors, cities, safety] = await Promise.all([
      supabase
        .from("contributors")
        .select("id, display_name, email, bio, avatar_url, city_id, is_active, created_at, updated_at")
        .is("deleted_at", null)
        .order("display_name", { ascending: true }),
      supabase.from("cities").select("id, name").order("name", { ascending: true }),
      supabase.rpc("admin_get_contributors"),
    ]);

    const failedQuery = [contributors, cities, safety].find((result) => result.error);
    if (failedQuery?.error) {
      console.error("Failed to load contributor records:", failedQuery.error);
      return NextResponse.json(
        { error: "Failed to load contributors" },
        { status: 500 }
      );
    }

    const cityById = new Map((cities.data ?? []).map((city) => [city.id, city.name]));
    const safetyById = new Map<string, ContributorSafety>(
      (safety.data ?? []).map((row: ContributorSafety) => [row.id, row] as const)
    );
    const rows = (contributors.data ?? []).map((contributor) => {
      const safetyRow = safetyById.get(contributor.id);
      return {
        ...contributor,
        city: contributor.city_id
          ? cityById.get(contributor.city_id) ?? safetyRow?.city ?? "Unknown city"
          : "Unassigned",
        fraud_score: safetyRow?.fraud_score ?? null,
        fraud_level: safetyRow?.fraud_level ?? null,
        locked: safetyRow?.locked ?? false,
      };
    });

    return NextResponse.json({ contributors: rows, cities: cities.data ?? [] });
  } catch (error) {
    console.error("Contributor list request failed:", error);
    return NextResponse.json(
      { error: "Failed to load contributors" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const admin = await getAdminContext();
  if (!canManageContributors(admin.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body: unknown = await request.json();
    if (!isRecord(body)) {
      return NextResponse.json({ error: "Invalid contributor data" }, { status: 400 });
    }

    const displayName = typeof body.display_name === "string" ? body.display_name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const bio = typeof body.bio === "string" ? body.bio.trim() : "";
    const cityId = body.city_id === "" ? null : body.city_id;
    const avatarUrl = body.avatar_url === "" ? null : body.avatar_url;
    const isActive = body.is_active === undefined ? true : body.is_active;

    if (
      displayName.length < 1 ||
      displayName.length > 160 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      (bio.length > 5000) ||
      (cityId !== null && typeof cityId !== "string") ||
      (avatarUrl !== null && typeof avatarUrl !== "string") ||
      typeof isActive !== "boolean"
    ) {
      return NextResponse.json({ error: "Invalid contributor fields" }, { status: 400 });
    }

    let invitationCallback: URL;
    try {
      invitationCallback = new URL(process.env.CONTRIBUTOR_INVITE_CALLBACK_URL ?? "");
      if (
        (invitationCallback.protocol !== "https:" &&
          !(invitationCallback.protocol === "http:" && invitationCallback.hostname === "localhost")) ||
        invitationCallback.pathname !== "/auth/callback" ||
        invitationCallback.search || invitationCallback.hash ||
        invitationCallback.username || invitationCallback.password
      ) {
        throw new Error("Invalid Contributor invitation callback URL");
      }
    } catch {
      console.error("Contributor invitation callback URL is missing or invalid");
      return NextResponse.json({ error: "Contributor invitations are not configured" }, { status: 503 });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const escapedEmail = email.replace(/[\\%_]/g, "\\$&");
    const { data: existingContributors, error: contributorCheckError } = await supabase
      .from("contributors")
      .select("id")
      .ilike("email", escapedEmail)
      .limit(1);

    if (contributorCheckError) {
      console.error("Failed to check existing Contributors:", contributorCheckError);
      return NextResponse.json(
        { error: "Failed to check existing accounts" },
        { status: 500 }
      );
    }
    if (existingContributors?.length) {
      return NextResponse.json(
        { error: "A Contributor profile with this email already exists." },
        { status: 409 }
      );
    }

    for (let page = 1; ; page++) {
      const { data: pageData, error: listError } =
        await supabase.auth.admin.listUsers({ page, perPage: 1000 });

      if (listError || !pageData) {
        console.error("Failed to check existing Auth users:", listError);
        return NextResponse.json(
          { error: "Failed to check existing accounts" },
          { status: 500 }
        );
      }

      if (pageData.users.some((user) => user.email?.toLowerCase() === email)) {
        return NextResponse.json(
          { error: "An account with this email already exists. No changes were made." },
          { status: 409 }
        );
      }

      if (pageData.users.length < 1000) break;
    }

    const { data: provisioning, error: provisioningError } = await supabase.rpc(
      "admin_begin_contributor_provisioning",
      {
        p_display_name: displayName,
        p_email: email,
        p_bio: bio,
        p_city_id: cityId,
        p_avatar_url: avatarUrl,
        p_is_active: isActive,
        p_actor_admin_id: admin.id,
        p_actor_user_id: admin.user_id,
      }
    );

    if (
      provisioningError ||
      !isRecord(provisioning) ||
      typeof provisioning.operation_id !== "string" ||
      typeof provisioning.rollback_token !== "string"
    ) {
      console.error(
        "Failed to begin Contributor provisioning:",
        provisioningError ?? "Invalid provisioning response"
      );
      return NextResponse.json(
        { error: "Failed to create contributor" },
        { status: 500 }
      );
    }
    const operationId = provisioning.operation_id;
    const rollbackToken = provisioning.rollback_token;

    const { data: invitation, error: invitationError } =
      await supabase.auth.admin.inviteUserByEmail(email, {
        data: {
          account_type: "contributor",
          provisioning_operation_id: operationId,
        },
        redirectTo: invitationCallback.toString(),
      });

    if (invitationError || !invitation.user) {
      console.error("Failed to invite Contributor:", invitationError);
      const cleanedUp = await rollbackContributorProvisioning(operationId, rollbackToken);
      return NextResponse.json(
        {
          error: cleanedUp
            ? "Contributor invitation failed; no profile was retained."
            : "Contributor invitation failed and cleanup was incomplete. Contact support.",
        },
        { status: 500 }
      );
    }

    const { data: linkedContributor, error: linkError } = await supabase.rpc(
      "admin_complete_contributor_provisioning",
      {
        p_operation_id: operationId,
        p_rollback_token: rollbackToken,
        p_auth_user_id: invitation.user.id,
      }
    );

    if (linkError || !isRecord(linkedContributor)) {
      console.error("Failed to link Contributor profile to Auth user:", linkError);
      const cleanedUp = await rollbackContributorProvisioning(operationId, rollbackToken);
      return NextResponse.json(
        {
          error: cleanedUp
            ? "Contributor account setup failed; no profile was retained."
            : "Contributor account setup failed and cleanup was incomplete. Contact support.",
        },
        { status: 500 }
      );
    }

    const { error: createdAuditError } = await supabase.rpc("log_admin_action", {
      actor_user_id: admin.user_id,
      actor_admin_id: admin.id ?? null,
      actor_role: admin.role,
      action: "contributor_created",
      domain: "contributors",
      entity_type: "contributor",
      entity_id: linkedContributor.id,
      target_user_id: invitation.user.id,
      metadata: { email, city_id: cityId, is_active: isActive },
      ip_address: null,
      user_agent: request.headers.get("user-agent"),
    });

    const { error: invitedAuditError } = await supabase.rpc("log_admin_action", {
      actor_user_id: admin.user_id,
      actor_admin_id: admin.id ?? null,
      actor_role: admin.role,
      action: "contributor_invited",
      domain: "contributors",
      entity_type: "contributor",
      entity_id: linkedContributor.id,
      target_user_id: invitation.user.id,
      metadata: { email },
      ip_address: null,
      user_agent: request.headers.get("user-agent"),
    });

    if (createdAuditError || invitedAuditError) {
      console.error("Contributor was created and invited, but audit logging failed:", {
        createdAuditError,
        invitedAuditError,
      });
      return NextResponse.json(
        { error: "Contributor was created and invited, but the audit log could not be written" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { contributor: linkedContributor, invitation_sent: true },
      { status: 201 }
    );
  } catch (error) {
    console.error("Contributor creation failed:", error);
    return NextResponse.json(
      { error: "Failed to create contributor" },
      { status: 500 }
    );
  }
}
