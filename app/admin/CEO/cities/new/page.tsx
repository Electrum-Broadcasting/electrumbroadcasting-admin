import { AdminShellTitle } from "@/components/admin/AdminShellTitle";
import { CityForm } from "@/components/admin/cities/CityForm";

export default async function CreateCityPage({
  searchParams,
}: {
  searchParams?: { error?: string };
}) {
  return (
    <><AdminShellTitle title="Create City" />
      <div className="max-w-xl">
        <h2 className="text-xl font-semibold text-ink mb-6">Create New City</h2>
        <CityForm mode="create" error={searchParams?.error ?? null} />
      </div>
    </>
  );
}
