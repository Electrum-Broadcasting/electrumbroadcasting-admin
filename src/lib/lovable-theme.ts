// Lovable theme catalog: the single source of truth for the public theme shape.
// Keep this file byte-identical in electrumbroadcasting-city (src/lib) and
// electrumbroadcasting-admin (lib). Validation, CSS generation, seed data and
// admin form fields are all derived from the tables below.

export type ColorGroup = "semantic" | "neutral" | "utility" | "charts" | "sidebar";

export const COLOR_GROUP_LABELS: Record<ColorGroup, string> = {
  semantic: "Semantic colors",
  neutral: "Neutral palette",
  utility: "Utility",
  charts: "Chart colors",
  sidebar: "Sidebar",
};

export const COLOR_TOKENS = [
  { key: "background", group: "semantic", label: "Background", value: "oklch(13% .02 240)" },
  { key: "foreground", group: "semantic", label: "Foreground", value: "oklch(96% .01 90)" },
  { key: "primary", group: "semantic", label: "Primary", value: "oklch(82% .13 85)" },
  { key: "primary_foreground", group: "semantic", label: "Primary foreground", value: "oklch(15% .02 240)" },
  { key: "secondary", group: "semantic", label: "Secondary", value: "oklch(22% .02 240)" },
  { key: "secondary_foreground", group: "semantic", label: "Secondary foreground", value: "oklch(96% .01 90)" },
  { key: "accent", group: "semantic", label: "Accent", value: "oklch(82% .13 85)" },
  { key: "accent_foreground", group: "semantic", label: "Accent foreground", value: "oklch(15% .02 240)" },
  { key: "destructive", group: "semantic", label: "Destructive", value: "oklch(60% .2 27)" },
  { key: "destructive_foreground", group: "semantic", label: "Destructive foreground", value: "oklch(98% 0 0)" },

  { key: "ink", group: "neutral", label: "Ink", value: "oklch(13% .02 240)" },
  { key: "card", group: "neutral", label: "Card", value: "oklch(17% .02 240)" },
  { key: "card_foreground", group: "neutral", label: "Card foreground", value: "oklch(96% .01 90)" },
  { key: "popover", group: "neutral", label: "Popover", value: "oklch(17% .02 240)" },
  { key: "popover_foreground", group: "neutral", label: "Popover foreground", value: "oklch(96% .01 90)" },
  { key: "muted", group: "neutral", label: "Muted", value: "oklch(22% .02 240)" },
  { key: "muted_foreground", group: "neutral", label: "Muted foreground", value: "oklch(72% .02 240)" },
  { key: "gold", group: "neutral", label: "Gold", value: "oklch(82% .13 85)" },
  { key: "gold_glow", group: "neutral", label: "Gold glow", value: "oklch(90% .1 90)" },
  { key: "header_solid", group: "neutral", label: "Header solid", value: "oklch(9% .005 250 / .96)" },
  { key: "museum_warm", group: "neutral", label: "Museum warm", value: "oklch(78% .11 70 / .16)" },

  { key: "border", group: "utility", label: "Border", value: "oklch(100% 0 0 / .12)" },
  { key: "input", group: "utility", label: "Input", value: "oklch(100% 0 0 / .15)" },
  { key: "ring", group: "utility", label: "Ring", value: "oklch(82% .13 85)" },

  { key: "chart_1", group: "charts", label: "Chart 1", value: "oklch(82% .13 85)" },
  { key: "chart_2", group: "charts", label: "Chart 2", value: "oklch(60% .1 200)" },
  { key: "chart_3", group: "charts", label: "Chart 3", value: "oklch(50% .05 240)" },
  { key: "chart_4", group: "charts", label: "Chart 4", value: "oklch(70% .1 60)" },
  { key: "chart_5", group: "charts", label: "Chart 5", value: "oklch(60% .1 30)" },

  { key: "sidebar", group: "sidebar", label: "Sidebar", value: "oklch(17% .02 240)" },
  { key: "sidebar_foreground", group: "sidebar", label: "Sidebar foreground", value: "oklch(96% .01 90)" },
  { key: "sidebar_primary", group: "sidebar", label: "Sidebar primary", value: "oklch(82% .13 85)" },
  { key: "sidebar_primary_foreground", group: "sidebar", label: "Sidebar primary foreground", value: "oklch(15% .02 240)" },
  { key: "sidebar_accent", group: "sidebar", label: "Sidebar accent", value: "oklch(22% .02 240)" },
  { key: "sidebar_accent_foreground", group: "sidebar", label: "Sidebar accent foreground", value: "oklch(96% .01 90)" },
  { key: "sidebar_border", group: "sidebar", label: "Sidebar border", value: "oklch(100% 0 0 / .12)" },
  { key: "sidebar_ring", group: "sidebar", label: "Sidebar ring", value: "oklch(82% .13 85)" },
] as const;

