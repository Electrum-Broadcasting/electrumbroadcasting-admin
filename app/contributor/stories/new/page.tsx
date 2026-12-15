import CreateStoryForm from "@/components/contributor/CreateStoryForm";

export default function NewContributorStoryPage() {
  return (
    <section className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-semibold">Create Story</h1>
      <p className="mt-1 text-slate-600">Start with a title. You can edit the story before submitting.</p>
      <div className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <CreateStoryForm />
      </div>
    </section>
  );
}
