"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerActionClient } from "@/lib/supabase/server";
import { clearActiveCityCookie } from "@/lib/admin/cityCookie";

export async function loginContributorAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const supabase = createSupabaseServerActionClient();

  const { data, error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError || !data.user) {
    redirect("/contributor/login?error=credentials");
  }

  const { error: contributorError } = await supabase.rpc("get_contributor_stories");
  if (contributorError) {
    await supabase.auth.signOut();

    if (contributorError.message.includes("active, verified Contributor")) {
      redirect("/contributor/login?error=access");
    }

    console.error("Could not verify Contributor access:", contributorError);
    redirect("/contributor/login?error=verification");
  }

  redirect("/contributor/stories");
}

export async function logoutContributorAction() {
  const supabase = createSupabaseServerActionClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    console.error("Could not sign out Contributor:", error);
    throw new Error("Could not sign out. Please try again.");
  }

  clearActiveCityCookie();
  redirect("/contributor/login");
}
