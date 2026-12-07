"use client";

import { useEffect, useRef, useState } from "react";
import { CollapsibleSection } from "@/components/admin/CEO/CollapsibleSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeStatusBadge } from "./ThemeStatusBadge";
import { ThemePreview } from "./ThemePreview";
import { collectArrayInputs, useThemeState } from "./ThemeState";
import type { ThemePersistence } from "./ThemeState";
import {
  ThemeProtectionStatus,
  type ThemeProtectionHandle,
  useThemeProtection,
} from "@/components/admin/protection/ThemeProtection";
import type { ThemeProtectionAdapter } from "@/lib/protection/themeAdapter";
import {
  COLOR_GROUP_LABELS,
  COLOR_TOKENS,
  RADIUS_BASE_KEY,
  TYPE_STYLE_KEYS,
  type ColorGroup,
} from "@/src/lib/lovable-theme";
import { validateTheme } from "@/lib/themes/validateTheme";

type ThemeRecord = Record<string, unknown>;
type ThemePath = string[];

type EditorField = { key: string; path: ThemePath };
type EditorSection = {
  title: string;
  description?: string;
  fields: EditorField[];
};

const COLOR_GROUPS: ColorGroup[] = ["semantic", "neutral", "utility", "charts", "sidebar"];
const EDITOR_SECTIONS: EditorSection[] = [
  ...COLOR_GROUPS.map((group) => ({
    title: COLOR_GROUP_LABELS[group],
    fields: COLOR_TOKENS
      .filter((token) => token.group === group)
      .map((token) => ({ key: token.key, path: [token.key] })),
  })),
  {
    title: "Typography",
    description: "Edit the canonical font families and structured style blocks.",
    fields: [
      { key: "families", path: ["typography", "families"] },
      ...TYPE_STYLE_KEYS.map((key) => ({ key, path: ["typography", key] })),
    ],
  },
  {
    title: "Radius",
    description: "Only the canonical base radius is editable; other radii remain preserved.",
    fields: [{ key: RADIUS_BASE_KEY, path: [RADIUS_BASE_KEY] }],
  },
];

function isRecord(value: unknown): value is ThemeRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function getAtPath(value: ThemeRecord, path: ThemePath): unknown {
  return path.reduce<unknown>((current, key) => {
    return isRecord(current) ? current[key] : undefined;
  }, value);
}

function isColorField(key: string) {
  return COLOR_TOKENS.some((token) => token.key === key);
}

function sliderBounds(path: ThemePath, value: number) {
  const key = path[path.length - 1].toLowerCase();
  if (key.includes("radius")) return { min: 0, max: 32, step: 1 };
  if (key.includes("opacity") || key.includes("alpha")) {
    return { min: 0, max: 1, step: 0.01 };
  }
  if (key.includes("pitch")) return { min: 0, max: 90, step: 1 };
  if (key.includes("rotate") || key.includes("deg")) {
    return { min: 0, max: 5, step: 0.1 };
  }
  if (value >= 0 && value <= 1) return { min: 0, max: 1, step: 0.01 };
  return null;
}

function ArrayValueEditor({
  label,
  value,
  path,
  onChange,
  adapter,
  protectionReady,
  rawResetVersion,
}: {
  label: string;
  value: unknown[];
  path: ThemePath;
  onChange: (path: ThemePath, value: unknown) => void;
  adapter: ThemeProtectionAdapter;
  protectionReady: boolean;
  rawResetVersion: number;
}) {
  const appliedText = JSON.stringify(value, null, 2);
  const pathKey = path.join(".");
  const previousAppliedText = useRef(appliedText);
  const skipValueSync = useRef(false);
  const seenRawResetVersion = useRef(rawResetVersion);
  const [text, setText] = useState(appliedText);
  const [error, setError] = useState("");

  useEffect(() => {
    if (previousAppliedText.current === appliedText) return;
    previousAppliedText.current = appliedText;
    if (skipValueSync.current) {
      skipValueSync.current = false;
      return;
    }
    setText(appliedText);
    setError("");
  }, [appliedText]);

  useEffect(() => {
    if (seenRawResetVersion.current === rawResetVersion) return;
    seenRawResetVersion.current = rawResetVersion;
    previousAppliedText.current = appliedText;
    skipValueSync.current = false;
    setText(appliedText);
    setError("");
  }, [appliedText, rawResetVersion]);

  useEffect(() => {
    if (protectionReady) {
      adapter.updateRaw(pathKey, text, error);
    }
  }, [adapter, error, pathKey, protectionReady, text]);

  function apply() {
    try {
      const parsed: unknown = JSON.parse(text);
      if (!Array.isArray(parsed)) throw new Error("Value must be a JSON array.");
      skipValueSync.current = JSON.stringify(parsed, null, 2) !== appliedText;
      onChange(path, parsed);
      adapter.applyRaw(pathKey, text);
      setError("");
    } catch (parseError) {
      setError(parseError instanceof Error ? parseError.message : "Invalid JSON array.");
    }
  }

  return (
    <div className="space-y-2 md:col-span-2">
      <Label htmlFor={`theme-${path.join("-")}`} className="capitalize">{label}</Label>
      <textarea
        id={`theme-${path.join("-")}`}
        className="min-h-28 w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-sm"
        value={text}
        onChange={(event) => setText(event.target.value)}
        spellCheck={false}
      />
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <div className="flex justify-end">
        <Button type="button" variant="outline" size="sm" onClick={apply}>
          Apply array
        </Button>
      </div>
    </div>
  );
}

