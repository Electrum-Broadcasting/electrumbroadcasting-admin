import type { PublicCityResolution } from "@/lib/public/cityContext";

export function CityResolutionState({
  resolution,
}: {
  resolution: PublicCityResolution | null;
}) {
  if (!resolution) return null;
  if (resolution.outcome === "NOT_FOUND") {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-semibold">City not found</h1>
        <p className="mt-2 text-slate-600" role="status">
          The requested city does not exist.
        </p>
      </div>
    );
  }
  if (resolution.outcome === "LOOKUP_FAILED") {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-semibold">City unavailable</h1>
        <p className="mt-2 text-slate-600" role="alert">
          City information could not be loaded. Please try again.
        </p>
      </div>
    );
  }
  return null;
}
