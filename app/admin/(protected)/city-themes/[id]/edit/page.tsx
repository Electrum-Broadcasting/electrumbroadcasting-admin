import Link from "next/link";
import { getAdminContext } from "@/lib/admin/context";
import { canAccessCity } from "@/lib/admin/permissions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ThemeForm } from "@/components/admin/themes/ThemeForm";
import { ThemeDiagnostics } from "@/components/admin/city-themes/ThemeDiagnostics";

export default async function EditCityThemePage({
  params,
}: {
  params: { id: string };
}) {
  const admin = await getAdminContext();
  const supabase = createSupabaseServerClient();
  const { data: row, error: rowError } = await supabase
    .from("city_design_system")
    .select("id, city_id, draft_theme, published_theme")
    .eq("id", params.id)
    .maybeSingle();

  if (rowError || !row) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-destructive">
          {rowError ? `Theme row could not be loaded: ${rowError.message}` : `Theme row ${params.id} was not found.`}
        </p>
        <Link href="/admin/city-themes" className="text-sm text-primary underline-offset-4 hover:underline">
          Back to City Themes
        </Link>
      </div>
    );
  }

  if (!row.city_id) {
    return (
      <ThemeDiagnostics
        cityId={null}
        cityName={null}
        rowId={row.id}
        draftTheme={row.draft_theme}
        publishedTheme={row.published_theme}
        issue="This Theme row has no city_id. No city mapping was guessed, and editing is disabled."
      />
    );
  }

  const [{ data: city, error: cityError }, { data: cityRows, error: cityRowsError }, { data: globalSettings, error: globalError }] =
    await Promise.all([
      supabase.from("cities").select("id, name").eq("id", row.city_id).maybeSingle(),
      supabase
        .from("city_design_system")
        .select("id, city_id, draft_theme, published_theme")
        .eq("city_id", row.city_id),
      supabase
        .from("global_brand_settings")
        .select("theme_json")
        .eq("status", "published")
        .maybeSingle(),
    ]);
  const loadError = cityError ?? cityRowsError ?? globalError;

  if (loadError || !city) {
    return (
      <ThemeDiagnostics
        cityId={row.city_id}
        cityName={null}
        rowId={row.id}
        draftTheme={row.draft_theme}
        publishedTheme={row.published_theme}
        issue={loadError ? `Editor data could not be loaded: ${loadError.message}` : "The row references a city that does not exist."}
      />
    );
  }

  if ((cityRows ?? []).length !== 1 || cityRows?.[0].id !== row.id) {
    return (
      <ThemeDiagnostics
        cityId={city.id}
        cityName={city.name}
        rowId={row.id}
        draftTheme={row.draft_theme}
        publishedTheme={row.published_theme}
        issue="The city does not map to exactly one Theme row. Editing is disabled."
      />
    );
  }

  if (admin.role === "EDITOR" || !canAccessCity(admin, city.id)) {
    return (
      <ThemeDiagnostics
        cityId={city.id}
        cityName={city.name}
        rowId={row.id}
        draftTheme={row.draft_theme}
        publishedTheme={row.published_theme}
        issue={admin.role === "EDITOR" ? "Theme editing is not available to the Editor role." : "This city is outside your assigned access."}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <Link href="/admin/city-themes" className="text-sm text-primary underline-offset-4 hover:underline">
          Back to City Themes
        </Link>
        <h2 className="mt-2 text-2xl font-semibold text-ink">{city.name ?? "City"} Theme</h2>
      </div>
      <ThemeDiagnostics
        cityId={city.id}
        cityName={city.name}
        rowId={row.id}
        draftTheme={row.draft_theme}
        publishedTheme={row.published_theme}
      />
      <ThemeForm
        city={city}
        draftTheme={row.draft_theme}
        publishedTheme={row.published_theme}
        globalTheme={globalSettings?.theme_json ?? null}
        canPublish={admin.role === "CEO" || admin.role === "PLATFORM_ADMIN"}
      />
    </div>
  );
}
