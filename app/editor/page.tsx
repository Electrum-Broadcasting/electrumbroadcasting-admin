import Link from "next/link";
import { getAdminContext } from "@/lib/admin/context";
import { aiStatus, getEditorialQueue, recommendation } from "@/lib/editor/queue";

export default async function EditorQueuePage() {
  const admin = await getAdminContext();
  if (admin.role !== "EDITOR") return null;
  const stories = await getEditorialQueue(admin.id);

  return (
    <section>
      <h1 className="text-3xl font-semibold">Review Queue</h1>
      <p className="mt-1 text-slate-600">Submitted stories in your assigned cities and your active reviews.</p>
      {stories.length ? (
        <div className="mt-6 overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead className="border-b bg-slate-100"><tr>
              <th className="p-3" scope="col">Story</th><th className="p-3" scope="col">Contributor</th>
              <th className="p-3" scope="col">City</th><th className="p-3" scope="col">Submitted</th>
              <th className="p-3" scope="col">AI review</th><th className="p-3" scope="col">AI recommendation</th>
            </tr></thead>
            <tbody className="divide-y">
              {stories.map((story) => <tr key={story.story_id}>
                <td className="p-3"><Link className="font-medium underline" href={`/editor/stories/${story.story_id}`}>{story.title}</Link></td>
                <td className="p-3">{story.contributor_name ?? "Unavailable"}</td>
                <td className="p-3">{story.city_name ?? "Unavailable"}</td>
                <td className="p-3">{story.submitted_at ? new Date(story.submitted_at).toLocaleDateString("en", { timeZone: "UTC" }) : "Unavailable"}</td>
                <td className="p-3">{aiStatus(story.ai_review_status)}</td>
                <td className="p-3">{recommendation(story.ai_recommendation)}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
      ) : <p className="mt-6 rounded-lg border border-dashed bg-white p-6">No stories in your review queue.</p>}
    </section>
  );
}
