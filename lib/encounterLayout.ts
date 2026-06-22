import type { Severity } from "@/types/events";
import type { EncounterPhase } from "@/hooks/useEncounterEvents";

export type LayoutMode = "critical" | "active" | "normal";

export function resolveLayoutMode(
  topSeverity: Severity | null,
  phase: EncounterPhase
): LayoutMode {
  if (topSeverity === "critical") return "critical";
  if (topSeverity === "high" || phase === "en_route") return "active";
  return "normal";
}

export function handoffNudgeVisible(phase: EncounterPhase): boolean {
  return phase === "en_route" || phase === "hospital";
}
