import Link from "next/link";
import { getAdminContext } from "@/lib/admin/context";
import { canAccessCity } from "@/lib/admin/permissions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ThemeForm } from "@/components/admin/themes/ThemeForm";
import { ThemeDiagnostics } from "@/components/admin/city-themes/ThemeDiagnostics";

export default async function NewCityThemePage({
  searchParams,
}: {
  searchParams?: { cityId?: string };
}) {
  const admin = await getAdminContext();
  const supabase = createSupabaseServerClient();
  const cityId = searchParams?.cityId;

  if (!cityId) {
    const { data: cities, error } = await supabase
      .from("cities")
      .select("id, name")
      .order("name");

    return (
      <div className="space-y-4">
        <header>
          <h2 className="text-2xl font-semibold text-ink">Choose a city Theme</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Theme rows are created through the canonical city-keyed editor.
          </p>
        </header>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            Cities could not be loaded: {error.message}
          </p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {(cities ?? []).map((city) => (
              <li key={city.id} className="flex items-center justify-between gap-4 p-4">
                <span>
                  {city.name ?? "Unnamed city"}
                  <span className="ml-2 font-mono text-xs text-muted-foreground">{city.id}</span>
                </span>
                {canAccessCity(admin, city.id) ? (
                  <Link
                    className="text-primary underline-offset-4 hover:underline"
                    href={`/admin/city-themes/new?cityId=${encodeURIComponent(city.id)}`}
                  >
                    {admin.role === "EDITOR" ? "Inspect" : "Continue"}
                  </Link>
                ) : (
                  <span className="text-sm text-muted-foreground">No assigned city access</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  const [{ data: city, error: cityError }, { data: rows, error: themeError }, { data: globalSettings, error: globalError }] =
    await Promise.all([
      supabase.from("cities").select("id, name").eq("id", cityId).maybeSingle(),
      supabase
        .from("city_design_system")
        .select("id, city_id, draft_theme, published_theme")
        .eq("city_id", cityId),
      supabase
        .from("global_brand_settings")
        .select("theme_json")
        .eq("status", "published")
        .maybeSingle(),
    ]);
  const loadError = cityError ?? themeError ?? globalError;

  if (loadError || !city) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {loadError ? `Theme editor data could not be loaded: ${loadError.message}` : "City not found."}
      </p>
    );
  }

  if (!canAccessCity(admin, city.id)) {
    return <p role="alert" className="text-sm text-destructive">This city is outside your assigned access.</p>;
  }

  if ((rows ?? []).length > 1) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Multiple Theme rows map to this city ({rows?.map((row) => row.id).join(", ")}).
        Editing is disabled until the row mapping is resolved.
      </p>
    );
  }

  const row = rows?.[0] ?? null;
  if (admin.role === "EDITOR") {
    return (
      <ThemeDiagnostics
        cityId={city.id}
        cityName={city.name}
        rowId={row?.id ?? null}
        draftTheme={row?.draft_theme}
        publishedTheme={row?.published_theme}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <Link href="/admin/city-themes" className="text-sm text-primary underline-offset-4 hover:underline">
          Back to City Themes
        </Link>
        <h2 className="mt-2 text-2xl font-semibold text-ink">
          {row ? "Edit" : "Create"} {city.name ?? "City"} Theme
        </h2>
      </div>
      <ThemeDiagnostics
        cityId={city.id}
        cityName={city.name}
        rowId={row?.id ?? null}
        draftTheme={row?.draft_theme}
        publishedTheme={row?.published_theme}
      />
      <ThemeForm
        city={city}
        draftTheme={row?.draft_theme ?? null}
        publishedTheme={row?.published_theme ?? null}
        globalTheme={globalSettings?.theme_json ?? null}
        canPublish={admin.role === "CEO" || admin.role === "PLATFORM_ADMIN"}
      />
    </div>
  );
}
