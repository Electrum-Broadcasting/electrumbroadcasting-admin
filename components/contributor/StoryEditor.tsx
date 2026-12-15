"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase/client";

export interface ContributorStory {
  story_id: string;
  title: string;
  body: string | null;
  summary: string | null;
  city_id: string | null;
  city_name: string | null;
  review_status: string | null;
  is_published: boolean | null;
  submitted_at: string | null;
  updated_at: string | null;
  revision_requested: boolean | null;
  revision_notes: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  ai_review_status: string;
  ai_recommendation: string | null;
  ai_findings: unknown;
}

type Tab = "Content" | "Sources" | "Review";

function statusFor(story: ContributorStory) {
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

function wordCount(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export default function StoryEditor({ story }: { story: ContributorStory }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("Content");
  const [title, setTitle] = useState(story.title);
  const [summary, setSummary] = useState(story.summary ?? "");
  const [body, setBody] = useState(story.body ?? "");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const status = statusFor(story);
  const canEdit = status === "Draft" || status === "Revision Required";
  const words = wordCount(body);

  async function saveDraft() {
    setError(null);
    setNotice(null);
    setBusy(true);

    const supabase = createBrowserClient();
    const { error: saveError } = await supabase.rpc("save_contributor_story_draft", {
      p_story_id: story.story_id,
      p_title: title,
      p_body: body,
      p_summary: summary || null,
    });

    setBusy(false);
    if (saveError) {
      setError(saveError.message);
      return false;
    }

    setNotice("Draft saved.");
    router.refresh();
    return true;
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await saveDraft();
  }

  async function submitForReview() {
    setError(null);
    setNotice(null);
    if (!(await saveDraft())) return;

    setBusy(true);
    const supabase = createBrowserClient();
    const { error: submitError } = await supabase.rpc("submit_civic_story", {
      p_story_id: story.story_id,
    });
    setBusy(false);

    if (submitError) {
      setError(submitError.message);
      return;
    }

    setNotice("Story submitted for editorial review.");
    router.refresh();
  }

  return (
    <section>
      <div className="mb-6">
        <Link href="/contributor/stories" className="text-sm underline underline-offset-2">
          ← My Stories
        </Link>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold">{story.title}</h1>
            <p className="mt-1 text-sm text-slate-600">
              {story.city_name ?? "City unavailable"} · {status}
            </p>
          </div>
          <span className="rounded-full bg-slate-200 px-3 py-1 text-sm">{status}</span>
        </div>
      </div>

      <div role="tablist" aria-label="Story editor sections" className="mb-4 flex gap-2 border-b border-slate-200">
        {(["Content", "Sources", "Review"] as const).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={tab === item}
            onClick={() => setTab(item)}
            className={`border-b-2 px-4 py-2 text-sm font-medium ${
              tab === item ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500"
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {error ? (
        <p role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-red-800">
          {error}
        </p>
      ) : null}
      {notice ? <p role="status" className="mb-4 text-sm text-green-800">{notice}</p> : null}

      {tab === "Content" ? (
        <form onSubmit={handleSave} className="space-y-5 rounded-lg border border-slate-200 bg-white p-6">
          <div>
            <label htmlFor="story-title" className="mb-1 block text-sm font-medium">Title</label>
            <input
              id="story-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              maxLength={200}
              readOnly={!canEdit}
              className="w-full rounded-md border border-slate-300 px-3 py-2 read-only:bg-slate-100"
            />
          </div>
          <div>
            <label htmlFor="story-summary" className="mb-1 block text-sm font-medium">Summary</label>
            <textarea
              id="story-summary"
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
              rows={3}
              readOnly={!canEdit}
              className="w-full rounded-md border border-slate-300 px-3 py-2 read-only:bg-slate-100"
            />
          </div>
          <div>
            <label htmlFor="story-body" className="mb-1 block text-sm font-medium">Story Content</label>
            <textarea
              id="story-body"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              rows={18}
              readOnly={!canEdit}
              className="w-full rounded-md border border-slate-300 px-3 py-2 read-only:bg-slate-100"
            />
            <p className="mt-1 text-sm text-slate-600">{words} words · 500 required to submit</p>
          </div>
          {canEdit ? (
            <button
              type="submit"
              disabled={busy}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              {busy ? "Saving…" : "Save Draft"}
            </button>
          ) : null}
        </form>
      ) : null}

      {tab === "Sources" ? (
        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold">Sources</h2>
          <p className="mt-2 text-sm text-slate-600">
            Source management is not yet available in the editorial backend. This tab does not collect or save source details.
          </p>
        </section>
      ) : null}

      {tab === "Review" ? (
        <section className="space-y-5 rounded-lg border border-slate-200 bg-white p-6">
          <div>
            <h2 className="text-lg font-semibold">Review Status</h2>
            <dl className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-slate-500">Current status</dt>
                <dd className="font-medium">{status}</dd>
              </div>
              <div>
                <dt className="text-sm text-slate-500">AI review</dt>
                <dd className="font-medium">
                  {story.ai_review_status === "awaiting_ai"
                    ? "Awaiting AI Review"
                    : story.ai_review_status === "completed"
                      ? "Complete"
                      : story.ai_review_status === "failed"
                        ? "Failed"
                        : "Not requested"}
                </dd>
              </div>
              {story.ai_recommendation ? (
                <div>
                  <dt className="text-sm text-slate-500">AI recommendation</dt>
                  <dd className="font-medium">
                    {story.ai_recommendation === "ready" ? "Editorial Ready" : story.ai_recommendation}
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>

          {story.revision_notes ? (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-4">
              <h3 className="font-medium">Revision Requests</h3>
              <p className="mt-1 whitespace-pre-wrap text-sm">{story.revision_notes}</p>
            </div>
          ) : null}
          {story.review_notes ? (
            <div>
              <h3 className="font-medium">Editor Feedback</h3>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{story.review_notes}</p>
            </div>
          ) : null}
          {canEdit ? (
            <div className="border-t border-slate-200 pt-4">
              <p className="mb-3 text-sm text-slate-600">
                Submission requires at least 500 words. Your draft will be saved before submission.
              </p>
              <button
                type="button"
                onClick={submitForReview}
                disabled={busy || words < 500}
                className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {busy ? "Submitting…" : "Submit for Review"}
              </button>
            </div>
          ) : null}
        </section>
      ) : null}
    </section>
  );
}
