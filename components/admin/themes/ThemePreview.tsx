"use client";

import type { CSSProperties } from "react";
import { loadMergedTheme } from "@/lib/themes/loadTheme";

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
  if (
    value.transform === "uppercase" ||
    value.transform === "lowercase" ||
    value.transform === "capitalize" ||
    value.transform === "none"
  ) {
    style.textTransform = value.transform;
  }
  return style;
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
  const theme = loadMergedTheme(isEditing ? draftTheme : (publishedTheme ?? draftTheme));
  const typography = isRecord(theme.typography) ? theme.typography : {};
  const fontFamilies = isRecord(typography.families) ? typography.families : {};
  const background = readString(theme.background, "oklch(13% .02 240)");
  const foreground = readString(theme.foreground, "oklch(96% .01 90)");
  const card = readString(theme.card, "oklch(17% .02 240)");
  const primary = readString(theme.primary, "oklch(82% .13 85)");
  const primaryForeground = readString(theme.primary_foreground, "oklch(15% .02 240)");
  const accent = readString(theme.accent, "oklch(82% .13 85)");
  const radius = readString(theme.radius_base, ".25rem");

  return (
    <div
      className="space-y-4 rounded-lg border border-border p-6 shadow-sm"
      style={{
        backgroundColor: background,
        color: foreground,
        borderColor: readString(theme.border, "oklch(100% 0 0 / .12)"),
        borderRadius: radius,
        fontFamily: readString(fontFamilies.body, "Manrope, sans-serif"),
        ...typographyStyle(typography.body),
      }}
    >
      <p className="text-xs font-medium uppercase tracking-wide opacity-80">
        {isEditing ? "Live Draft Preview" : "Published Theme Preview"}
      </p>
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
        style={{ backgroundColor: card, color: readString(theme.card_foreground, foreground) }}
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
    </div>
  );
}
