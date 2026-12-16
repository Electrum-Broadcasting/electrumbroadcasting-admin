import Link from "next/link";
import { notFound } from "next/navigation";
import { editorialAction } from "@/app/editor/actions";
import { getAdminContext } from "@/lib/admin/context";
import { aiStatus, getEditorialQueue, recommendation } from "@/lib/editor/queue";
import type { Json } from "@/lib/database.types";

const findingLabels: Record<string, string> = {
  citations_submitted: "Citations submitted",
  sources_verified: "Sources verified",
  assertions_identified: "Assertions identified",
  supported: "Supported",
  disputed: "Disputed",
  interpretive: "Interpretive",
  competing_interpretations: "Competing interpretations",
  plagiarism_status: "Plagiarism review",
};

function Findings({ findings }: { findings: Json | null }) {
  if (!findings || Array.isArray(findings) || typeof findings !== "object") return <p>Findings are not available.</p>;
  const items = Object.entries(findingLabels).flatMap(([key, label]) => {
    const value = findings[key];
    if (key === "competing_interpretations") {
      return typeof value === "number" && value > 0 ? [[label, `Present (${value} identified)`]] : [];
    }
    return typeof value === "number" || typeof value === "string" ? [[label, String(value)]] : [];
  });
  return items.length ? <dl className="space-y-1">{items.map(([label, value]) =>
    <div key={label}><dt className="inline font-medium">{label}: </dt><dd className="inline">{value}</dd></div>
  )}</dl> : <p>No findings were provided.</p>;
}

export default async function EditorStoryPage({ params, searchParams }: {
  params: { storyId: string };
  searchParams?: { error?: string };
}) {
  const admin = await getAdminContext();
  if (admin.role !== "EDITOR") return null;
  const story = (await getEditorialQueue(admin.id)).find((item) => item.story_id === params.storyId);
  if (!story) notFound();

  const ready = story.ai_review_status === "completed" && !story.blocked;
  const canClaim = ready && story.review_status === "submitted";
  const canDecide = ready && story.review_status === "in_review" && story.editor_id === admin.id;
  const button = "rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <article className="space-y-6">
      <Link href="/editor" className="text-sm underline">Review Queue</Link>
      <h1 className="text-3xl font-semibold">{story.title}</h1>
      {searchParams?.error && <p role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-red-800">{searchParams.error}</p>}
      <section className="rounded-lg border bg-white p-5 space-y-2">
        <h2 className="text-xl font-semibold">Review status</h2>
        <p>Contributor: {story.contributor_name ?? "Unavailable"}</p>
        <p>City: {story.city_name ?? "Unavailable"}</p>
        <p>Editorial status: {story.review_status === "in_review" ? "In Review" : "Submitted"}</p>
        <p>AI review: {aiStatus(story.ai_review_status)}</p>
        <p>AI recommendation: {recommendation(story.ai_recommendation)} (advisory)</p>
        {story.blocked && <p role="status">Actions are unavailable while this story is on hold or frozen.</p>}
        {story.ai_review_status !== "completed" && <p role="status">Actions require a completed AI review.</p>}
      </section>
      <section className="rounded-lg border bg-white p-5 space-y-3">
        <h2 className="text-xl font-semibold">Story content</h2>
        {story.summary && <p className="whitespace-pre-wrap">{story.summary}</p>}
        <div className="whitespace-pre-wrap">{story.body || "No story content."}</div>
      </section>
      <section className="rounded-lg border bg-white p-5 space-y-3">
        <h2 className="text-xl font-semibold">AI findings</h2>
        <Findings findings={story.ai_findings} />
      </section>
      <section className="rounded-lg border bg-white p-5 space-y-3">
        <h2 className="text-xl font-semibold">Editorial notes</h2>
        <p className="whitespace-pre-wrap">{story.review_notes ?? "No editorial notes."}</p>
        {story.revision_notes && <p className="whitespace-pre-wrap">Revision notes: {story.revision_notes}</p>}
      </section>
      <section className="rounded-lg border bg-white p-5 space-y-4">
        <h2 className="text-xl font-semibold">Editorial actions</h2>
        <form action={editorialAction}>
          <input type="hidden" name="storyId" value={story.story_id} />
          <button name="action" value="claim" disabled={!canClaim} className={button}>Claim Story</button>
        </form>
        <form action={editorialAction} className="space-y-3">
          <input type="hidden" name="storyId" value={story.story_id} />
          <label htmlFor="notes" className="block font-medium">Decision notes (required)</label>
          <textarea id="notes" name="notes" required disabled={!canDecide} rows={4} className="w-full rounded border p-2 disabled:bg-slate-100" />
          <div className="flex flex-wrap gap-2">
            <button name="action" value="approve" disabled={!canDecide} className={button}>Approve</button>
            <button name="action" value="request_revision" disabled={!canDecide} className={button}>Request Revision</button>
            <button name="action" value="reject" disabled={!canDecide} className={button}>Reject</button>
          </div>
        </form>
      </section>
    </article>
  );
}