function ThemeValueEditor({
  label,
  value,
  path,
  onChange,
  adapter,
  protectionReady,
  rawResetVersion,
}: {
  label: string;
  value: unknown;
  path: ThemePath;
  onChange: (path: ThemePath, value: unknown) => void;
  adapter: ThemeProtectionAdapter;
  protectionReady: boolean;
  rawResetVersion: number;
}) {
  if (isColorField(path[path.length - 1])) {
    return (
      <div className="space-y-2">
        <Label htmlFor={`theme-${path.join("-")}`} className="capitalize">{label}</Label>
        <Input
          id={`theme-${path.join("-")}`}
          value={typeof value === "string" ? value : ""}
          onChange={(event) => onChange(path, event.target.value)}
          placeholder="oklch(13% .02 240)"
        />
      </div>
    );
  }

  if (isRecord(value)) {
    const entries = Object.entries(value);
    return (
      <div className="space-y-3">
        {entries.map(([key, child]) => (
          <ThemeValueEditor
            key={key}
            label={key.replaceAll("_", " ")}
            value={child}
            path={[...path, key]}
            onChange={onChange}
            adapter={adapter}
            protectionReady={protectionReady}
            rawResetVersion={rawResetVersion}
          />
        ))}
      </div>
    );
  }

  const fieldId = `theme-${path.join("-")}`;
  if (Array.isArray(value)) {
    return (
      <ArrayValueEditor
        label={label}
        value={value}
        path={path}
        onChange={onChange}
        adapter={adapter}
        protectionReady={protectionReady}
        rawResetVersion={rawResetVersion}
      />
    );
  }
  if (typeof value === "boolean") {
    return (
      <label htmlFor={fieldId} className="flex items-center justify-between gap-4">
        <span className="text-sm font-medium capitalize">{label}</span>
        <input
          id={fieldId}
          type="checkbox"
          className="h-4 w-4 accent-primary"
          checked={value}
          onChange={(event) => onChange(path, event.target.checked)}
        />
      </label>
    );
  }

  if (typeof value === "number") {
    const bounds = sliderBounds(path, value);
    return (
      <div className="space-y-2">
        <Label htmlFor={fieldId} className="capitalize">{label}</Label>
        {bounds ? (
          <input
            aria-label={`${label} slider`}
            type="range"
            min={bounds.min}
            max={bounds.max}
            step={bounds.step}
            value={Math.min(bounds.max, Math.max(bounds.min, value))}
            onChange={(event) => onChange(path, Number(event.target.value))}
            className="w-full accent-primary"
          />
        ) : null}
        <Input
          id={fieldId}
          type="number"
          step={bounds?.step ?? "any"}
          value={value}
          onChange={(event) => {
            adapter.updateNumberValidity(path.join("."), event.target.validity.badInput);
            onChange(path, Number(event.target.value));
          }}
        />
      </div>
    );
  }

  if (typeof value === "string") {
    return (
      <div className="space-y-2">
        <Label htmlFor={fieldId} className="capitalize">{label}</Label>
        <Input
          id={fieldId}
          value={value}
          onChange={(event) => onChange(path, event.target.value)}
        />
      </div>
    );
  }

  if (value === null) {
    return (
      <div className="space-y-2">
        <Label htmlFor={fieldId} className="capitalize">{label}</Label>
        <Input
          id={fieldId}
          value=""
          placeholder="Not set"
          onChange={(event) => onChange(path, event.target.value)}
        />
      </div>
    );
  }

  return (
    <p className="text-sm text-muted-foreground">
      {label}: No editable value is stored.
    </p>
  );
}

function compareThemes(draft: unknown, published: unknown) {
  const changes: Array<{ path: string; draft: unknown; published: unknown }> = [];

  function walk(left: unknown, right: unknown, path: string[]) {
    if (isRecord(left) || isRecord(right)) {
      const leftRecord = isRecord(left) ? left : {};
      const rightRecord = isRecord(right) ? right : {};
      for (const key of new Set([...Object.keys(leftRecord), ...Object.keys(rightRecord)])) {
        walk(leftRecord[key], rightRecord[key], [...path, key]);
      }
      return;
    }
    if (JSON.stringify(left) !== JSON.stringify(right)) {
      changes.push({
        path: path.join("."),
        draft: left,
        published: right,
      });
    }
  }

  walk(draft, published, []);
  return changes;
}

