import {
  FONT_REGISTRY,
  STORED_COLOR_KEYS,
  getThemeContrastFindings,
  isSafeCssValue,
  normalizeLovableTheme,
} from "@/src/lib/lovable-theme";

const MAX_THEME_SIZE = 100_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function firstUnknownKey(
  value: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  path: string,
): string | null {
  const key = Object.keys(value).find((candidate) => !allowed.has(candidate));
  return key ? `${path} contains unsupported key "${key}".` : null;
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
  if (serialized.length > MAX_THEME_SIZE) return "Theme exceeds the 100 KB size limit.";

  const allowedRootKeys = new Set([
    ...STORED_COLOR_KEYS,
    "radius_base",
    "typography",
    "motion",
    "assets",
  ]);
  const unknown = firstUnknownKey(value, allowedRootKeys, "Theme");
  if (unknown) return unknown;

  for (const key of STORED_COLOR_KEYS) {
    const color = value[key];
    if (typeof color !== "string") return `${key} must be a decimal OKLCH string.`;
    const match = color.match(/^oklch\(\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)(?:\s*\/\s*(-?\d+(?:\.\d+)?))?\s*\)$/);
    if (!match) return `${key} must use canonical decimal OKLCH notation.`;
    const lightness = Number(match[1]);
    const chroma = Number(match[2]);
    const hue = Number(match[3]);
    const alpha = match[4] === undefined ? 1 : Number(match[4]);
    if (![lightness, chroma, hue, alpha].every(Number.isFinite)) return `${key} channels must be finite.`;
    if (lightness < 0 || lightness > 1) return `${key} lightness must be between 0 and 1.`;
    if (chroma < 0) return `${key} chroma must not be negative.`;
    if (hue < 0 || hue > 360) return `${key} hue must be between 0 and 360.`;
    if (alpha < 0 || alpha > 1) return `${key} alpha must be between 0 and 1.`;
  }

  const radiusError = validateRadius(value.radius_base);
  if (radiusError) return radiusError;
  if (!isRecord(value.typography)) return "typography must be an object.";
  const typographyKeys = new Set(["display_family_id", "body_family_id", "serif_family_id"]);
  const unknownTypography = firstUnknownKey(value.typography, typographyKeys, "typography");
  if (unknownTypography) return unknownTypography;
  for (const [field, role] of [["display_family_id", "display"], ["body_family_id", "body"], ["serif_family_id", "serif"]] as const) {
    const familyId = value.typography[field];
    if (typeof familyId !== "string" || !(familyId in FONT_REGISTRY)) return `typography.${field} must reference an approved font registry ID.`;
    if (FONT_REGISTRY[familyId as keyof typeof FONT_REGISTRY].role !== role) return `typography.${field} must reference a ${role} font family.`;
  }

  if (!isRecord(value.motion)) return "motion must be an object.";
  const motionKeys = new Set(["auto_rotate_speed_dps", "motion_reduced_default"]);
  const unknownMotion = firstUnknownKey(value.motion, motionKeys, "motion");
  if (unknownMotion) return unknownMotion;
  const speed = value.motion.auto_rotate_speed_dps;
  if (typeof speed !== "number" || !Number.isFinite(speed) || speed < 0 || speed > 6) return "motion.auto_rotate_speed_dps must be between 0 and 6.";
  if (typeof value.motion.motion_reduced_default !== "boolean") return "motion.motion_reduced_default must be a boolean.";

  if (!isRecord(value.assets)) return "assets must be an object.";
  const assetKeys = new Set(["city_logo_asset_url", "city_crest_asset_url", "codex_logo_url", "favicon_asset_url"]);
  const unknownAsset = firstUnknownKey(value.assets, assetKeys, "assets");
  if (unknownAsset) return unknownAsset;
  for (const [key, asset] of Object.entries(value.assets)) {
    if (asset === null) continue;
    if (typeof asset !== "string") return `assets.${key} must be an HTTPS URL or null.`;
    try {
      if (new URL(asset).protocol !== "https:") return `assets.${key} must use HTTPS.`;
    } catch {
      return `assets.${key} must be an HTTPS URL or null.`;
    }
  }

  const normalized = normalizeLovableTheme(value);
  if (!normalized) return "Theme does not match the canonical Theme DTO.";
  const hardContrastFailure = getThemeContrastFindings(normalized).find((finding) => finding.ratio < 3);
  if (hardContrastFailure) return `${hardContrastFailure.label} contrast ${hardContrastFailure.ratio.toFixed(2)}:1 is below 3:1.`;
  return null;
}

export function validateThemeForPublish(value: unknown): string | null {
  const structuralError = validateTheme(value);
  if (structuralError) return structuralError;
  const normalized = normalizeLovableTheme(value);
  if (!normalized) return "Theme does not match the canonical Theme DTO.";
  const publishFailure = getThemeContrastFindings(normalized).find((finding) => finding.ratio < finding.publishMinimum);
  if (!publishFailure) return null;
  return `${publishFailure.label} contrast ${publishFailure.ratio.toFixed(2)}:1 is below the publish minimum ${publishFailure.publishMinimum}:1.`;
}
