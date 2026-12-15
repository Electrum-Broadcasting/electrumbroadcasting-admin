import Link from "next/link";
import { createSupabaseServerActionClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/database.types";

type ContributorStoryRow = Database["public"]["Functions"]["get_contributor_stories"]["Returns"][number];

function displayStatus(story: {
  ai_recommendation: string | null;
  ai_review_status: string;
  is_published: boolean | null;
  review_status: string | null;
}) {
  if (story.is_published || story.review_status === "published") return "Published";
  if (story.review_status === "revision_requested") return "Revision Required";
  if (story.review_status === "rejected") return "Rejected";
  if (story.review_status === "approved") return "Approved";
  if (story.ai_recommendation === "ready") return "Editorial Ready";
  if (story.ai_review_status === "awaiting_ai") return "Awaiting AI Review";
  if (story.review_status === "submitted" || story.review_status === "in_review") {
    return "Submitted";
  }
  return "Draft";
}

function formatUpdatedAt(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default async function MyStoriesPage() {
  const supabase = createSupabaseServerActionClient();
  const { data: stories, error } = await supabase.rpc("get_contributor_stories");
  const storyRows: ContributorStoryRow[] = stories ?? [];

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">My Stories</h1>
          <p className="mt-1 text-slate-600">Create stories and track their editorial status.</p>
        </div>
        <Link
          href="/contributor/stories/new"
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          Create Story
        </Link>
      </div>

      {error ? (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-red-800">
          Stories could not be loaded: {error.message}
        </p>
      ) : storyRows.length ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-100 text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Title</th>
                <th scope="col" className="px-4 py-3 font-medium">Status</th>
                <th scope="col" className="px-4 py-3 font-medium">Updated At</th>
                <th scope="col" className="px-4 py-3 font-medium">City</th>
                <th scope="col" className="px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {storyRows.map((story) => (
                <tr key={story.story_id}>
                  <td className="px-4 py-3 font-medium">{story.title}</td>
                  <td className="px-4 py-3">{displayStatus(story)}</td>
                  <td className="px-4 py-3">{formatUpdatedAt(story.updated_at)}</td>
                  <td className="px-4 py-3">{story.city_name ?? "—"}</td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/contributor/stories/${story.story_id}`}
                      className="font-medium underline underline-offset-2"
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="font-medium">No stories yet</p>
          <p className="mt-1 text-sm text-slate-600">Create a draft to get started.</p>
        </div>
      )}
    </section>
  );
}