export type ColorKey = (typeof COLOR_TOKENS)[number]["key"];

// radius_base is the only radius edited in the admin UI; the other radii are
// derived (radius-sm … radius-4xl) or implementation details (round, search input).
export const RADIUS_BASE_KEY = "radius_base";
export const HIDDEN_RADIUS_KEYS = ["radius_round", "radius_search_input"] as const;
export const RADIUS_DEFAULTS = {
  radius_base: ".25rem",
  radius_round: "9999px",
  radius_search_input: "2px",
} as const;

export const SHADOW_DEFAULTS = {
  shadow_museum_tile: "0 24px 48px -28px oklch(0% 0 0 / .85)",
  shadow_search_input: "none",
} as const;
export type ShadowKey = keyof typeof SHADOW_DEFAULTS;

export const FONT_FAMILY_KEYS = ["display", "body", "serif"] as const;
export type FontFamilyKey = (typeof FONT_FAMILY_KEYS)[number];

export const TYPE_STYLE_KEYS = [
  "body",
  "home_hero_h1_1280",
  "home_h2",
  "explore_h1",
  "explore_tagline",
  "header_brand",
  "header_nav",
  "header_global_nav",
  "search_input_large",
] as const;
export type TypeStyleKey = (typeof TYPE_STYLE_KEYS)[number];

export interface TypeStyle {
  family: string;
  size: string;
  weight: number;
  line_height: string;
  letter_spacing?: string;
  transform?: string;
  padding?: string;
}

export const TYPE_STYLE_REQUIRED_FIELDS = ["family", "size", "weight", "line_height"] as const;
export const TYPE_STYLE_OPTIONAL_FIELDS = ["letter_spacing", "transform", "padding"] as const;

export interface LovableTypography {
  families: Record<FontFamilyKey, string>;
  loaded_weights: Record<string, Array<number | string>>;
  body: TypeStyle;
  home_hero_h1_1280: TypeStyle;
  home_h2: TypeStyle;
  explore_h1: TypeStyle;
  explore_tagline: TypeStyle;
  header_brand: TypeStyle;
  header_nav: TypeStyle;
  header_global_nav: TypeStyle;
  search_input_large: TypeStyle;
}

export const MOTION_TEXT_KEYS = [
  "header_background",
  "nav_link_hover",
  "hotspot_ping",
  "search_pulse",
  "story_image_hover",
  "reduced_motion",
] as const;
export const MOTION_NUMBER_KEYS = [
  "panorama_auto_rotate_deg_per_sec",
  "panorama_pitch_limit_deg",
] as const;
export type MotionTextKey = (typeof MOTION_TEXT_KEYS)[number];
export type MotionNumberKey = (typeof MOTION_NUMBER_KEYS)[number];
export type LovableMotion = Record<MotionTextKey, string> & Record<MotionNumberKey, number>;

export type LovableColors = Record<ColorKey, string>;

export type LovableTheme = LovableColors & {
  radius_base: string;
  radius_round: string;
  radius_search_input: string;
  shadow_museum_tile?: string;
  shadow_search_input?: string;
  typography: LovableTypography;
  motion: LovableMotion;
  iconography: string | null;
  crest_asset_url: string | null;
  favicon_asset_url: string | null;
  dark: Partial<LovableColors>;
};

export const DEFAULT_TYPOGRAPHY: LovableTypography = {
  families: {
    display: "Syne, sans-serif",
    body: "Manrope, sans-serif",
    serif: "\"Cormorant Garamond\", Georgia, serif",
  },
  loaded_weights: {
    Syne: [500, 700, 800],
    Manrope: [300, 400, 600],
    "Cormorant Garamond": ["500", "600", "500 italic"],
  },
  body: { family: "Manrope", size: "16px", weight: 400, line_height: "24px", letter_spacing: "normal" },
  home_hero_h1_1280: { family: "Syne", size: "166.4px", weight: 800, line_height: "141.44px", letter_spacing: "-4.16px" },
  home_h2: { family: "Syne", size: "60px", weight: 700, line_height: "75px" },
  explore_h1: { family: "Syne", size: "72px", weight: 700, line_height: "72px", letter_spacing: "8.64px", transform: "uppercase" },
  explore_tagline: { family: "Cormorant Garamond", size: "30px", weight: 400, line_height: "36px" },
  header_brand: { family: "Syne", size: "14px", weight: 700, line_height: "20px", letter_spacing: "4.2px", transform: "uppercase" },
  header_nav: { family: "Manrope", size: "14px", weight: 400, line_height: "20px" },
  header_global_nav: { family: "Manrope", size: "12px", weight: 400, line_height: "16px", letter_spacing: "2.4px", transform: "uppercase" },
  search_input_large: { family: "Manrope", size: "18px", weight: 400, line_height: "28px", padding: "4px 96px 4px 44px" },
};

