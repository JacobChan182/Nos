"use client";

import type { MedicalEntities, SafetyFlaggedPayload } from "@/types/events";
import { sortSafetyFlags, urgentFlags } from "@/lib/safetyUtils";

export function SafetyAlertBanner({
  safetyFlags,
  entities,
}: {
  safetyFlags: SafetyFlaggedPayload[];
  entities: MedicalEntities | null;
}) {
  const alertFlags = urgentFlags(safetyFlags);
  const allergies = entities?.allergies ?? [];

  if (alertFlags.length === 0 && allergies.length === 0) {
    return null;
  }

  const primary = alertFlags[0];
  const secondary = alertFlags[1];

  return (
    <div
      role="alert"
      className="animate-fade-in mx-4 mt-3 overflow-hidden rounded-2xl border border-signal-500/50 bg-gradient-to-r from-signal-600/25 via-signal-500/15 to-ink-850 shadow-glow"
    >
      <div className="flex items-start gap-3 px-4 py-3">
        <span className="relative mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-signal-500 text-base font-black text-white">
          !
          <span className="absolute inset-0 animate-glow-pulse rounded-lg" />
        </span>
        <div className="min-w-0 flex-1 space-y-3">
          {primary ? (
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-signal-300">
                Safety Alert — {primary.severity}
              </p>
              <p className="mt-0.5 text-base font-semibold leading-snug text-white">
                {primary.concern}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-signal-100/85">
                {primary.rationale}
              </p>
              {primary.recommendedActions?.[0] && (
                <p className="mt-2 text-xs font-medium text-signal-100">
                  → {primary.recommendedActions[0]}
                </p>
              )}
              {primary.sourceFacts && primary.sourceFacts.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {primary.sourceFacts.map((fact) => (
                    <span
                      key={fact}
                      className="rounded-md bg-ink-900/50 px-2 py-0.5 font-mono text-[10px] text-[var(--text-muted)]"
                    >
                      {fact}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-signal-300">
                Allergy on record
              </p>
              <p className="mt-0.5 text-base font-semibold text-white">
                Documented allergies: {allergies.join(", ")} — verify all treatments
                before administration
              </p>
            </div>
          )}

          {secondary && (
            <div className="border-t border-signal-500/25 pt-2">
              <p className="text-sm font-semibold text-signal-100">{secondary.concern}</p>
              {secondary.rationale && (
                <p className="mt-0.5 text-xs text-signal-100/80">{secondary.rationale}</p>
              )}
            </div>
          )}

          {alertFlags.length > 2 && (
            <p className="font-mono text-[11px] font-medium text-signal-200/80">
              +{alertFlags.length - 2} more active alert
              {alertFlags.length - 2 !== 1 ? "s" : ""} in AI Insights
            </p>
          )}
        </div>
        {allergies.length > 0 && (
          <div className="flex shrink-0 flex-col items-end gap-1">
            {allergies.map((a) => (
              <span
                key={a}
                className="rounded-md bg-white px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-signal-700"
              >
                {a} allergy
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
