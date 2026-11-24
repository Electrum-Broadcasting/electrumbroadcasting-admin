import { AdminShellTitle } from "@/components/admin/AdminShellTitle";
import { CitiesTable } from "@/components/admin/cities/CitiesTable";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CitiesHeader } from "./CitiesHeader";

export default async function CEOCitiesPage() {
  const supabase = createSupabaseServerClient();

  const { data: cities, error } = await supabase
    .from("cities")
    .select("*")
    .order("name", { ascending: true });

  return (
    <><AdminShellTitle title="Cities" />
      <CitiesHeader />
      <CitiesTable cities={cities ?? []} error={error ? error.message : null} />
    </>
  );
}
