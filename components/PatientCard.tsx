import type { EncounterCategory, MedicalEntities } from "@/types/events";

export function PatientCard({
  entities,
  encounterCategory,
}: {
  entities: MedicalEntities | null;
  encounterCategory: EncounterCategory | null;
}) {
  if (!entities) return null;

  const cc =
    entities.chiefComplaint ??
    entities.symptoms[0] ??
    null;
  const hasContent =
    cc ||
    entities.allergies.length > 0 ||
    entities.medications.length > 0 ||
    entities.demographics?.age;

  if (!hasContent) return null;

  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-[var(--line)] bg-ink-850/60 px-4 py-2">
      <span className="panel-label shrink-0">Patient</span>
      {encounterCategory && encounterCategory !== "general" && (
        <span className="rounded-full border border-clinical-400/30 bg-clinical-400/10 px-2.5 py-0.5 text-xs font-medium capitalize text-clinical-200">
          {encounterCategory.replace(/_/g, " ")}
        </span>
      )}
      {cc && (
        <span className="text-sm font-semibold text-white">{cc}</span>
      )}
      {entities.demographics?.age && (
        <span className="text-xs text-[var(--text-muted)]">
          {entities.demographics.age}yo
          {entities.demographics.sex ? ` · ${entities.demographics.sex}` : ""}
        </span>
      )}
      {entities.allergies.map((a) => (
        <span
          key={a}
          className="rounded-full border border-signal-500/35 bg-signal-500/15 px-2.5 py-0.5 text-xs font-bold capitalize text-signal-200"
        >
          {a} allergy
        </span>
      ))}
      {entities.medications.slice(0, 4).map((m) => (
        <span
          key={m.name}
          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
            m.source === "vision"
              ? "border-vitals-400/30 bg-vitals-400/10 text-vitals-300"
              : "border-clinical-400/25 bg-clinical-400/10 text-clinical-200"
          }`}
        >
          {m.name}
          {m.source === "vision" ? " (camera)" : ""}
        </span>
      ))}
    </div>
  );
}
