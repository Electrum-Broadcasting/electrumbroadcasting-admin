import { notFound } from "next/navigation";
import StoryEditor, { type ContributorStory } from "@/components/contributor/StoryEditor";
import { createSupabaseServerActionClient } from "@/lib/supabase/server";

export default async function ContributorStoryPage({
  params,
}: {
  params: { storyId: string };
}) {
  const supabase = createSupabaseServerActionClient();
  const { data: stories, error } = await supabase.rpc("get_contributor_story", {
    p_story_id: params.storyId,
  });

  if (error) {
    return (
      <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-red-800">
        Story could not be loaded: {error.message}
      </p>
    );
  }

  const story = stories?.[0] as ContributorStory | undefined;
  if (!story) notFound();

  return <StoryEditor story={story} />;
}
