export type SlideKind = "post" | "schedule" | "media" | "donation";

export const SLIDE_KINDS: {
  type: SlideKind;
  label: string;
  tab: "content" | "schedule" | "media" | "donation";
}[] = [
  { type: "post", label: "Post", tab: "content" },
  { type: "schedule", label: "Schedule", tab: "schedule" },
  { type: "media", label: "Media", tab: "media" },
  { type: "donation", label: "Donation", tab: "donation" },
];

export const SLIDE_DURATION_MODE_KEY = "slide_duration_mode";
export const SLIDE_DURATION_MS_KEY = "slide_duration_ms";

export function cleanStr(v: unknown) {
  return String(v ?? "").trim();
}

export function makeEmptyFields() {
  const init: Record<string, string> = {};
  for (let i = 1; i <= 10; i++) {
    init[`title_${i}`] = "";
    init[`description_${i}`] = "";
  }
  return init;
}

export function getOrderValue(fields?: Record<string, string>) {
  const raw = fields?.["display_order"];
  const n = raw !== undefined ? Number(raw) : NaN;
  return Number.isFinite(n) ? n : Number.MAX_SAFE_INTEGER;
}

export function computeMaxFilledBlock(fields?: Record<string, string>) {
  let max = 1;
  for (let i = 1; i <= 10; i++) {
    const t = (fields?.[`title_${i}`] || "").trim();
    const d = (fields?.[`description_${i}`] || "").trim();
    if (t || d) max = i;
  }
  return max;
}

export function getPostSlideDurationConfig(
  fields?: Record<string, string>,
  globalSlideDurationMs = 8000,
): {
  mode: "global" | "custom";
  customMs: number;
  effectiveMs: number;
} {
  const safeGlobal = Math.max(500, Number(globalSlideDurationMs || 8000) || 8000);
  const mode = fields?.[SLIDE_DURATION_MODE_KEY] === "custom" ? "custom" : "global";
  const rawCustom = Number(fields?.[SLIDE_DURATION_MS_KEY]);
  const customMs =
    Number.isFinite(rawCustom) && rawCustom >= 500
      ? Math.round(rawCustom)
      : safeGlobal;

  return {
    mode,
    customMs,
    effectiveMs: mode === "custom" ? customMs : safeGlobal,
  };
}

export function getFullscreenFieldKeys(type: SlideKind) {
  return {
    enabledKey: `fullscreen_${type}_enabled`,
    durationModeKey: `fullscreen_${type}_duration_mode`,
    durationMsKey: `fullscreen_${type}_duration_ms`,
  };
}

export function getSlideFullscreenConfig(
  fields: Record<string, string> | undefined,
  type: SlideKind,
): {
  enabled: boolean;
  durationMode: "duration" | "always";
  durationMs: number;
} {
  const { enabledKey, durationModeKey, durationMsKey } =
    getFullscreenFieldKeys(type);
  const enabled = fields?.[enabledKey] === "true";
  const durationMode =
    fields?.[durationModeKey] === "always" ? "always" : "duration";
  const rawDuration = Number(fields?.[durationMsKey]);
  const durationMs =
    Number.isFinite(rawDuration) && rawDuration >= 500
      ? Math.round(rawDuration)
      : 10000;

  return {
    enabled,
    durationMode,
    durationMs,
  };
}
