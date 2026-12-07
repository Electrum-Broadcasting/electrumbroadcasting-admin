import {
  COLOR_TOKENS,
  FONT_FAMILY_KEYS,
  HIDDEN_RADIUS_KEYS,
  MOTION_NUMBER_KEYS,
  MOTION_TEXT_KEYS,
  RADIUS_BASE_KEY,
  SHADOW_DEFAULTS,
  TYPE_STYLE_KEYS,
  TYPE_STYLE_OPTIONAL_FIELDS,
  TYPE_STYLE_REQUIRED_FIELDS,
  isSafeCssValue,
  normalizeLovableTheme,
} from "@/src/lib/lovable-theme";

const MAX_THEME_SIZE = 100_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

const COLOR_KEYS = new Set(COLOR_TOKENS.map(({ key }) => key));
const ROOT_KEYS = new Set([
  ...COLOR_KEYS,
  RADIUS_BASE_KEY,
  ...HIDDEN_RADIUS_KEYS,
  ...Object.keys(SHADOW_DEFAULTS),
  "typography",
  "motion",
  "iconography",
  "crest_asset_url",
  "favicon_asset_url",
  "dark",
]);

function firstUnknownKey(
  value: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  path: string,
): string | null {
  const key = Object.keys(value).find((candidate) => !allowed.has(candidate));
  return key ? `${path} contains unsupported key "${key}".` : null;
}

function validateColor(value: unknown, path: string): string | null {
  if (typeof value !== "string") return `${path} must be an OKLCH color string.`;
  const match = value.match(
    /^oklch\(\s*(\d*\.?\d+)%\s+(\d*\.?\d+)\s+(\d*\.?\d+)(?:deg)?(?:\s*\/\s*(\d*\.?\d+)(%)?)?\s*\)$/i,
  );
  if (!match) return `${path} must use percentage-lightness OKLCH notation.`;

  const [, lightnessValue, chromaValue, hueValue, alphaValue, alphaPercent] = match;
  const lightness = Number(lightnessValue);
  const chroma = Number(chromaValue);
  const hue = Number(hueValue);
  const alpha = alphaValue === undefined ? null : Number(alphaValue);
  if (lightness < 0 || lightness > 100) return `${path} lightness must be between 0% and 100%.`;
  if (chroma < 0 || chroma > 0.4) return `${path} chroma must be between 0 and 0.4.`;
  if (hue < 0 || hue > 360) return `${path} hue must be between 0 and 360.`;
  if (alpha !== null && (alpha < 0 || alpha > (alphaPercent ? 100 : 1))) {
    return `${path} alpha is outside the supported range.`;
  }
  return null;
}

function validateTypography(value: unknown): string | null {
  if (!isRecord(value)) return "typography must be an object.";
  const allowed = new Set(["families", "loaded_weights", ...TYPE_STYLE_KEYS]);
  const unknown = firstUnknownKey(value, allowed, "typography");
  if (unknown) return unknown;

  if (!isRecord(value.families)) return "typography.families must be an object.";
  const familyKeys = new Set<string>(FONT_FAMILY_KEYS);
  const unknownFamily = firstUnknownKey(value.families, familyKeys, "typography.families");
  if (unknownFamily) return unknownFamily;

  if (!isRecord(value.loaded_weights)) return "typography.loaded_weights must be an object.";
  for (const [family, weights] of Object.entries(value.loaded_weights)) {
    if (
      !/^[a-zA-Z0-9 ,.'"-]+$/.test(family) ||
      !Array.isArray(weights) ||
      !weights.every((weight) =>
        typeof weight === "number"
          ? Number.isFinite(weight)
          : typeof weight === "string" && weight.length <= 100,
      )
    ) {
      return `typography.loaded_weights.${family} has an invalid value.`;
    }
  }

  for (const key of TYPE_STYLE_KEYS) {
    const style = value[key];
    if (!isRecord(style)) return `typography.${key} must be an object.`;
    const allowedFields = new Set<string>([
      ...TYPE_STYLE_REQUIRED_FIELDS,
      ...TYPE_STYLE_OPTIONAL_FIELDS,
    ]);
    const unknownField = firstUnknownKey(style, allowedFields, `typography.${key}`);
    if (unknownField) return unknownField;
  }

  return null;
}

function validateMotion(value: unknown): string | null {
  if (!isRecord(value)) return "motion must be an object.";
  const allowed = new Set<string>([...MOTION_TEXT_KEYS, ...MOTION_NUMBER_KEYS]);
  const unknown = firstUnknownKey(value, allowed, "motion");
  if (unknown) return unknown;
  return null;
}

function validateDark(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (!isRecord(value)) return "dark must be an object.";
  const unknown = firstUnknownKey(value, COLOR_KEYS, "dark");
  if (unknown) return unknown;
  for (const [key, color] of Object.entries(value)) {
    const error = validateColor(color, `dark.${key}`);
    if (error) return error;
  }
  return null;
}

function validateRadius(value: unknown): string | null {
  if (typeof value !== "string" || !isSafeCssValue(value)) {
    return "radius_base must be a safe CSS length.";
  }
  const match = value.match(/^(0|(?:\d*\.?\d+))(px|rem)$/);
  if (!match) return "radius_base must use px or rem units.";
  const amount = Number(match[1]);
  const maximum = match[2] === "rem" ? 0.5 : 8;
  if (amount < 0 || amount > maximum) {
    return `radius_base must not exceed ${maximum}${match[2]}.`;
  }
  return null;
}

export function validateTheme(value: unknown): string | null {
  if (!isRecord(value)) return "Theme must be a JSON object.";

  let serialized: string;
  try {
    serialized = JSON.stringify(value);
  } catch {
    return "Theme must be valid JSON.";
  }
  if (serialized.length > MAX_THEME_SIZE) {
    return "Theme exceeds the 100 KB size limit.";
  }

  const unknown = firstUnknownKey(value, ROOT_KEYS, "Theme");
  if (unknown) return unknown;

  for (const token of COLOR_TOKENS) {
    const error = validateColor(value[token.key], token.key);
    if (error) return error;
  }

  const radiusError = validateRadius(value[RADIUS_BASE_KEY]);
  if (radiusError) return radiusError;

  for (const key of HIDDEN_RADIUS_KEYS) {
    if (!isSafeCssValue(value[key])) return `${key} must be a safe CSS length.`;
  }

  for (const key of Object.keys(SHADOW_DEFAULTS)) {
    const shadow = value[key];
    if (shadow !== undefined && shadow !== null && !isSafeCssValue(shadow)) {
      return `${key} must be a safe CSS value.`;
    }
  }

  const typographyError = validateTypography(value.typography);
  if (typographyError) return typographyError;

  const motionError = validateMotion(value.motion);
  if (motionError) return motionError;

  const darkError = validateDark(value.dark);
  if (darkError) return darkError;

  for (const key of ["iconography", "crest_asset_url", "favicon_asset_url"]) {
    const item = value[key];
    if (item !== undefined && item !== null &&
        (typeof item !== "string" || item.length > 2_000)) {
      return `${key} must be a string or null.`;
    }
  }

  return normalizeLovableTheme(value)
    ? null
    : "Theme does not match the canonical Lovable Theme contract.";
}
