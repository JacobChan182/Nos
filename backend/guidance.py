"""
Encounter category inference and category-aware clinical guidance.
Single source of truth for missing-info and suggested follow-up questions.
"""
from __future__ import annotations

from typing import List, Tuple

from events import EncounterCategory, MedicalEntities, SafetyFlaggedPayload

UNIVERSAL_GAPS = [
    "Documented allergies",
    "Current medications",
    "Last oral intake",
    "Events leading to chief complaint",
]

CATEGORY_GAPS: dict[str, List[str]] = {
    "cardiac": ["Blood pressure", "12-lead ECG", "Pain severity (1–10)"],
    "trauma": ["Mechanism of injury", "Loss of consciousness", "Spine precautions assessed"],
    "respiratory": ["SpO2", "Respiratory rate", "Asthma/COPD history"],
    "neurologic": ["Last known normal", "Blood glucose", "Stroke symptom onset time"],
    "metabolic": ["Blood glucose", "Diabetes medications", "Last meal"],
    "pediatric": ["Patient weight", "Caregiver on scene", "Immunization status if relevant"],
    "behavioral": ["Suicide/homicide risk screening", "Substances on board"],
    "general": ["Vital signs"],
}


def infer_encounter_category(entities: MedicalEntities) -> EncounterCategory:
    symptoms = [s.lower() for s in entities.symptoms]
    conditions = [c.lower() for c in entities.conditions]
    cc = (entities.chiefComplaint or "").lower()
    combined = " ".join(symptoms + conditions + [cc])

    age = entities.demographics.age if entities.demographics else None
    if age is not None and age < 18:
        return "pediatric"

    cardiac_kw = ("chest pain", "palpitation", "cardiac", "heart attack", "acs")
    trauma_kw = ("fall", "fracture", "laceration", "gunshot", "gsw", "stab", "trauma", "limb", "amputation", "crush")
    resp_kw = ("shortness of breath", "difficulty breathing", "asthma", "wheez", "respiratory", "spo2")
    neuro_kw = ("stroke", "facial droop", "slurred", "altered mental", "confusion", "seizure", "weakness", "numbness")
    metabolic_kw = ("diabetes", "hypoglycemia", "hyperglycemia", "blood sugar", "glucose", "syncope")
    behavioral_kw = ("suicidal", "overdose", "intoxicated", "psychiatric", "behavioral")

    if any(k in combined for k in cardiac_kw):
        return "cardiac"
    if any(k in combined for k in trauma_kw):
        return "trauma"
    if any(k in combined for k in resp_kw):
        return "respiratory"
    if any(k in combined for k in neuro_kw):
        return "neurologic"
    if any(k in combined for k in metabolic_kw):
        return "metabolic"
    if any(k in combined for k in behavioral_kw):
        return "behavioral"
    return "general"


def _has_allergies(entities: MedicalEntities) -> bool:
    return len(entities.allergies) > 0


def _has_meds(entities: MedicalEntities) -> bool:
    return len(entities.medications) > 0


def _has_vitals(entities: MedicalEntities) -> bool:
    return len(entities.vitals) > 0


def compute_missing_info(
    entities: MedicalEntities,
    category: EncounterCategory,
) -> List[str]:
    missing: List[str] = []

    if not _has_allergies(entities):
        missing.append("Documented allergies")
    if not _has_meds(entities):
        missing.append("Current medications")
    if not entities.demographics or not entities.demographics.age:
        missing.append("Patient age")
    if not entities.demographics or not entities.demographics.sex:
        missing.append("Patient sex")
    if not _has_vitals(entities):
        missing.append("Vital signs")

    for gap in CATEGORY_GAPS.get(category, CATEGORY_GAPS["general"]):
        gap_lower = gap.lower()
        if "blood pressure" in gap_lower and entities.vitals.get("bp"):
            continue
        if "spo2" in gap_lower and any(k in entities.vitals for k in ("spo2", "SpO2", "o2")):
            continue
        if "glucose" in gap_lower and any(k in entities.vitals for k in ("glucose", "bg")):
            continue
        if "inr" in gap_lower:
            continue
        if gap not in missing:
            missing.append(gap)

    if any("warfarin" in m.name.lower() for m in entities.medications):
        if not any("inr" in str(v).lower() for v in entities.vitals.values()):
            missing.append("Current INR")

    return missing


def compute_suggested_followups(
    entities: MedicalEntities,
    safety_flags: List[dict],
    category: EncounterCategory,
) -> List[str]:
    suggestions: List[str] = []
    symptoms = [s.lower() for s in entities.symptoms]

    for allergy in entities.allergies[:2]:
        suggestions.append(f"What reaction does the patient have to {allergy}?")

    if entities.allergies:
        suggestions.append("Confirm no ordered medications contain known allergens")

    for flag in safety_flags:
        q = flag.get("clarifyingQuestion") if isinstance(flag, dict) else getattr(flag, "clarifyingQuestion", None)
        if q and q not in suggestions:
            suggestions.append(q)

    if category == "cardiac" or any("chest pain" in s for s in symptoms):
        suggestions.append("On a scale of 1–10, how would you rate the chest pain?")
        suggestions.append("Did the chest pain start suddenly or gradually?")

    if category == "neurologic":
        suggestions.append("When was the patient last known to be normal?")

    if category == "metabolic" or any("diabet" in c.lower() for c in entities.conditions):
        suggestions.append("What was the patient's last blood glucose reading?")

    if category == "pediatric":
        suggestions.append("What is the patient's weight?")

    if category == "trauma":
        suggestions.append("What was the mechanism of injury?")

    if any("warfarin" in m.name.lower() for m in entities.medications):
        suggestions.append("What is your most recent INR reading?")

    high_flags = [
        f for f in safety_flags
        if (f.get("severity") if isinstance(f, dict) else getattr(f, "severity", "")) in ("high", "critical")
    ]
    if high_flags:
        suggestions.append("Has receiving hospital been notified of critical findings?")

    return suggestions[:6]


def build_guidance_payload(
    encounter_id: str,
    entities: MedicalEntities,
    safety_flags: List[dict],
) -> dict:
    from datetime import datetime, timezone

    category = infer_encounter_category(entities)
    return {
        "encounterId": encounter_id,
        "encounterCategory": category,
        "missingInfo": compute_missing_info(entities, category),
        "suggestedFollowUps": compute_suggested_followups(entities, safety_flags, category),
        "updatedAt": datetime.now(timezone.utc).isoformat(),
    }