export function ThemeEditor({
  city,
  draftTheme,
  publishedTheme,
  globalTheme,
  persistence,
  subjectLabel,
  themeProtection,
}: {
  city: { id: string; name?: string | null };
  draftTheme: unknown;
  publishedTheme: unknown;
  globalTheme: unknown;
  persistence?: ThemePersistence;
  subjectLabel?: string;
  themeProtection?: ThemeProtectionHandle;
}) {
  const isGlobal = city.id === "global";
  const ownProtection = useThemeProtection(
    isGlobal ? "theme:global" : `theme:city:${city.id}`,
    isGlobal,
    !themeProtection,
  );
  const protection = themeProtection ?? ownProtection;
  const [initializedRawAdapter, setInitializedRawAdapter] =
    useState<ThemeProtectionAdapter | null>(null);
  const {
    localDraftTheme,
    savedDraftTheme,
    savedPublishedTheme,
    isEditing,
    loading,
    restoring,
    rawResetVersion,
    updateThemePath,
    saveDraft,
    publishTheme,
    restoreDefaults,
  } = useThemeState(
    city,
    draftTheme,
    publishedTheme,
    globalTheme,
    persistence,
    { adapter: protection.adapter, ready: protection.ready },
  );
  const [showDiff, setShowDiff] = useState(false);

  useEffect(() => {
    if (!protection.ready) return;
    protection.adapter.initializeRawInputs(collectArrayInputs(localDraftTheme));
    setInitializedRawAdapter(protection.adapter);
  }, [localDraftTheme, protection.adapter, protection.ready]);
  const rawInputsReady = protection.ready && initializedRawAdapter === protection.adapter;
  const validationError = validateTheme(localDraftTheme);

  const themeDiff = compareThemes(
    savedDraftTheme ?? localDraftTheme,
    savedPublishedTheme
  );

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(20rem,0.8fr)]">
      <fieldset
        disabled={restoring}
        className="min-w-0 space-y-4 border-0 p-0"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-border bg-card p-4 shadow-sm">
          <div>
            <p className="text-sm text-muted-foreground">
              Editing {subjectLabel ?? "city theme"}
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">
              {city.name ?? city.id}
            </h2>
          </div>
          <ThemeStatusBadge
            draftTheme={savedDraftTheme}
            publishedTheme={savedPublishedTheme}
          />
        </div>

        {validationError ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
          >
            This stored Theme does not match the canonical contract. Saving and publishing are disabled; use Restore defaults to replace the current draft. Stored records are not changed until you choose an action.
            <p className="mt-1 font-mono text-xs">{validationError}</p>
          </div>
        ) : null}

        {EDITOR_SECTIONS.map((section, index) => {
          return (
            <CollapsibleSection
              key={section.title}
              title={section.title}
              description={section.description}
              defaultOpen={index < 2}
            >
              {section.fields.length ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {section.fields.map(({ key, path }) => (
                    <ThemeValueEditor
                      key={path.join(".")}
                      label={key.replaceAll("_", " ")}
                      value={getAtPath(localDraftTheme, path)}
                      path={path}
                      onChange={updateThemePath}
                      adapter={protection.adapter}
                      protectionReady={rawInputsReady}
                      rawResetVersion={rawResetVersion}
                    />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No {section.title.toLowerCase()} fields are present in this theme.
                </p>
              )}
            </CollapsibleSection>
          );
        })}

        <CollapsibleSection title="Draft vs published" description="Review stored changes before publishing.">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              {themeDiff.length} changed {themeDiff.length === 1 ? "field" : "fields"}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowDiff((visible) => !visible)}
            >
              {showDiff ? "Hide diff" : "Show diff"}
            </Button>
          </div>
          {showDiff ? (
            <div className="mt-4 space-y-3">
              {themeDiff.length ? themeDiff.map((change) => (
                <div key={change.path} className="rounded-md bg-muted p-3 text-sm">
                  <p className="font-medium">{change.path || "Theme"}</p>
                  <p className="mt-1 break-words text-muted-foreground">
                    Draft: {JSON.stringify(change.draft) ?? "unset"}
                  </p>
                  <p className="break-words text-muted-foreground">
                    Published: {JSON.stringify(change.published) ?? "unset"}
                  </p>
                </div>
              )) : (
                <p className="text-sm text-muted-foreground">Draft and published themes match.</p>
              )}
            </div>
          ) : null}
        </CollapsibleSection>

        <div className="flex flex-wrap justify-end gap-2 rounded-lg border border-border bg-card p-4">
          <Button
            type="button"
            variant="outline"
            onClick={restoreDefaults}
            disabled={loading || !protection.canStart("draft-theme")}
          >
            Restore defaults
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={saveDraft}
            disabled={loading || Boolean(validationError) || !isEditing || !protection.canStart("draft-theme")}
          >
            Save draft
          </Button>
          <Button
            type="button"
            onClick={publishTheme}
            disabled={
              loading ||
              Boolean(validationError) ||
              !protection.canStart("draft-theme") ||
              !protection.canStart("publication") ||
              (isGlobal && !protection.canStart("logo-association"))
            }
          >
            Publish
          </Button>
        </div>
        <ThemeProtectionStatus />
      </fieldset>

      <aside className="xl:sticky xl:top-4">
        <ThemePreview
          draftTheme={localDraftTheme}
          publishedTheme={savedPublishedTheme}
          isEditing={isEditing}
        />
      </aside>
    </div>
  );
}
