import { AdminShellTitle } from "@/components/admin/AdminShellTitle";
import { ThemeForm } from "@/components/admin/themes/ThemeForm";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function ThemeEditorPage({ params }: { params: { cityId: string } }) {
  const supabase = createSupabaseServerClient();

  const [
    { data: city, error },
    { data: themeRow, error: themeRowError },
    { data: globalSettings, error: globalThemeError },
  ] = await Promise.all([
    supabase
      .from("cities")
      .select("id, name")
      .eq("id", params.cityId)
      .single(),
    supabase
      .from("city_design_system")
      .select("city_id, draft_theme, published_theme")
      .eq("city_id", params.cityId)
      .maybeSingle(),
    supabase
      .from("global_brand_settings")
      .select("theme_json")
      .eq("status", "published")
      .maybeSingle(),
  ]);

  if (error || themeRowError || globalThemeError || !city) {
    console.error(
      "Failed to load CEO theme editor:",
      error ?? themeRowError ?? globalThemeError,
    );
    return (
      <><AdminShellTitle title="Theme Not Found" />
        <p role="alert" className="text-sm text-destructive">
          {error || themeRowError || !city
            ? "City or theme not found."
            : "Global brand defaults could not be loaded."}
        </p>
      </>
    );
  }

  return (
    <><AdminShellTitle title={`${city.name} Theme`} />
      <ThemeForm
        city={city}
        draftTheme={themeRow?.draft_theme ?? null}
        publishedTheme={themeRow?.published_theme ?? null}
        globalTheme={globalSettings?.theme_json ?? null}
      />
    </>
  );
}
