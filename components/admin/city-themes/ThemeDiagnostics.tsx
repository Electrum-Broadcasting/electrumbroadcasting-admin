import Link from "next/link";
import { validateTheme } from "@/lib/themes/validateTheme";

export function ThemeDtoStatus({ value }: { value: unknown }) {
  if (value === null || value === undefined) {
    return <span className="text-muted-foreground">Not configured</span>;
  }

  const error = validateTheme(value);
  return error ? (
    <span className="text-destructive" title={error} aria-label={`Invalid DTO: ${error}`}>
      Invalid DTO
    </span>
  ) : (
    <span className="text-primary">Canonical DTO</span>
  );
}

export function ThemeDiagnostics({
  cityId,
  cityName,
  rowId,
  draftTheme,
  publishedTheme,
  issue,
}: {
  cityId: string | null;
  cityName: string | null;
  rowId: string | null;
  draftTheme: unknown;
  publishedTheme: unknown;
  issue?: string;
}) {
  return (
    <section aria-labelledby="theme-diagnostics-heading" className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="theme-diagnostics-heading" className="font-semibold">Theme diagnostics</h2>
          <p className="text-sm text-muted-foreground">{cityName ?? "City mapping unavailable"}</p>
        </div>
        <Link href="/admin/city-themes" className="text-sm text-primary underline-offset-4 hover:underline">
          Back to City Themes
        </Link>
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Theme row ID</dt>
          <dd className="break-all font-mono">{rowId ?? "No row yet"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">City ID</dt>
          <dd className="break-all font-mono">{cityId ?? "Missing"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Draft Theme DTO</dt>
          <dd><ThemeDtoStatus value={draftTheme} /></dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Published Theme DTO</dt>
          <dd><ThemeDtoStatus value={publishedTheme} /></dd>
        </div>
      </dl>
      {issue ? (
        <p role="alert" className="rounded border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {issue}
        </p>
      ) : null}
    </section>
  );
}
