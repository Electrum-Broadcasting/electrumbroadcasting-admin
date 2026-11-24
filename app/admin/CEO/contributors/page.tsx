import { AdminShellTitle } from "@/components/admin/AdminShellTitle";
import { CEOContributorsPanel } from "@/components/admin/CEO/contributors/ContributorsPanel";

export default async function CEOContributorsPage() {
  return (
    <><AdminShellTitle title="Contributors" />
      <div className="space-y-8">
        <section>
          <h2 className="text-lg font-semibold text-ink mb-3">
            Manage Contributors
          </h2>
          <p className="text-sm text-slate-600 mb-6">
            View and manage all contributors across all cities.
          </p>

          <CEOContributorsPanel />
        </section>
      </div>
    </>
  );
}
