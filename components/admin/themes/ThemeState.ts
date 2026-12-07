"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { loadMergedTheme } from "@/lib/themes/loadTheme";
import { createDefaultLovableTheme, normalizeThemeForIngestion } from "@/src/lib/lovable-theme";
import { validateTheme, validateThemeForPublish } from "@/lib/themes/validateTheme";
import {
  THEME_WRITE_TIMEOUT_MS,
  ThemeWriteError,
  type ThemeProtectionAdapter,
} from "@/lib/protection/themeAdapter";

type ThemeObject = Record<string, unknown>;

export type ThemePersistence = {
  saveDraft: (theme: ThemeObject) => Promise<void>;
  publishTheme: (theme: ThemeObject) => Promise<{ logoAssetId?: string | null } | void>;
};

function cloneTheme(theme: unknown): ThemeObject {
  return theme && typeof theme === "object" && !Array.isArray(theme)
    ? structuredClone(theme as ThemeObject)
    : {};
}

function stableSerialize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableSerialize).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableSerialize(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function themesMatch(left: unknown, right: unknown) {
  return stableSerialize(left ?? null) === stableSerialize(right ?? null);
}

export function collectArrayInputs(theme: unknown): Record<string, string> {
  const inputs: Record<string, string> = {};
  function visit(value: unknown, path: string[]) {
    if (Array.isArray(value)) {
      inputs[path.join(".")] = JSON.stringify(value, null, 2);
      return;
    }
    if (value && typeof value === "object") {
      for (const [key, child] of Object.entries(value)) visit(child, [...path, key]);
    }
  }
  visit(theme, []);
  return inputs;
}

export function useThemeState(
  city: { id: string },
  draftTheme: unknown,
  publishedTheme: unknown,
  globalTheme: unknown,
  persistence?: ThemePersistence,
  protection?: { adapter: ThemeProtectionAdapter; ready: boolean },
) {
  const [localDraftTheme, setLocalDraftTheme] = useState<ThemeObject>(() =>
    loadMergedTheme(draftTheme ?? publishedTheme, globalTheme) as ThemeObject
  );
  const [savedDraftTheme, setSavedDraftTheme] = useState<ThemeObject | null>(
    draftTheme ? cloneTheme(draftTheme) : null
  );
  const [savedPublishedTheme, setSavedPublishedTheme] = useState<ThemeObject>(
    cloneTheme(publishedTheme)
  );
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [rawResetVersion, setRawResetVersion] = useState(0);
  const currentDraftRef = useRef(localDraftTheme);
  currentDraftRef.current = localDraftTheme;
  const isGlobal = city.id === "global";
  const initialData = useRef({
    localDraftTheme,
    draftTheme,
    publishedTheme,
  });

  useEffect(() => {
    if (!protection?.ready) return;
    protection.adapter.initializeDraft(initialData.current.localDraftTheme);
    protection.adapter.initializePublication({
      draft: initialData.current.draftTheme ?? null,
      published: initialData.current.publishedTheme ?? null,
    });
  }, [protection?.adapter, protection?.ready]);

  useEffect(() => {
    setLocalDraftTheme(
      loadMergedTheme(draftTheme ?? publishedTheme, globalTheme) as ThemeObject
    );
    setSavedDraftTheme(draftTheme ? cloneTheme(draftTheme) : null);
    setSavedPublishedTheme(cloneTheme(publishedTheme));
  }, [draftTheme, globalTheme, publishedTheme]);

  useEffect(() => {
    if (protection?.ready) protection.adapter.updateDraft(localDraftTheme);
  }, [localDraftTheme, protection?.adapter, protection?.ready]);

  const isEditing = !themesMatch(
    localDraftTheme,
    loadMergedTheme(savedDraftTheme ?? savedPublishedTheme, globalTheme)
  );

  function updateThemePath(path: string[], value: unknown) {
    setLocalDraftTheme((previous) => {
      const next = structuredClone(previous);
      let cursor: Record<string, unknown> = next;
      for (const segment of path.slice(0, -1)) {
        const current = cursor[segment];
        if (!current || typeof current !== "object" || Array.isArray(current)) {
          cursor[segment] = {};
        }
        cursor = cursor[segment] as Record<string, unknown>;
      }
      cursor[path[path.length - 1]] = value;
      return next;
    });
  }

  function updateTheme(section: string, key: string, value: unknown) {
    updateThemePath([section, key], value);
  }

  async function sendTheme(payload: Record<string, unknown>, errorLabel: string) {
    const controller = new AbortController();
    const timeout = window.setTimeout(
      () => controller.abort(),
      THEME_WRITE_TIMEOUT_MS,
    );
    try {
      const response = await fetch(`/api/admin/themes/${city.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      let result: { success?: unknown; error?: string } | null = null;
      try {
        result = await response.json();
      } catch {
        if (controller.signal.aborted) {
          throw new ThemeWriteError("Theme write timed out; its outcome is unknown.", "unconfirmed");
        }
        throw new ThemeWriteError(
          "The Theme API returned an unreadable response.",
          "unconfirmed",
        );
      }
      if (!response.ok) {
        throw new ThemeWriteError(
          result?.error ?? errorLabel,
          response.status >= 500 ? "unconfirmed" : "failed",
        );
      }
      if (result?.success !== true) {
        throw new ThemeWriteError(
          "The Theme API response did not confirm the write.",
          "unconfirmed",
        );
      }
    } catch (error) {
      if (error instanceof ThemeWriteError) throw error;
      throw new ThemeWriteError(
        controller.signal.aborted
          ? "Theme write timed out; its outcome is unknown."
          : error instanceof Error ? error.message : errorLabel,
        "unconfirmed",
      );
    } finally {
      window.clearTimeout(timeout);
    }
  }

  async function saveDraft() {
    if (!protection?.ready || !protection.adapter.canStart("draft-theme")) return;
    const submittedBeforeSave = structuredClone(localDraftTheme);
    const normalization = normalizeThemeForIngestion(localDraftTheme);
    if (!normalization) {
      toast.error("Theme cannot be saved because its canonical DTO is invalid.");
      return;
    }
    const submitted = normalization.theme as unknown as ThemeObject;
    const validationError = validateTheme(submitted);
    if (validationError) {
      toast.error(`Theme cannot be saved: ${validationError}`);
      return;
    }
    protection.adapter.beginDraft();
    setLoading(true);
    try {
      if (persistence) {
        await persistence.saveDraft(submitted);
      } else {
        await sendTheme({ draft_theme: submitted }, "Failed to save draft");
      }
      const current = currentDraftRef.current;
      const changedWhileSaving = !themesMatch(current, submittedBeforeSave);
      if (!changedWhileSaving) setLocalDraftTheme(submitted);
      setSavedDraftTheme(submitted);
      protection.adapter.confirmDraft(submitted, changedWhileSaving ? current : submitted);
      if (normalization.adjustedColorKeys.length) {
        toast.warning(`Gamut mapping adjusted chroma for ${normalization.adjustedColorKeys.join(", ")}.`);
      }
      toast.success("Draft theme saved");
    } catch (error) {
      protection.adapter.failDraft(
        !(error instanceof ThemeWriteError) || error.outcome === "unconfirmed",
      );
      console.error("Failed to save draft theme:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to save draft theme"
      );
    } finally {
      setLoading(false);
    }
  }

  async function publishTheme() {
    if (!protection?.ready || !protection.adapter.canStart("draft-theme") ||
        !protection.adapter.canStart("publication") ||
        (isGlobal && !protection.adapter.canStart("logo-association"))) return;
    const submittedBeforePublish = structuredClone(localDraftTheme);
    const normalization = normalizeThemeForIngestion(localDraftTheme);
    if (!normalization) {
      toast.error("Theme cannot be published because its canonical DTO is invalid.");
      return;
    }
    const submitted = normalization.theme as unknown as ThemeObject;
    const validationError = validateThemeForPublish(submitted);
    if (validationError) {
      toast.error(`Theme cannot be published: ${validationError}`);
      return;
    }
    protection.adapter.beginPublish();
    setLoading(true);
    try {
      let result: { logoAssetId?: string | null } | void = undefined;
      if (persistence) {
        result = await persistence.publishTheme(submitted);
      } else {
        await sendTheme(
          { draft_theme: null, published_theme: submitted },
          "Failed to publish theme"
        );
      }
      const current = currentDraftRef.current;
      const changedWhilePublishing = !themesMatch(current, submittedBeforePublish);
      if (!changedWhilePublishing) setLocalDraftTheme(submitted);
      setSavedPublishedTheme(submitted);
      setSavedDraftTheme(isGlobal ? submitted : null);
      protection.adapter.confirmPublish(submitted, changedWhilePublishing ? current : submitted, {
        draftCleared: !isGlobal,
        logoAssociation: isGlobal
          ? {
              draftId: result?.logoAssetId ?? null,
              publishedId: result?.logoAssetId ?? null,
            }
          : undefined,
      });
      if (normalization.adjustedColorKeys.length) {
        toast.warning(`Gamut mapping adjusted chroma for ${normalization.adjustedColorKeys.join(", ")}.`);
      }
      toast.success("Theme published");
    } catch (error) {
      const outcome = error instanceof ThemeWriteError ? error.outcome : "unconfirmed";
      if (outcome === "partial") protection.adapter.markPartialPublish();
      else protection.adapter.failPublish(outcome === "unconfirmed");
      console.error("Failed to publish theme:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to publish theme"
      );
    } finally {
      setLoading(false);
    }
  }

  async function restoreDefaults() {
    if (!protection?.ready || !protection.adapter.canStart("draft-theme")) return;
    const defaultDraft = createDefaultLovableTheme() as ThemeObject;
    const validationError = validateTheme(defaultDraft);
    if (validationError) {
      toast.error(`Defaults cannot be restored: ${validationError}`);
      return;
    }
    const submittedBeforeRestore = currentDraftRef.current;
    if (protection.adapter.state("draft-theme")?.dirty ||
        protection.adapter.state("raw-json")?.dirty) {
      const accepted = window.confirm(
        "Restore defaults will replace the current Theme edits and unapplied JSON. Continue?",
      );
      if (!accepted) return;
    }
    protection.adapter.beginDraft();
    setRestoring(true);
    setLoading(true);
    try {
      if (persistence) {
        await persistence.saveDraft(defaultDraft);
      } else {
        await sendTheme(
          { draft_theme: defaultDraft },
          "Failed to restore defaults"
        );
      }
      const current = currentDraftRef.current;
      const changedWhileSaving = !themesMatch(current, submittedBeforeRestore);
      if (!changedWhileSaving) setLocalDraftTheme(defaultDraft);
      setSavedDraftTheme(structuredClone(defaultDraft));
      protection.adapter.confirmDraft(defaultDraft, changedWhileSaving ? current : defaultDraft);
      protection.adapter.confirmRawReset(defaultDraft);
      setRawResetVersion((version) => version + 1);
      toast.success("Default theme restored");
    } catch (error) {
      protection.adapter.failDraft(
        !(error instanceof ThemeWriteError) || error.outcome === "unconfirmed",
      );
      console.error("Failed to restore theme defaults:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to restore defaults"
      );
    } finally {
      setRestoring(false);
      setLoading(false);
    }
  }

  return {
    localDraftTheme,
    savedDraftTheme,
    savedPublishedTheme,
    isEditing,
    loading,
    restoring,
    rawResetVersion,
    updateTheme,
    updateThemePath,
    saveDraft,
    publishTheme,
    restoreDefaults,
  };
}
