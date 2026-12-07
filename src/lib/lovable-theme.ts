// Electrum Theme contract completion: only these six color tokens are stored.

export const STORED_COLOR_KEYS = [
  "background",
  "foreground",
  "primary",
  "secondary",
  "accent",
  "destructive",
] as const;
export type StoredColorKey = (typeof STORED_COLOR_KEYS)[number];

export const DERIVED_COLOR_KEYS = [
  "primary_foreground",
  "secondary_foreground",
  "accent_foreground",
  "destructive_foreground",
  "card",
  "card_foreground",
  "popover",
  "popover_foreground",
  "muted",
  "muted_foreground",
  "border",
  "input",
  "ring",
  "gold_glow",
  "header_solid",
  "museum_warm",
  "sidebar",
  "sidebar_foreground",
  "sidebar_primary",
  "sidebar_primary_foreground",
  "sidebar_accent",
  "sidebar_accent_foreground",
  "sidebar_border",
  "sidebar_ring",
] as const;

export const RADIUS_BASE_KEY = "radius_base";
export const RADIUS_DEFAULTS = { radius_base: "0.25rem" } as const;

export const FONT_REGISTRY = {
  syne: { family: "Syne", role: "display", weights: [500, 700, 800] },
  "clash-display": { family: "Clash Display", role: "display", weights: [500, 600, 700] },
  cinzel: { family: "Cinzel", role: "display", weights: [500, 700, 800] },
  manrope: { family: "Manrope", role: "body", weights: [300, 400, 600] },
  inter: { family: "Inter", role: "body", weights: [300, 400, 600] },
  "plus-jakarta-sans": { family: "Plus Jakarta Sans", role: "body", weights: [300, 400, 600] },
  "cormorant-garamond": { family: "Cormorant Garamond", role: "serif", weights: [500, 600, "500 italic"] },
  spectral: { family: "Spectral", role: "serif", weights: [400, 600, "400 italic"] },
  "eb-garamond": { family: "EB Garamond", role: "serif", weights: [400, 600, "400 italic"] },
} as const;
export type FontFamilyId = keyof typeof FONT_REGISTRY;

export type TypographyDto = {
  display_family_id: FontFamilyId;
  body_family_id: FontFamilyId;
  serif_family_id: FontFamilyId;
};

export type MotionDto = {
  auto_rotate_speed_dps: number;
  motion_reduced_default: boolean;
};

export type ThemeAssets = {
  city_logo_asset_url: string | null;
  city_crest_asset_url: string | null;
  codex_logo_url: string | null;
  favicon_asset_url: string | null;
};

export type LovableTheme = Record<StoredColorKey, string> & {
  radius_base: string;
  typography: TypographyDto;
  motion: MotionDto;
  assets: ThemeAssets;
};

export type RuntimeTheme = {
  colors: Record<string, string>;
  radius_base: string;
  radius_round: string;
  radius_sm: string;
  radius_md: string;
  radius_lg: string;
  radius_xl: string;
  radius_none: string;
  typography: Record<string, { family: string; size: string; mobileSize: string; weight: number; line_height: string; letter_spacing: string; transform: string; font_style: "normal" | "italic" }>;
  assets: ThemeAssets;
  motion: {
    effective_auto_rotate_speed: number;
    transition_duration_camera: number;
    transition_easing_camera: string;
    hotspot_ping_state: string;
    header_transition_duration: string;
    search_pulse_duration: string;
    drag_yaw_sensitivity: number;
    drag_pitch_sensitivity: number;
    pitch_limit_min: number;
    pitch_limit_max: number;
    orbit_nudge_yaw_step: number;
    orbit_nudge_pitch_step: number;
    keyboard_nudge_yaw_step: number;
    keyboard_nudge_pitch_step: number;
    nav_link_hover_duration: string;
    story_hero_zoom_duration: string;
    portal_peek_dwell_ms: number;
    portal_peek_fade_ms: number;
    portal_peek_loop_ms: number;
    max_animation_frame_dt: number;
  };
  viewport: { desktop_horizon_percent: number; mobile_horizon_percent: number; culling_buffer_px: number };
};

