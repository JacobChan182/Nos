import type { SafetyCategory, Severity } from "@/types/events";

export function inferFlagCategoryFromConcern(
  concern: string,
  severity: Severity = "medium"
): SafetyCategory {
  const lower = concern.toLowerCase();
  if (lower.startsWith("nremt gap:")) return "nremt_gap";
  if (
    lower.includes("not reassessed") ||
    lower.includes("not addressed") ||
    lower.includes("not revisited")
  ) {
    return "missed_followup";
  }
  if (lower.includes("allerg")) return "allergy";
  if (lower.includes("critical:") && lower.includes("administer")) {
    return "administration_risk";
  }
  if (lower.includes("vision") || lower.includes("camera") || lower.includes("scan:")) {
    return "vision_conflict";
  }
  if (
    lower.includes("interaction") ||
    lower.includes("warfarin") ||
    lower.includes("aspirin") ||
    lower.includes("bleeding risk") ||
    lower.includes("anticoag")
  ) {
    return "drug_interaction";
  }
  if (
    lower.includes("limb") ||
    lower.includes("manipulation") ||
    lower.includes("immobilize") ||
    lower.includes("fracture") ||
    lower.includes("spinal")
  ) {
    return "trauma_mechanism";
  }
  if (
    lower.includes("not documented") ||
    lower.includes("not yet") ||
    (lower.includes("unknown") && severity !== "critical")
  ) {
    return "missing_critical_info";
  }
  if (
    lower.includes("window") ||
    lower.includes("deteriorat") ||
    lower.includes("en route")
  ) {
    return "trajectory";
  }
  void severity;
  return "general";
}
