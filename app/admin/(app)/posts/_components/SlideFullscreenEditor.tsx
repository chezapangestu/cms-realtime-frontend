"use client";

import * as React from "react";
import {
  getFullscreenFieldKeys,
  getSlideFullscreenConfig,
  type SlideKind,
} from "../_lib/helpers";

type Fields = Record<string, string>;

const LABELS: Record<SlideKind, string> = {
  post: "Post",
  schedule: "Schedule",
  media: "Media",
  donation: "Donation",
};

export function SlideFullscreenEditor({
  type,
  fields,
  setFields,
  disabled,
  idPrefix,
}: {
  type: SlideKind;
  fields: Fields;
  setFields: React.Dispatch<React.SetStateAction<Fields>>;
  disabled: boolean;
  idPrefix: string;
}) {
  const label = LABELS[type];
  const { enabledKey, durationModeKey, durationMsKey } =
    getFullscreenFieldKeys(type);
  const config = getSlideFullscreenConfig(fields, type);
  const rawDurationInput = fields[durationMsKey] ?? String(config.durationMs);

  function toggleEnabled(checked: boolean) {
    setFields((prev) => {
      const next: Fields = { ...prev, [enabledKey]: String(checked) };
      if (checked) {
        if (!prev[durationModeKey]) next[durationModeKey] = "duration";
        if (!prev[durationMsKey]) next[durationMsKey] = "10000";
      }
      return next;
    });
  }

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-zinc-900">
            Fullscreen ({label})
          </div>
          <div className="mt-1 text-xs text-zinc-500">
            Tampilkan slide {label.toLowerCase()} ini 1 halaman penuh di layar.
          </div>
        </div>

        <span
          className={[
            "rounded-full border px-2.5 py-0.5 text-xs font-medium",
            config.enabled
              ? "border-amber-200 bg-amber-50 text-amber-800"
              : "border-zinc-200 bg-zinc-50 text-zinc-500",
          ].join(" ")}
        >
          {config.enabled ? "Fullscreen Aktif" : "Normal"}
        </span>
      </div>

      <label className="mt-4 flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm font-medium text-zinc-800">
        <input
          type="checkbox"
          checked={config.enabled}
          disabled={disabled}
          onChange={(e) => toggleEnabled(e.target.checked)}
          className="h-4 w-4 rounded border-zinc-300"
        />
        Aktifkan Fullscreen untuk {label}
      </label>

      {config.enabled ? (
        <div className="mt-3 grid gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3">
          <div className="text-xs font-medium text-zinc-700">
            Durasi Tampil Fullscreen
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800">
              <input
                type="radio"
                name={`${idPrefix}-fs-mode-${type}`}
                checked={config.durationMode === "duration"}
                disabled={disabled}
                onChange={() =>
                  setFields((prev) => ({
                    ...prev,
                    [durationModeKey]: "duration",
                    [durationMsKey]: prev[durationMsKey] || "10000",
                  }))
                }
                className="h-4 w-4"
              />
              <span>Durasi tertentu (ms)</span>
            </label>

            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800">
              <input
                type="radio"
                name={`${idPrefix}-fs-mode-${type}`}
                checked={config.durationMode === "always"}
                disabled={disabled}
                onChange={() =>
                  setFields((prev) => ({
                    ...prev,
                    [durationModeKey]: "always",
                  }))
                }
                className="h-4 w-4"
              />
              <span>Tampil terus</span>
            </label>
          </div>

          {config.durationMode === "duration" ? (
            <div className="grid gap-1.5">
              <label className="text-xs font-medium text-zinc-700">
                Durasi Fullscreen (milliseconds)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={500}
                step={100}
                disabled={disabled}
                value={rawDurationInput}
                onChange={(e) =>
                  setFields((prev) => ({
                    ...prev,
                    [durationMsKey]: e.target.value,
                  }))
                }
                onBlur={() => {
                  const n = Number(fields[durationMsKey]);
                  const safe =
                    Number.isFinite(n) && n >= 500 ? Math.round(n) : 10000;
                  setFields((prev) => ({
                    ...prev,
                    [durationMsKey]: String(safe),
                  }));
                }}
                className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400 disabled:opacity-60"
                placeholder="mis. 10000"
              />
              <div className="text-xs text-zinc-500">
                Minimal 500 ms. Perkiraan:{" "}
                {((Number(rawDurationInput) || 0) / 1000).toFixed(1)} detik.
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Mode <strong>Tampil terus</strong> aktif. Jika lebih dari 1 slide
              menggunakan mode ini, tampilan bergantian di antara slide tersebut
              saja sesuai Slide Duration masing-masing.
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
