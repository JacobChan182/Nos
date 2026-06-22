import type { SafetyCategory, SafetyFlaggedPayload } from "@/types/events";
import { inferFlagCategoryFromConcern } from "@/lib/safetyCategory";

export function normalizeSafetyFlag(
  flag: Partial<SafetyFlaggedPayload> & Pick<SafetyFlaggedPayload, "concern" | "severity" | "rationale">,
  index = 0
): SafetyFlaggedPayload {
  const flaggedAt = flag.flaggedAt ?? new Date().toISOString();
  return {
    encounterId: flag.encounterId ?? "",
    flagId: flag.flagId ?? `legacy-${index}-${flaggedAt}`,
    concern: flag.concern,
    severity: flag.severity,
    category:
      flag.category ??
      inferFlagCategoryFromConcern(flag.concern, flag.severity),
    rationale: flag.rationale,
    flaggedAt,
    clarifyingQuestion: flag.clarifyingQuestion,
    recommendedActions: flag.recommendedActions,
    sourceFacts: flag.sourceFacts,
    relatedTimelineId: flag.relatedTimelineId,
  };
}
