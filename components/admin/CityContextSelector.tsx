"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { AdminRole } from "@/lib/admin/types";
import type { NavigationSource } from "@/lib/protection/types";
import { setActiveCityPreference } from "@/app/admin/city-context/actions";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type CityChoice = {
  id: string;
  name: string;
  slug: string | null;
};

type CityContextResponse = {
  role: AdminRole;
  current:
    | { kind: "city"; city: CityChoice }
    | { kind: "global" }
    | { kind: "unassigned" };
  outcome: string;
  globalAllowed: boolean;
  cities: CityChoice[];
};

export function CityContextSelector({
  role,
  explicitCity,
  onBeforeNavigate,
}: {
  role: AdminRole;
  explicitCity?: { id?: string; slug?: string } | null;
  onBeforeNavigate?: (href: string, source: NavigationSource) => boolean;
}) {
  const router = useRouter();
  const [context, setContext] = useState<CityContextResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (explicitCity?.id) params.set("cityId", explicitCity.id);
    if (explicitCity?.slug) params.set("citySlug", explicitCity.slug);

    fetch(`/api/admin/city-context${params.size ? `?${params}` : ""}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Unable to load City Context");
        setContext(body as CityContextResponse);
        const loaded = body as CityContextResponse;
        if (explicitCity && loaded.outcome === "RESOLVED"
            && loaded.current.kind === "city") {
          if (!explicitCity.id
              || explicitCity.id === loaded.current.city.id) {
            void setActiveCityPreference({ id: loaded.current.city.id });
          }
        }
      })
      .catch((caught) => {
        if (!controller.signal.aborted) {
          setError(caught instanceof Error ? caught.message : "Unable to load City Context");
        }
      });

    return () => controller.abort();
  }, [explicitCity?.id, explicitCity?.slug]);

  async function selectValue(value: string) {
    if (busy) return;
    setBusy(true);
    setError(null);

    try {
      const result = value === "GLOBAL"
        ? await setActiveCityPreference("GLOBAL")
        : await setActiveCityPreference({ id: value });

      if (!result.ok) {
        setError("That city selection is not available.");
        return;
      }

      let destination: string | null = null;
      if (result.result.outcome === "GLOBAL") {
        destination = role === "CEO" ? "/admin/CEO" : "/admin/dashboard";
      } else if (result.result.outcome === "RESOLVED") {
        if (role === "EDITOR") {
          destination = "/editor";
        } else if (role === "CITY_ADMIN" || role === "CEO" || role === "PLATFORM_ADMIN") {
          destination = `/admin/city/${result.result.city.id}/pages`;
        }
      }

      if (!destination) {
        setError("No destination is available for this City Context.");
        return;
      }
      if (onBeforeNavigate && !onBeforeNavigate(destination, "shell-link")) {
        return;
      }
      router.push(destination);
      router.refresh();
    } catch {
      setError("Unable to update City Context.");
    } finally {
      setBusy(false);
    }
  }

  if (!context && !error) {
    return <span className="text-xs text-muted-foreground">Loading City Context…</span>;
  }
  if (!context) {
    return <span role="alert" className="text-xs text-destructive">{error}</span>;
  }
  if (context.current.kind === "unassigned" && context.cities.length === 0) {
    return (
      <span className="text-xs text-muted-foreground" role="status">
        City Context unavailable
      </span>
    );
  }

  const value =
    context.current.kind === "global"
      ? "GLOBAL"
      : context.current.kind === "city"
        ? context.current.city.id
        : "";

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-medium text-muted-foreground">Current City</span>
      <Select value={value || undefined} onValueChange={selectValue} disabled={busy}>
        <SelectTrigger aria-label="Current City" size="sm" className="min-w-36">
          <SelectValue placeholder="Select City" />
        </SelectTrigger>
        <SelectContent>
          {context.globalAllowed ? <SelectItem value="GLOBAL">Global</SelectItem> : null}
          {context.cities.map((city) => (
            <SelectItem key={city.id} value={city.id}>
              {city.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {busy ? <span className="text-xs text-muted-foreground">Saving…</span> : null}
      {error ? <span role="alert" className="text-xs text-destructive">{error}</span> : null}
    </div>
  );
}