export const DEFAULT_MOTION: LovableMotion = {
  header_background: "background-color 0.4s, border-color 0.4s",
  nav_link_hover: "color 0.15s cubic-bezier(0.4, 0, 0.2, 1)",
  hotspot_ping: "ping-ring 2.4s ease-out infinite (scale 1 to 2.6, opacity .7 to 0)",
  search_pulse: "search-pulse 400ms ease-out 1",
  panorama_auto_rotate_deg_per_sec: 3,
  panorama_pitch_limit_deg: 14,
  story_image_hover: "scale-105, duration 700ms",
  reduced_motion: "ping disabled, header transition none, search pulse 1ms, smooth scroll off, auto-rotate disabled",
};

function buildDefaultTheme(): LovableTheme {
  const colors = Object.fromEntries(COLOR_TOKENS.map((token) => [token.key, token.value])) as LovableColors;
  return {
    ...colors,
    ...RADIUS_DEFAULTS,
    ...SHADOW_DEFAULTS,
    typography: structuredClone(DEFAULT_TYPOGRAPHY),
    motion: { ...DEFAULT_MOTION },
    iconography: null,
    crest_asset_url: null,
    favicon_asset_url: null,
    dark: {},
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

const OKLCH_PATTERN = /^oklch\(\s*[\d.]+%?\s+[\d.]+%?\s+[\d.]+(?:deg)?\s*(?:\/\s*[\d.]+%?\s*)?\)$/i;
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

function normalizeTypeStyle(value: unknown): TypeStyle | null {
  if (!isRecord(value)) return null;
  const { family, size, weight, line_height } = value;
  if (!isSafeCssValue(family) || !isSafeCssValue(size) || !isSafeCssValue(line_height)) return null;
  if (typeof weight !== "number" || !Number.isFinite(weight)) return null;
  const style: TypeStyle = { family, size, weight, line_height };
  for (const field of TYPE_STYLE_OPTIONAL_FIELDS) {
    const optional = value[field];
    if (optional === undefined || optional === null) continue;
    if (!isSafeCssValue(optional)) return null;
    style[field] = optional;
  }
  return style;
}

function normalizeTypography(value: unknown): LovableTypography | null {
  if (!isRecord(value) || !isRecord(value.families) || !isRecord(value.loaded_weights)) return null;
  const families = {} as Record<FontFamilyKey, string>;
  for (const key of FONT_FAMILY_KEYS) {
    const family = value.families[key];
    if (!isSafeCssValue(family)) return null;
    families[key] = family;
  }
  const loadedWeights: LovableTypography["loaded_weights"] = {};
  for (const [family, weights] of Object.entries(value.loaded_weights)) {
    if (!Array.isArray(weights) || !weights.every((weight) => typeof weight === "number" || typeof weight === "string")) {
      return null;
    }
    loadedWeights[family] = weights as Array<number | string>;
  }
  const styles = {} as Record<TypeStyleKey, TypeStyle>;
  for (const key of TYPE_STYLE_KEYS) {
    const style = normalizeTypeStyle(value[key]);
    if (!style) return null;
    styles[key] = style;
  }
  return { families, loaded_weights: loadedWeights, ...styles };
}

function normalizeMotion(value: unknown): LovableMotion | null {
  if (!isRecord(value)) return null;
  const motion = {} as LovableMotion;
  for (const key of MOTION_TEXT_KEYS) {
    const item = value[key];
    if (!isSafeCssValue(item)) return null;
    motion[key] = item;
  }
  for (const key of MOTION_NUMBER_KEYS) {
    const item = value[key];
    if (typeof item !== "number" || !Number.isFinite(item)) return null;
    motion[key] = item;
  }
  return motion;
}

function normalizeDark(value: unknown): Partial<LovableColors> | null {
  if (value === undefined || value === null) return {};
  if (!isRecord(value)) return null;
  const dark: Partial<LovableColors> = {};
  for (const token of COLOR_TOKENS) {
    const item = value[token.key];
    if (item === undefined) continue;
    if (!isOklchColor(item)) return null;
    dark[token.key] = item;
  }
  return dark;
}

function optionalText(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return null;
  return typeof value === "string" && value.length <= 2000 ? value : undefined;
}

// Returns a theme containing only known keys, or null when a required Lovable
// token group is missing or malformed (including Workspace-shaped themes).
export function normalizeLovableTheme(value: unknown): LovableTheme | null {
  if (!isRecord(value)) return null;

  const colors = {} as LovableColors;
  for (const token of COLOR_TOKENS) {
    const item = value[token.key];
    if (!isOklchColor(item)) return null;
    colors[token.key] = item;
  }

  for (const key of [RADIUS_BASE_KEY, ...HIDDEN_RADIUS_KEYS]) {
    if (!isSafeCssValue(value[key])) return null;
  }

  const typography = normalizeTypography(value.typography);
  const motion = normalizeMotion(value.motion);
  const dark = normalizeDark(value.dark);
  const iconography = optionalText(value.iconography);
  const crest = optionalText(value.crest_asset_url);
  const favicon = optionalText(value.favicon_asset_url);
  if (!typography || !motion || !dark || iconography === undefined || crest === undefined || favicon === undefined) {
    return null;
  }

  const theme: LovableTheme = {
    ...colors,
    radius_base: value.radius_base as string,
    radius_round: value.radius_round as string,
    radius_search_input: value.radius_search_input as string,
    typography,
    motion,
    iconography,
    crest_asset_url: crest,
    favicon_asset_url: favicon,
    dark,
  };
  for (const key of Object.keys(SHADOW_DEFAULTS) as ShadowKey[]) {
    const shadow = value[key];
    if (shadow === undefined || shadow === null) continue;
    if (!isSafeCssValue(shadow)) return null;
    theme[key] = shadow;
  }
  return theme;
}

// ---------------------------------------------------------------------------
// CSS generation (derived tokens are produced here and never stored)
// ---------------------------------------------------------------------------

export function cssVarName(key: string): string {
  return `--${key.replace(/_/g, "-")}`;
}

// Offsets from the pasted Lovable `@theme inline` block.
const DERIVED_RADII = [
  ["sm", "calc(var(--radius) - 4px)"],
  ["md", "calc(var(--radius) - 2px)"],
  ["lg", "var(--radius)"],
  ["xl", "calc(var(--radius) + 4px)"],
  ["2xl", "calc(var(--radius) + 8px)"],
  ["3xl", "calc(var(--radius) + 12px)"],
  ["4xl", "calc(var(--radius) + 16px)"],
] as const;

export type CssVariables = Record<string, string>;

function colorAliases(): CssVariables {
  const aliases: CssVariables = {};
  for (const token of COLOR_TOKENS) {
    const name = cssVarName(token.key);
    aliases[`--color-${name.slice(2)}`] = `var(${name})`;
  }
  aliases["--color-ring-offset-background"] = "var(--background)";
  return aliases;
}

export function themeCssVariables(theme: LovableTheme): CssVariables {
  const vars: CssVariables = {};

  for (const token of COLOR_TOKENS) vars[cssVarName(token.key)] = theme[token.key];

  vars["--radius"] = theme.radius_base;
  vars["--radius-base"] = theme.radius_base;
  vars["--radius-round"] = theme.radius_round;
  vars["--radius-search-input"] = theme.radius_search_input;
  for (const [name, expression] of DERIVED_RADII) vars[`--radius-${name}`] = expression;

  for (const key of Object.keys(SHADOW_DEFAULTS) as ShadowKey[]) {
    const shadow = theme[key];
    if (shadow) vars[cssVarName(key)] = shadow;
  }

  const { typography } = theme;
  for (const key of FONT_FAMILY_KEYS) {
    const name = key === "body" ? "sans" : key;
    vars[`--font-${name}`] = typography.families[key];
  }
  for (const key of TYPE_STYLE_KEYS) {
    const style = typography[key];
    for (const [field, item] of Object.entries(style)) {
      if (item === undefined) continue;
      vars[`--type-${key.replace(/_/g, "-")}-${field.replace(/_/g, "-")}`] = String(item);
    }
  }

  for (const [key, item] of Object.entries(theme.motion)) {
    vars[`--motion-${key.replace(/_/g, "-")}`] = String(item);
  }

  return { ...vars, ...colorAliases() };
}

export function darkCssVariables(theme: LovableTheme): CssVariables {
  const vars: CssVariables = {};
  for (const token of COLOR_TOKENS) {
    const item = theme.dark[token.key];
    if (item) vars[cssVarName(token.key)] = item;
  }
  return vars;
}

function declarations(vars: CssVariables): string {
  return Object.entries(vars).map(([name, item]) => `${name}:${item};`).join("");
}

// Light tokens apply to `scope`; dark overrides apply only when `.dark` is
// present and overrides exist. Aliases re-resolve on the same element.
export function themeToCss(theme: LovableTheme, scope = ".city-theme-scope"): string {
  let css = `${scope}{${declarations(themeCssVariables(theme))}}`;
  const dark = darkCssVariables(theme);
  if (Object.keys(dark).length > 0) {
    css += `${scope}.dark,.dark ${scope}{${declarations(dark)}}`;
  }
  return css;
}

export function hasDarkOverrides(theme: LovableTheme | null | undefined): boolean {
  return !!theme && Object.keys(theme.dark ?? {}).length > 0;
}
