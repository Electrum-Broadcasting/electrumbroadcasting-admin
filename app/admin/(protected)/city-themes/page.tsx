import Link from "next/link";
import { getAdminContext } from "@/lib/admin/context";
import { canAccessCity } from "@/lib/admin/permissions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ThemeDtoStatus } from "@/components/admin/city-themes/ThemeDiagnostics";

export default async function CityThemesPage() {
  const admin = await getAdminContext();
  const supabase = createSupabaseServerClient();
  const [{ data: cities, error: cityError }, { data: rows, error: themeError }] =
    await Promise.all([
      supabase.from("cities").select("id, name").order("name"),
      supabase
        .from("city_design_system")
        .select("id, city_id, draft_theme, published_theme"),
    ]);

  const loadError = cityError ?? themeError;
  const themesByCity = new Map<string, NonNullable<typeof rows>>();
  for (const row of rows ?? []) {
    if (!row.city_id) continue;
    const cityRows = themesByCity.get(row.city_id) ?? [];
    cityRows.push(row);
    themesByCity.set(row.city_id, cityRows);
  }
  const cityIds = new Set((cities ?? []).map((city) => city.id));
  const unassignedRows = (rows ?? []).filter(
    (row) => !row.city_id || !cityIds.has(row.city_id),
  );
  const canWrite = admin.role !== "EDITOR";

  return (
    <div className="space-y-6">
      <header>
        <h2 className="text-2xl font-semibold text-ink">City Themes</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Read-only Theme and city diagnostics. All changes use the canonical Theme editor.
        </p>
      </header>

      {loadError ? (
        <p role="alert" className="rounded border border-destructive/30 p-3 text-sm text-destructive">
          Theme diagnostics could not be loaded: {loadError.message}
        </p>
      ) : null}

      {!loadError ? (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="min-w-full divide-y divide-border text-sm">
            <thead className="bg-muted/40">
              <tr>
                <th scope="col" className="px-4 py-3 text-left">City</th>
                <th scope="col" className="px-4 py-3 text-left">Row</th>
                <th scope="col" className="px-4 py-3 text-left">Draft DTO</th>
                <th scope="col" className="px-4 py-3 text-left">Published DTO</th>
                <th scope="col" className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(cities ?? []).map((city) => {
                const cityRows = themesByCity.get(city.id) ?? [];
                const access = canAccessCity(admin, city.id);
                const canEdit = canWrite && access;
                const destination = cityRows.length === 1
                  ? `/admin/city-themes/${cityRows[0].id}/edit`
                  : `/admin/city-themes/new?cityId=${encodeURIComponent(city.id)}`;

                return (
                  <tr key={city.id}>
                    <th scope="row" className="px-4 py-3 text-left font-medium">
                      {city.name ?? "Unnamed city"}
                      <span className="mt-1 block font-mono text-xs text-muted-foreground">
                        {city.id}
                      </span>
                    </th>
                    <td className="px-4 py-3 text-muted-foreground">
                      {cityRows.length === 1
                        ? cityRows[0].id
                        : cityRows.length === 0
                          ? "No row"
                          : (
                            <>
                              <span>{cityRows.length} rows (ambiguous)</span>
                              {cityRows.map((row) => (
                                <span key={row.id} className="mt-1 block font-mono text-xs">
                                  {row.id}
                                </span>
                              ))}
                            </>
                          )}
                    </td>
                    <td className="px-4 py-3">
                      {cityRows.length === 1
                        ? <ThemeDtoStatus value={cityRows[0].draft_theme} />
                        : cityRows.length === 0 ? "Not configured" : "Cannot resolve"}
                    </td>
                    <td className="px-4 py-3">
                      {cityRows.length === 1
                        ? <ThemeDtoStatus value={cityRows[0].published_theme} />
                        : cityRows.length === 0 ? "Not configured" : "Cannot resolve"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canEdit ? (
                        <Link className="text-primary underline-offset-4 hover:underline" href={destination}>
                          {cityRows.length === 1 ? "Open editor" : "Open city"}
                        </Link>
                      ) : cityRows.length === 1 ? (
                        <Link className="text-primary underline-offset-4 hover:underline" href={destination}>
                          Inspect
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">
                          {access ? "Read-only" : "No assigned edit access"}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {cities?.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                    No cities found.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      ) : null}

      {unassignedRows.length ? (
        <section aria-labelledby="unassigned-theme-rows">
          <h3 id="unassigned-theme-rows" className="text-lg font-semibold">
            Rows without a unique city mapping
          </h3>
          <ul className="mt-2 space-y-2">
            {unassignedRows.map((row) => (
              <li key={row.id} className="rounded border border-border p-3 text-sm">
                <Link className="font-mono text-primary underline-offset-4 hover:underline" href={`/admin/city-themes/${row.id}/edit`}>
                  {row.id}
                </Link>
                <span className="ml-2 text-muted-foreground">
                  City ID: {row.city_id ?? "missing"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
