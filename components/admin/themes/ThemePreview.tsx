"use client";

import { useState, type CSSProperties } from "react";
import { loadMergedTheme } from "@/lib/themes/loadTheme";
import { resolveTheme, type LovableTheme } from "@/src/lib/lovable-theme";
import { validateTheme } from "@/lib/themes/validateTheme";

type ThemeRecord = Record<string, unknown>;

function isRecord(value: unknown): value is ThemeRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function readString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function typographyStyle(value: unknown): CSSProperties {
  if (!isRecord(value)) return {};
  const style: CSSProperties = {};
  if (typeof value.family === "string") style.fontFamily = value.family;
  if (typeof value.size === "string") style.fontSize = value.size;
  if (typeof value.weight === "number") style.fontWeight = value.weight;
  if (typeof value.line_height === "string") style.lineHeight = value.line_height;
  if (typeof value.letter_spacing === "string") style.letterSpacing = value.letter_spacing;
  if (value.transform === "uppercase" || value.transform === "lowercase" || value.transform === "capitalize" || value.transform === "none") style.textTransform = value.transform;
  if (value.font_style === "italic") style.fontStyle = "italic";
  return style;
}

function ThemeAssetPreview({ src, alt, fallback, className }: { src: string | null; alt: string; fallback: string; className: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <span className="text-xs text-muted-foreground">{fallback}</span>;
  return <img src={src} alt={alt} className={className} onError={() => setFailed(true)} />;
}

export function ThemePreview({
  draftTheme,
  publishedTheme,
  isEditing,
}: {
  draftTheme: unknown;
  publishedTheme: unknown;
  isEditing: boolean;
}) {
  const storedTheme = loadMergedTheme(isEditing ? draftTheme : (publishedTheme ?? draftTheme));
  const validationError = validateTheme(storedTheme);
  if (validationError) {
    return (
      <div role="status" className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
        Theme preview is unavailable until the stored value is restored to the canonical contract.
      </div>
    );
  }
  const theme = resolveTheme(storedTheme as LovableTheme);
  const typography = theme.typography;
  const background = readString(theme.colors.background, "oklch(0.13 0.02 240)");
  const foreground = readString(theme.colors.foreground, "oklch(0.96 0.01 90)");
  const card = readString(theme.colors.card, background);
  const primary = readString(theme.colors.primary, "oklch(0.82 0.13 85)");
  const primaryForeground = readString(theme.colors.primary_foreground, foreground);
  const accent = readString(theme.colors.accent, primary);
  const radius = readString(theme.radius_base, "0.25rem");
  const assets = theme.assets;

  return (
    <div
      className="space-y-4 rounded-lg border border-border p-6 shadow-sm"
      style={{
        backgroundColor: background,
        color: foreground,
        borderColor: readString(theme.colors.border, "oklch(1 0 0 / 0.12)"),
        borderRadius: radius,
        fontFamily: typography.body.family,
        fontSynthesis: "none",
        ...typographyStyle(typography.body),
      }}
    >
      <p className="text-xs font-medium uppercase tracking-wide opacity-80">
        {isEditing ? "Live Draft Preview" : "Published Theme Preview"}
      </p>
      <h1 className="break-words" style={{ ...typographyStyle(typography.home_hero_h1), color: foreground }}>
        OAKLAND / 1852
      </h1>
      <h2
        className="text-2xl"
        style={{
          color: primary,
          ...typographyStyle(typography.home_h2),
        }}
      >
        A Civic Design System
      </h2>

      <div
        className="space-y-2 rounded-md border p-4"
        style={{ backgroundColor: card, color: readString(theme.colors.card_foreground, foreground) }}
      >
        <p style={typographyStyle(typography.body)}>
          This preview uses the canonical root color tokens and structured
          typography styles.
        </p>
      </div>

      <button
        type="button"
        className="rounded-md px-3 py-1.5 text-sm font-medium"
        style={{
          backgroundColor: accent || primary,
          color: primaryForeground,
          borderRadius: radius,
          ...typographyStyle(typography.header_nav),
        }}
      >
        Sample action
      </button>
      <div className="flex flex-wrap items-center gap-3">
        <ThemeAssetPreview src={assets.city_logo_asset_url} alt="City logo preview" fallback="City name / founding year" className="max-h-12 max-w-full object-contain" />
        <ThemeAssetPreview src={assets.city_crest_asset_url} alt="City crest preview" fallback="Crest fallback" className="h-12 w-12 object-contain" />
        <ThemeAssetPreview src={assets.codex_logo_url} alt="Codex logo preview" fallback="Codex mark" className="h-12 w-12 object-contain" />
        <ThemeAssetPreview src={assets.favicon_asset_url} alt="Favicon preview" fallback="Default favicon" className="h-6 w-6 object-contain" />
      </div>
    </div>
  );
}
