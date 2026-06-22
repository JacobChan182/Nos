import type { SafetyFlaggedPayload } from "@/types/events";
import { urgentFlags } from "@/lib/safetyUtils";

export function SafetyNowStrip({
  safetyFlags,
}: {
  safetyFlags: SafetyFlaggedPayload[];
}) {
  const urgent = urgentFlags(safetyFlags);
  const primary = urgent[0];
  if (!primary) return null;

  return (
    <div className="border-b border-signal-500/30 bg-signal-500/10 px-6 py-2">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-1">
        <span className="panel-label shrink-0 text-signal-300">Now</span>
        <p className="min-w-0 flex-1 text-sm font-semibold leading-snug text-white">
          {primary.concern}
        </p>
        {primary.clarifyingQuestion && (
          <p className="w-full text-xs text-signal-100/90 sm:w-auto sm:max-w-md">
            Ask: &ldquo;{primary.clarifyingQuestion}&rdquo;
          </p>
        )}
        {primary.recommendedActions?.[0] && !primary.clarifyingQuestion && (
          <p className="w-full text-xs text-signal-100/90 sm:w-auto sm:max-w-md">
            {primary.recommendedActions[0]}
          </p>
        )}
      </div>
    </div>
  );
}
