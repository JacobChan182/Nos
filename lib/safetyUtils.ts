import type { SafetyCategory, SafetyFlaggedPayload, Severity } from "@/types/events";

const SEVERITY_ORDER: Record<Severity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export function flagKey(flag: SafetyFlaggedPayload, index = 0): string {
  return flag.flagId ?? flag.flaggedAt ?? `${flag.concern}-${index}`;
}

export function sortSafetyFlags(flags: SafetyFlaggedPayload[]): SafetyFlaggedPayload[] {
  return [...flags].sort((a, b) => {
    const sev = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (sev !== 0) return sev;
    return b.flaggedAt.localeCompare(a.flaggedAt);
  });
}

export function urgentFlags(flags: SafetyFlaggedPayload[]): SafetyFlaggedPayload[] {
  return sortSafetyFlags(flags).filter(
    (f) => f.severity === "critical" || f.severity === "high"
  );
}

export function topSeverity(flags: SafetyFlaggedPayload[]): Severity | null {
  const sorted = sortSafetyFlags(flags);
  return sorted[0]?.severity ?? null;
}

export function isNremtGap(flag: SafetyFlaggedPayload): boolean {
  return (
    flag.category === "nremt_gap" || flag.concern.startsWith("NREMT gap:")
  );
}

export function hasVisionConflict(flags: SafetyFlaggedPayload[]): boolean {
  return flags.some((f) => f.category === "vision_conflict");
}

export function categoryLabel(category: SafetyCategory | undefined): string {
  if (!category) return "Alert";
  return category.replace(/_/g, " ");
}
