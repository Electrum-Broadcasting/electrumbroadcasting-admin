import { loginContributorAction } from "@/app/contributor/actions";

const errorMessages: Record<string, string> = {
  credentials: "Email or password is incorrect.",
  access: "This account is not linked to an active Contributor profile.",
  verification: "We could not verify Contributor access. Please try again later.",
};

export default function ContributorLoginPage({
  searchParams,
}: {
  searchParams?: { error?: string };
}) {
  const errorMessage = searchParams?.error
    ? errorMessages[searchParams.error] ?? "Sign-in failed."
    : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold">Contributor sign in</h1>
        <p className="mt-2 text-sm text-slate-600">
          Sign in to create stories and review their submission status.
        </p>
        <form action={loginContributorAction} className="mt-6 space-y-4">
          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-medium">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              className="w-full rounded-md border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1 block text-sm font-medium">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className="w-full rounded-md border border-slate-300 px-3 py-2"
            />
          </div>
          {errorMessage ? (
            <p role="alert" className="text-sm text-red-700">{errorMessage}</p>
          ) : null}
          <button
            type="submit"
            className="w-full rounded-md bg-slate-900 px-4 py-2 font-medium text-white hover:bg-slate-700"
          >
            Sign in
          </button>
        </form>
      </section>
    </main>
  );
}
