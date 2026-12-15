"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@/lib/supabase/client";

interface StoryPublishFormProps {
  isPublished: boolean;
  previouslyPublished?: boolean;
  storyId?: string | null;
  cityId?: string | null;
  canPublish?: boolean;
  canSubmit?: boolean;
  onPublished?: () => void;
}

type PublicationRate = {
  content_tier: string;
  gross_cost: number;
};

function formatCents(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount / 100);
}

export default function StoryPublishForm({
  isPublished,
  previouslyPublished = false,
  storyId,
  cityId,
  canPublish = false,
  canSubmit = true,
  onPublished,
}: StoryPublishFormProps) {
  const [supabase] = useState(createBrowserClient);
  const [rates, setRates] = useState<PublicationRate[]>([]);
  const [selectedTier, setSelectedTier] = useState("");
  const [availableBudget, setAvailableBudget] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!canPublish || !storyId || !cityId || previouslyPublished) return;

    let active = true;
    async function loadPublicationOptions() {
      setLoading(true);
      setError(null);
      const [ratesResult, budgetResult] = await Promise.all([
        supabase
          .from("publication_rate_cards")
          .select("content_tier, gross_cost")
          .eq("is_active", true)
          .order("gross_cost"),
        supabase.rpc("get_available_city_budget", { p_city_id: cityId }),
      ]);

      if (!active) return;
      if (ratesResult.error) {
        setError(`Unable to load publication tiers: ${ratesResult.error.message}`);
      } else {
        const nextRates = ratesResult.data ?? [];
        setRates(nextRates);
        setSelectedTier((current) =>
          nextRates.some((rate) => rate.content_tier === current)
            ? current
            : nextRates[0]?.content_tier ?? "",
        );
      }

      if (budgetResult.error) {
        setError((current) =>
          current
            ? `${current} Available budget is unavailable: ${budgetResult.error.message}`
            : `Available budget is unavailable: ${budgetResult.error.message}`,
        );
      } else {
        setAvailableBudget(budgetResult.data);
      }
      setLoading(false);
    }

    loadPublicationOptions().catch((loadError: unknown) => {
      if (!active) return;
      console.error("Publication options could not be loaded:", loadError);
      setError("Publication options could not be loaded. Refresh and try again.");
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [canPublish, cityId, previouslyPublished, storyId, supabase]);

  async function handlePublish() {
    if (!storyId || !cityId || !selectedTier || submitting) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);

    let publicationError: { message: string } | null = null;
    try {
      const result = await supabase.rpc("publish_civic_story", {
        p_story_id: storyId,
        p_content_tier: selectedTier,
      });
      publicationError = result.error;
    } catch (requestError: unknown) {
      console.error("Publication result could not be confirmed:", requestError);
      setError("Publication result is unknown. Refresh the story before retrying.");
      setSubmitting(false);
      return;
    }

    if (publicationError) {
      setError(`Publication failed: ${publicationError.message}`);
      setSubmitting(false);
      return;
    }

    onPublished?.();
    setNotice("Story published and its production and payout records were created.");

    try {
      const budgetResult = await supabase.rpc("get_available_city_budget", {
        p_city_id: cityId,
      });
      if (budgetResult.error) {
        setError(`Published successfully, but the updated budget could not be loaded: ${budgetResult.error.message}`);
      } else {
        setAvailableBudget(budgetResult.data);
      }
    } catch (budgetError: unknown) {
      console.error("Updated available budget could not be loaded:", budgetError);
      setError("Published successfully, but the updated budget could not be confirmed.");
    } finally {
      setSubmitting(false);
    }
  }

  if (isPublished) {
    return (
      <section className="space-y-2" aria-labelledby="publication-heading">
        <h2 id="publication-heading" className="text-xl font-semibold">Publication</h2>
        <p>This story is published. Visibility actions are managed separately.</p>
        {cityId && (
          <p>
            Available city budget:{" "}
            {availableBudget === null ? "Unavailable" : formatCents(availableBudget)}
          </p>
        )}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        {notice && <p role="status">{notice}</p>}
      </section>
    );
  }

  if (previouslyPublished) {
    return (
      <section className="space-y-2" aria-labelledby="publication-heading">
        <h2 id="publication-heading" className="text-xl font-semibold">Publication</h2>
        <p>This story was previously published. Restore visibility through Story moderation.</p>
      </section>
    );
  }

  if (!canPublish || !storyId || !cityId) {
    return (
      <section className="space-y-2" aria-labelledby="publication-heading">
        <h2 id="publication-heading" className="text-xl font-semibold">Publication</h2>
        <p>Save the story first. Publication is a separate CITY_ADMIN action.</p>
      </section>
    );
  }

  const selectedRate = rates.find((rate) => rate.content_tier === selectedTier);
  const insufficientBudget =
    selectedRate !== undefined &&
    availableBudget !== null &&
    availableBudget < selectedRate.gross_cost;

  return (
    <section className="space-y-4" aria-labelledby="publication-heading">
      <h2 id="publication-heading" className="text-xl font-semibold">Publication</h2>
      <label className="block space-y-1">
        <span className="font-medium">Publication tier</span>
        <select
          value={selectedTier}
          onChange={(event) => setSelectedTier(event.target.value)}
          disabled={loading || submitting || rates.length === 0}
          className="block rounded border px-3 py-2"
        >
          {rates.map((rate) => (
            <option key={rate.content_tier} value={rate.content_tier}>
              {rate.content_tier} — {formatCents(rate.gross_cost)}
            </option>
          ))}
        </select>
      </label>

      <p>
        Available city budget:{" "}
        {availableBudget === null ? "Unavailable" : formatCents(availableBudget)}
      </p>
      {insufficientBudget && (
        <p role="alert" className="text-red-700">
          Available budget is less than this tier&apos;s publication cost.
        </p>
      )}
      {!canSubmit && (
        <p>Save pending story changes before publishing.</p>
      )}
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {notice && <p role="status">{notice}</p>}

      <button
        type="button"
        onClick={handlePublish}
        disabled={
          loading ||
          submitting ||
          !canSubmit ||
          !selectedRate ||
          availableBudget === null ||
          insufficientBudget
        }
        className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting
          ? "Publishing…"
          : selectedRate
            ? `Publish story — ${formatCents(selectedRate.gross_cost)}`
            : "Publication tiers unavailable"}
      </button>
    </section>
  );
}