export const DEFAULT_TYPOGRAPHY: TypographyDto = {
  display_family_id: "syne",
  body_family_id: "manrope",
  serif_family_id: "cormorant-garamond",
};

export const DEFAULT_MOTION: MotionDto = {
  auto_rotate_speed_dps: 3,
  motion_reduced_default: false,
};

function buildDefaultTheme(): LovableTheme {
  return {
    background: "oklch(0.13 0.02 240)",
    foreground: "oklch(0.96 0.01 90)",
    primary: "oklch(0.82 0.13 85)",
    secondary: "oklch(0.22 0.02 240)",
    accent: "oklch(0.82 0.13 85)",
    destructive: "oklch(0.60 0.20 27)",
    radius_base: RADIUS_DEFAULTS.radius_base,
    typography: { ...DEFAULT_TYPOGRAPHY },
    motion: { ...DEFAULT_MOTION },
    assets: {
      city_logo_asset_url: null,
      city_crest_asset_url: null,
      codex_logo_url: null,
      favicon_asset_url: null,
    },
  };
}

export const defaultLovableTheme: LovableTheme = buildDefaultTheme();

export function createDefaultLovableTheme(): LovableTheme {
  return buildDefaultTheme();
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const OKLCH_PATTERN = /^oklch\(\s*\d+(?:\.\d+)?\s+\d+(?:\.\d+)?\s+\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?\s*\)$/i;
const SAFE_CSS_VALUE = /^[A-Za-z0-9\s.,%#()/"'+\-_:]+$/;

export function isOklchColor(value: unknown): value is string {
  return typeof value === "string" && OKLCH_PATTERN.test(value.trim());
}

// Theme values are emitted into a <style> element, so only inert characters are allowed.
export function isSafeCssValue(value: unknown): value is string {
  return typeof value === "string"
    && value.length > 0
    && value.length <= 300
    && SAFE_CSS_VALUE.test(value)
    && !value.includes("/*")
    && !/url\s*\(/i.test(value);
}

export type ParsedOklch = { l: number; c: number; h: number; alpha: number };

export function parseOklch(value: unknown): ParsedOklch | null {
  if (typeof value !== "string") return null;
  const match = value.match(/^oklch\(\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)(?:\s*\/\s*(-?\d+(?:\.\d+)?))?\s*\)$/);
  if (!match) return null;
  return {
    l: Number(match[1]),
    c: Number(match[2]),
    h: Number(match[3]),
    alpha: match[4] === undefined ? 1 : Number(match[4]),
  };
}

function colorToLinearSrgb(color: ParsedOklch): [number, number, number] {
  const radians = (color.h * Math.PI) / 180;
  const a = color.c * Math.cos(radians);
  const b = color.c * Math.sin(radians);
  const lRoot = color.l + 0.3963377774 * a + 0.2158037573 * b;
  const mRoot = color.l - 0.1055613458 * a - 0.0638541728 * b;
  const sRoot = color.l - 0.0894841775 * a - 1.291485548 * b;
  const l = lRoot ** 3;
  const m = mRoot ** 3;
  const s = sRoot ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

function colorIsInSrgb(color: ParsedOklch): boolean {
  return colorToLinearSrgb(color).every((channel) => channel >= 0 && channel <= 1);
}

function formatDecimal(value: number): string {
  return Number(value.toFixed(6)).toString();
}

export function clampOklchToSrgb(value: string): { value: string; adjusted: boolean } {
  const parsed = parseOklch(value);
  if (!parsed || parsed.l < 0 || parsed.l > 1 || colorIsInSrgb(parsed)) return { value, adjusted: false };
  let low = 0;
  let high = parsed.c;
  for (let iteration = 0; iteration < 32; iteration += 1) {
    const candidate = (low + high) / 2;
    if (colorIsInSrgb({ ...parsed, c: candidate })) low = candidate;
    else high = candidate;
  }
  return {
    value: `oklch(${formatDecimal(parsed.l)} ${formatDecimal(low)} ${formatDecimal(parsed.h)}${parsed.alpha < 1 ? ` / ${formatDecimal(parsed.alpha)}` : ""})`,
    adjusted: true,
  };
}

export function normalizeThemeForIngestion(value: unknown): { theme: LovableTheme; adjustedColorKeys: string[] } | null {
  const theme = normalizeLovableTheme(value);
  if (!theme) return null;
  const adjustedColorKeys: string[] = [];
  for (const key of STORED_COLOR_KEYS) {
    const result = clampOklchToSrgb(theme[key]);
    if (result.adjusted) {
      theme[key] = result.value;
      adjustedColorKeys.push(key);
    }
  }
  return { theme, adjustedColorKeys };
}

function relativeLuminance(color: ParsedOklch): number {
  const [red, green, blue] = colorToLinearSrgb(color).map((channel) => Math.min(1, Math.max(0, channel)));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrastRatio(first: string, second: string): number {
  const firstColor = parseOklch(first);
  const secondColor = parseOklch(second);
  if (!firstColor || !secondColor) return 0;
  const foregroundRgb = colorToLinearSrgb(firstColor);
  const backgroundRgb = colorToLinearSrgb(secondColor);
  const alpha = firstColor.alpha;
  const compositeRgb = foregroundRgb.map((channel, index) =>
    Math.min(1, Math.max(0, channel * alpha + backgroundRgb[index] * (1 - alpha))),
  );
  const firstLuminance = 0.2126 * compositeRgb[0] + 0.7152 * compositeRgb[1] + 0.0722 * compositeRgb[2];
  const secondLuminance = relativeLuminance(secondColor);
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

export type ContrastFinding = {
  foreground: string;
  background: string;
  label: string;
  ratio: number;
  minimum: number;
  publishMinimum: number;
  category: "core" | "decorative";
};

export function getThemeContrastFindings(theme: LovableTheme): ContrastFinding[] {
  const colors = resolveTheme(theme).colors;
  const pairs: Array<Omit<ContrastFinding, "ratio">> = [
    { foreground: colors.foreground, background: colors.background, label: "Body text", minimum: 4.5, publishMinimum: 4.5, category: "core" },
    { foreground: colors.card_foreground, background: colors.card, label: "Card text", minimum: 4.5, publishMinimum: 4.5, category: "core" },
    { foreground: colors.muted_foreground, background: colors.card, label: "Muted text", minimum: 4.5, publishMinimum: 4.5, category: "core" },
    { foreground: colors.primary, background: colors.background, label: "Large primary heading", minimum: 3, publishMinimum: 3, category: "decorative" },
    { foreground: colors.accent, background: colors.background, label: "Accent UI", minimum: 3, publishMinimum: 3, category: "decorative" },
    { foreground: colors.primary_foreground, background: colors.primary, label: "Primary action text", minimum: 4.5, publishMinimum: 4.5, category: "core" },
    { foreground: colors.accent_foreground, background: colors.accent, label: "Accent action text", minimum: 4.5, publishMinimum: 4.5, category: "core" },
    { foreground: colors.destructive_foreground, background: colors.destructive, label: "Destructive action text", minimum: 3, publishMinimum: 3, category: "decorative" },
    { foreground: colors.border, background: colors.background, label: "Border", minimum: 3, publishMinimum: 3, category: "decorative" },
    { foreground: colors.input, background: colors.background, label: "Input outline", minimum: 3, publishMinimum: 3, category: "decorative" },
    { foreground: colors.ring, background: colors.background, label: "Focus ring", minimum: 3, publishMinimum: 3, category: "decorative" },
  ];
  return pairs.map((pair) => ({ ...pair, ratio: contrastRatio(pair.foreground, pair.background) }));
}

const INK = "oklch(0.13 0.02 240)";
const WHITE = "oklch(0.98 0 0)";

function contrastingForeground(surface: string, preferred: string): string {
  return contrastRatio(preferred, surface) >= 4.5 ? preferred : INK;
}

function offsetColor(value: string, lightnessOffset: number, chromaOffset = 0): string {
  const color = parseOklch(value);
  if (!color) return value;
  const lightness = Math.min(1, Math.max(0, color.l + lightnessOffset));
  const chroma = Math.max(0, color.c + chromaOffset);
  return `oklch(${Number(lightness.toFixed(3))} ${Number(chroma.toFixed(3))} ${Number(color.h.toFixed(2))}${color.alpha < 1 ? ` / ${Number(color.alpha.toFixed(3))}` : ""})`;
}

function normalizeAssets(value: unknown): ThemeAssets | null {
  if (!isRecord(value)) return null;
  const keys = ["city_logo_asset_url", "city_crest_asset_url", "codex_logo_url", "favicon_asset_url"] as const;
  if (Object.keys(value).some((key) => !keys.includes(key as typeof keys[number]))) return null;
  const assets = {} as ThemeAssets;
  for (const key of keys) {
    const item = value[key];
    if (item !== null && typeof item !== "string") return null;
    if (typeof item === "string") {
      try {
        if (new URL(item).protocol !== "https:") return null;
      } catch {
        return null;
      }
    }
    assets[key] = item as string | null;
  }
  return assets;
}

// Returns a theme containing only known keys, or null when a required Lovable
// token group is missing or malformed (including Workspace-shaped themes).
export function normalizeLovableTheme(value: unknown): LovableTheme | null {
  if (!isRecord(value)) return null;
  const normalized = value as Record<string, unknown>;
  const canonicalRootKeys = new Set([
    ...STORED_COLOR_KEYS,
    "radius_base",
    "typography",
    "motion",
    "assets",
  ]);
  if (Object.keys(normalized).some((key) => !canonicalRootKeys.has(key))) return null;
  if (STORED_COLOR_KEYS.some((key) => !parseOklch(normalized[key]))) return null;
  if (typeof normalized.radius_base !== "string" || !isSafeCssValue(normalized.radius_base)) return null;
  if (!isRecord(normalized.typography) || !isRecord(normalized.motion)) return null;
  if (!isRecord(normalized.assets)) return null;
  const typographyKeys = ["display_family_id", "body_family_id", "serif_family_id"] as const;
  const typography = normalized.typography;
  if (Object.keys(typography).some((key) => !typographyKeys.includes(key as typeof typographyKeys[number]))) return null;
  if (typographyKeys.some((key) => typeof typography[key] !== "string" || !(typography[key] in FONT_REGISTRY))) return null;
  const motionKeys = ["auto_rotate_speed_dps", "motion_reduced_default"] as const;
  const motion = normalized.motion;
  if (Object.keys(motion).some((key) => !motionKeys.includes(key as typeof motionKeys[number]))) return null;
  if (typeof motion.auto_rotate_speed_dps !== "number" || typeof motion.motion_reduced_default !== "boolean") return null;
  const assets = normalizeAssets(normalized.assets);
  if (!assets) return null;
  return {
    background: normalized.background as string,
    foreground: normalized.foreground as string,
    primary: normalized.primary as string,
    secondary: normalized.secondary as string,
    accent: normalized.accent as string,
    destructive: normalized.destructive as string,
    radius_base: normalized.radius_base,
    typography: normalized.typography as unknown as TypographyDto,
    motion: normalized.motion as unknown as MotionDto,
    assets,
  };
}

// ---------------------------------------------------------------------------
// CSS generation (derived tokens are produced here and never stored)
// ---------------------------------------------------------------------------

export function cssVarName(key: string): string {
  return `--${key.replace(/_/g, "-")}`;
}

export type CssVariables = Record<string, string>;

const RUNTIME_INK = "oklch(0.13 0.02 240)";
const RUNTIME_WHITE = "oklch(0.96 0.01 90)";
const ACCENT_GLOW = "oklch(0.78 0.11 70 / 0.16)";

const TYPOGRAPHY_STYLE_TABLE = {
  home_hero_h1: { family: "display_family_id", weight: 800, desktop: "166.4px", mobile: "64px", lineHeight: "0.85", letterSpacing: "-0.025em", transform: "none" },
  home_h2: { family: "display_family_id", weight: 700, desktop: "60px", mobile: "32px", lineHeight: "1.25", letterSpacing: "-0.01em", transform: "none" },
  explore_h1: { family: "display_family_id", weight: 700, desktop: "72px", mobile: "40px", lineHeight: "1.00", letterSpacing: "0.12em", transform: "uppercase" },
  explore_tagline: { family: "serif_family_id", weight: 500, desktop: "30px", mobile: "22px", lineHeight: "1.20", letterSpacing: "normal", transform: "italic" },
  story_h1: { family: "display_family_id", weight: 700, desktop: "56px", mobile: "32px", lineHeight: "1.15", letterSpacing: "-0.015em", transform: "none" },
  story_body: { family: "body_family_id", weight: 400, desktop: "18px", mobile: "16px", lineHeight: "1.75", letterSpacing: "normal", transform: "none" },
  body: { family: "body_family_id", weight: 400, desktop: "16px", mobile: "15px", lineHeight: "1.50", letterSpacing: "normal", transform: "none" },
  body_small: { family: "body_family_id", weight: 400, desktop: "14px", mobile: "13px", lineHeight: "1.40", letterSpacing: "normal", transform: "none" },
  header_brand: { family: "display_family_id", weight: 700, desktop: "14px", mobile: "13px", lineHeight: "1.40", letterSpacing: "0.30em", transform: "uppercase" },
  header_nav: { family: "body_family_id", weight: 400, desktop: "14px", mobile: "13px", lineHeight: "1.40", letterSpacing: "normal", transform: "none" },
  header_global_nav: { family: "body_family_id", weight: 400, desktop: "12px", mobile: "11px", lineHeight: "1.33", letterSpacing: "0.20em", transform: "uppercase" },
  search_input_large: { family: "body_family_id", weight: 400, desktop: "18px", mobile: "16px", lineHeight: "1.55", letterSpacing: "normal", transform: "none" },
  hud_meta_caps: { family: "body_family_id", weight: 600, desktop: "12px", mobile: "11px", lineHeight: "1.20", letterSpacing: "0.20em", transform: "uppercase" },
  museum_shelf_title: { family: "serif_family_id", weight: 600, desktop: "24px", mobile: "20px", lineHeight: "1.30", letterSpacing: "normal", transform: "none" },
} as const;

function familyName(id: FontFamilyId): string {
  return FONT_REGISTRY[id].family;
}

function resolveTypography(theme: LovableTheme): RuntimeTheme["typography"] {
  return Object.fromEntries(
    Object.entries(TYPOGRAPHY_STYLE_TABLE).map(([styleId, style]) => {
      const familyId = theme.typography[style.family as keyof TypographyDto];
      const font = FONT_REGISTRY[familyId];
      const italicRequested = style.transform === "italic";
      const italicWeight = `${style.weight} italic`;
      const availableWeights = font.weights as readonly (number | string)[];
      const hasRequestedItalic = italicRequested && availableWeights.includes(italicWeight);
      const numericWeights = availableWeights.filter((weight): weight is number => typeof weight === "number");
      const actualWeight = numericWeights.includes(style.weight)
        ? style.weight
        : numericWeights.reduce((nearest, weight) => Math.abs(weight - style.weight) < Math.abs(nearest - style.weight) ? weight : nearest, numericWeights[0]);
      return [styleId, {
        family: familyName(familyId),
        size: style.desktop,
        mobileSize: style.mobile,
        weight: hasRequestedItalic ? style.weight : actualWeight,
        line_height: style.lineHeight,
        letter_spacing: style.letterSpacing,
        transform: style.transform === "italic" ? "none" : style.transform,
        font_style: hasRequestedItalic ? "italic" : "normal",
      }];
    }),
  ) as RuntimeTheme["typography"];
}

export function resolveTheme(theme: LovableTheme, reducedMotion = theme.motion.motion_reduced_default): RuntimeTheme {
  const mappedColors = Object.fromEntries(STORED_COLOR_KEYS.map((key) => [key, clampOklchToSrgb(theme[key]).value]));
  const storedColors = { ...theme, ...mappedColors };
  const card = offsetColor(storedColors.background, 0.04);
  const muted = offsetColor(storedColors.background, 0.09);
  const primaryForeground = contrastingForeground(storedColors.primary, storedColors.foreground);
  const accentForeground = contrastingForeground(storedColors.accent, storedColors.foreground);
  const colors: Record<string, string> = {
    background: storedColors.background,
    foreground: storedColors.foreground,
    primary: storedColors.primary,
    secondary: storedColors.secondary,
    accent: storedColors.accent,
    destructive: storedColors.destructive,
    primary_foreground: primaryForeground,
    secondary_foreground: storedColors.foreground,
    accent_foreground: accentForeground,
    destructive_foreground: contrastingForeground(storedColors.destructive, WHITE),
    card,
    card_foreground: storedColors.foreground,
    popover: card,
    popover_foreground: storedColors.foreground,
    muted,
    muted_foreground: "oklch(0.72 0.02 240)",
    border: "oklch(1 0 0 / 0.12)",
    input: "oklch(1 0 0 / 0.15)",
    ring: storedColors.primary,
    gold_glow: offsetColor(storedColors.primary, 0.08, -0.03),
    header_solid: (() => {
      const parsed = parseOklch(storedColors.background)!;
      return `oklch(${parsed.l} ${parsed.c} ${parsed.h} / 0.96)`;
    })(),
    museum_warm: ACCENT_GLOW,
    sidebar: card,
    sidebar_foreground: storedColors.foreground,
    sidebar_primary: storedColors.primary,
    sidebar_primary_foreground: primaryForeground,
    sidebar_accent: storedColors.primary,
    sidebar_accent_foreground: primaryForeground,
    sidebar_border: "oklch(1 0 0 / 0.12)",
    sidebar_ring: "oklch(1 0 0 / 0.12)",
  };
  const speed = reducedMotion ? 0 : theme.motion.auto_rotate_speed_dps;
  return {
    colors,
    radius_base: theme.radius_base,
    radius_none: "0px",
    radius_round: "9999px",
    radius_sm: "max(0px, calc(var(--radius) - 2px))",
    radius_md: "var(--radius)",
    radius_lg: "calc(var(--radius) + 2px)",
    radius_xl: "min(8px, calc(var(--radius) + 4px))",
    typography: resolveTypography(theme),
    assets: theme.assets,
    motion: {
      effective_auto_rotate_speed: speed,
      transition_duration_camera: reducedMotion ? 0 : 500,
      transition_easing_camera: reducedMotion ? "linear" : "cubic-bezier(0.2, 0.7, 0.2, 1)",
      hotspot_ping_state: reducedMotion ? "static-ring" : "2.4s ease-out infinite",
      header_transition_duration: reducedMotion ? "0ms" : "400ms ease",
      search_pulse_duration: reducedMotion ? "1ms" : "400ms ease-out",
      drag_yaw_sensitivity: 0.25,
      drag_pitch_sensitivity: 0.15,
      pitch_limit_min: -14,
      pitch_limit_max: 14,
      orbit_nudge_yaw_step: 30,
      orbit_nudge_pitch_step: 5,
      keyboard_nudge_yaw_step: 15,
      keyboard_nudge_pitch_step: 4,
      nav_link_hover_duration: "150ms cubic-bezier(0.4, 0, 0.2, 1)",
      story_hero_zoom_duration: "700ms ease-out",
      portal_peek_dwell_ms: 300,
      portal_peek_fade_ms: 400,
      portal_peek_loop_ms: 4000,
      max_animation_frame_dt: 50,
    },
    viewport: { desktop_horizon_percent: 45, mobile_horizon_percent: 30, culling_buffer_px: 80 },
  };
}

export function themeCssVariables(theme: LovableTheme, reducedMotion = theme.motion.motion_reduced_default): CssVariables {
  const resolved = resolveTheme(theme, reducedMotion);
  const vars: CssVariables = {};
  for (const [key, value] of Object.entries(resolved.colors)) vars[cssVarName(key)] = value;
  vars["--radius"] = resolved.radius_base;
  vars["--radius-none"] = resolved.radius_none;
  vars["--radius-sm"] = resolved.radius_sm;
  vars["--radius-md"] = resolved.radius_md;
  vars["--radius-lg"] = resolved.radius_lg;
  vars["--radius-xl"] = resolved.radius_xl;
  vars["--radius-round"] = resolved.radius_round;
  for (const [styleId, style] of Object.entries(resolved.typography)) {
    const prefix = `--type-${styleId.replace(/_/g, "-")}`;
    vars[`${prefix}-family`] = style.family;
    vars[`${prefix}-size`] = style.size;
    vars[`${prefix}-size-mobile`] = style.mobileSize;
    vars[`${prefix}-weight`] = String(style.weight);
    vars[`${prefix}-line-height`] = style.line_height;
    vars[`${prefix}-letter-spacing`] = style.letter_spacing;
    vars[`${prefix}-transform`] = style.transform;
    vars[`${prefix}-font-style`] = style.font_style;
  }
  vars["--motion-auto-rotate-speed-dps"] = String(resolved.motion.effective_auto_rotate_speed);
  vars["--motion-transition-duration-camera"] = `${resolved.motion.transition_duration_camera}ms`;
  vars["--motion-transition-easing-camera"] = resolved.motion.transition_easing_camera;
  vars["--motion-hotspot-ping-state"] = resolved.motion.hotspot_ping_state;
  vars["--motion-header-transition-duration"] = resolved.motion.header_transition_duration;
  vars["--motion-search-pulse-duration"] = resolved.motion.search_pulse_duration;
  vars["--motion-drag-yaw-sensitivity"] = String(resolved.motion.drag_yaw_sensitivity);
  vars["--motion-drag-pitch-sensitivity"] = String(resolved.motion.drag_pitch_sensitivity);
  vars["--motion-pitch-limit-min"] = String(resolved.motion.pitch_limit_min);
  vars["--motion-pitch-limit-max"] = String(resolved.motion.pitch_limit_max);
  vars["--motion-orbit-nudge-yaw-step"] = String(resolved.motion.orbit_nudge_yaw_step);
  vars["--motion-orbit-nudge-pitch-step"] = String(resolved.motion.orbit_nudge_pitch_step);
  vars["--motion-keyboard-nudge-yaw-step"] = String(resolved.motion.keyboard_nudge_yaw_step);
  vars["--motion-keyboard-nudge-pitch-step"] = String(resolved.motion.keyboard_nudge_pitch_step);
  vars["--motion-nav-link-hover-duration"] = resolved.motion.nav_link_hover_duration;
  vars["--motion-story-hero-zoom-duration"] = resolved.motion.story_hero_zoom_duration;
  vars["--motion-portal-peek-dwell-ms"] = String(resolved.motion.portal_peek_dwell_ms);
  vars["--motion-portal-peek-fade-ms"] = String(resolved.motion.portal_peek_fade_ms);
  vars["--motion-portal-peek-loop-ms"] = String(resolved.motion.portal_peek_loop_ms);
  vars["--motion-max-animation-frame-dt"] = String(resolved.motion.max_animation_frame_dt);
  vars["--viewport-desktop-horizon-percent"] = String(resolved.viewport.desktop_horizon_percent);
  vars["--viewport-mobile-horizon-percent"] = String(resolved.viewport.mobile_horizon_percent);
  vars["--viewport-culling-buffer-px"] = String(resolved.viewport.culling_buffer_px);
  return vars;
}

function declarations(vars: CssVariables): string {
  return Object.entries(vars).map(([name, item]) => `${name}:${item};`).join("");
}

export function themeToCss(theme: LovableTheme, scope = ":root"): string {
  return `${scope}{font-synthesis:none;${declarations(themeCssVariables(theme))}}`;
}
