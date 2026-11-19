"use client";

import {
  SLIDE_DURATION_MODE_KEY,
  SLIDE_DURATION_MS_KEY,
  getPostSlideDurationConfig,
} from "../_lib/helpers";

type Fields = Record<string, string>;

export function PostLayoutEditor({
  fields,
  setFields,
  disabled,
  globalSlideDurationMs = 8000,
  idPrefix = "layout",
}: {
  fields: Fields;
  setFields: React.Dispatch<React.SetStateAction<Fields>>;
  disabled: boolean;
  globalSlideDurationMs?: number;
  idPrefix?: string;
}) {
  const safeGlobal = Math.max(500, Number(globalSlideDurationMs || 8000) || 8000);
  const durationCfg = getPostSlideDurationConfig(fields, safeGlobal);
  const rawSlideDurationInput =
    fields[SLIDE_DURATION_MS_KEY] ?? String(durationCfg.customMs);

  return (
    <div className="grid gap-3">
      <div className="rounded-2xl border border-zinc-200 bg-white p-4">
        <div className="text-sm font-semibold text-zinc-900">Layout</div>
        <div className="mt-1 text-xs text-zinc-500">
          Pengaturan global untuk card ini.
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="grid gap-2">
            <label className="text-sm font-medium text-zinc-800">
              Display Order
            </label>
            <input
              type="number"
              inputMode="numeric"
              disabled={disabled}
              value={fields["display_order"] || ""}
              onChange={(e) =>
                setFields((prev) => ({
                  ...prev,
                  display_order: e.target.value,
                }))
              }
              className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400 disabled:opacity-60"
              placeholder="mis. 1000"
            />
            <div className="text-xs text-zinc-500">
              Semakin kecil semakin atas.
            </div>
          </div>

          <label className="flex items-center gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-700">
            <input
              type="checkbox"
              checked={fields["layout_full_span"] === "true"}
              disabled={disabled}
              onChange={(e) =>
                setFields((prev) => ({
                  ...prev,
                  layout_full_span: String(e.target.checked),
                }))
              }
              className="h-4 w-4 rounded border-zinc-300"
            />
            Full width card (span 2 columns)
          </label>
        </div>
      </div>

      {/* SLIDE DURATION PER POST */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-4">
        <div className="text-sm font-semibold text-zinc-900">
          Slide Duration
        </div>
        <div className="mt-1 text-xs text-zinc-500">
          Tentukan durasi tampil slide untuk post ini atau ikuti pengaturan
          global (<span className="font-mono">{safeGlobal} ms</span>).
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-800">
            <input
              type="radio"
              name={`${idPrefix}-slide-duration-mode`}
              checked={durationCfg.mode === "global"}
              disabled={disabled}
              onChange={() =>
                setFields((prev) => ({
                  ...prev,
                  [SLIDE_DURATION_MODE_KEY]: "global",
                }))
              }
              className="h-4 w-4"
            />
            <span>Ikuti Global ({safeGlobal} ms)</span>
          </label>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-800">
            <input
              type="radio"
              name={`${idPrefix}-slide-duration-mode`}
              checked={durationCfg.mode === "custom"}
              disabled={disabled}
              onChange={() =>
                setFields((prev) => ({
                  ...prev,
                  [SLIDE_DURATION_MODE_KEY]: "custom",
                  [SLIDE_DURATION_MS_KEY]:
                    prev[SLIDE_DURATION_MS_KEY] || String(safeGlobal),
                }))
              }
              className="h-4 w-4"
            />
            <span>Custom (ms)</span>
          </label>
        </div>

        {durationCfg.mode === "custom" ? (
          <div className="mt-3 grid gap-1.5">
            <label className="text-xs font-medium text-zinc-700">
              Custom Slide Duration (milliseconds)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={500}
              step={100}
              disabled={disabled}
              value={rawSlideDurationInput}
              onChange={(e) =>
                setFields((prev) => ({
                  ...prev,
                  [SLIDE_DURATION_MS_KEY]: e.target.value,
                }))
              }
              onBlur={() => {
                const n = Number(fields[SLIDE_DURATION_MS_KEY]);
                const safe =
                  Number.isFinite(n) && n >= 500 ? Math.round(n) : safeGlobal;
                setFields((prev) => ({
                  ...prev,
                  [SLIDE_DURATION_MS_KEY]: String(safe),
                }));
              }}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400 disabled:opacity-60"
              placeholder={`mis. ${safeGlobal}`}
            />
            <div className="text-xs text-zinc-500">
              Minimal 500 ms. Perkiraan:{" "}
              {((Number(rawSlideDurationInput) || 0) / 1000).toFixed(1)} detik.
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
