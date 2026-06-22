# Nos — UX Improvements & Adaptive Safety

> Product UX audit and implementation roadmap.  
> See also: [DEMO_RUNBOOK.md](./DEMO_RUNBOOK.md) for pitch rehearsal.

## Executive summary

Nos has strong bones: a clear landing narrative, a multi-panel live console, and a before/after handoff modal that is the demo money shot. The gap is not missing features — it is **friction, visual hierarchy, and demo-script coupling**.

The console reads as an **engineering dashboard** (six panels, agent dots, collapsed safety details) rather than a **paramedic copilot** that answers one question: *what do I need to know right now?*

The backend safety layer is already scenario-agnostic (LLM + drug rules + timers). The frontend still gates critical UX on hardcoded strings (`Warfarin`, `chest pain`) tied to the hackathon demo script. **Priority #3** fixes that: trust structured signals (`severity`, `category`, `sourceFacts`) from the event bus.

---

## UX recommendations (all 8)

### 1. Fix the blank console problem

**Problem:** Open console → empty panels → “Waiting for conversation…” Judges and first-time users do not know what to do.

**Changes:**
- Primary CTA: **“Run demo scenario”** (not only “Start Session”)
- Empty-state copy per panel explaining what will appear and when
- Wire **Demo Mode** so scripted scenarios replay reliably when live mic fails

**Files:** [`components/Dashboard.tsx`](../components/Dashboard.tsx), [`components/ScenarioPicker.tsx`](../components/ScenarioPicker.tsx), [`hooks/useEncounterEvents.ts`](../hooks/useEncounterEvents.ts), [`backend/demo/injector.py`](../backend/demo/injector.py)

---

### 2. Design for one attention channel

**Problem:** Transcript, timeline, insights, vision, SOAP, agent strip, entity chips, and safety banner compete for attention.

**Changes:**
- Sticky **patient card**: chief complaint, allergies, key meds at a glance
- Collapse agent activity strip and research behind “More” until needed
- Single **“Now” strip** for highest-priority action (see #3)

**Files:** [`components/PatientCard.tsx`](../components/PatientCard.tsx), [`components/Dashboard.tsx`](../components/Dashboard.tsx)

---

### 3. Adaptive safety (priority)

**Problem:** Safety banner uses substring matching on concern text. New scenarios (stroke, trauma, peds, overdose) with `high`/`critical` severity may never surface in the banner. Flag details are collapsed. Timeline uses brittle regex highlighting.

**Root cause:**

| Location | Hardcoded logic | Impact |
|----------|-----------------|--------|
| `SafetyAlertBanner.tsx` | `includes("Warfarin")`, `"bleeding"`, etc. | Banner missing for non-demo flags |
| `useEncounterEvents.ts` | warfarin → INR; chest pain → BP | Wrong gaps off-demo |
| `InsightsPanel.tsx` | flags collapsed by default | Critical rationale hidden |
| `TimelinePanel.tsx` | regex `isDangerous` | Misses new phrasing |

**Goal:** UI trusts `severity`, `category`, and `sourceFacts` — not English substring matching.

#### A. Quick wins (implemented)

- **Severity-driven banner** — show for any `critical`/`high` flag or documented allergies; sort by severity
- **Auto-expand** critical/high flags in Insights panel; pin “Active alerts” section
- **Timeline** highlights `source === "safety"` only (no regex heuristic)
- **SafetyNowStrip** — sticky one-liner: top concern + clarifying question

#### B. Shared contract extensions

`SafetyFlaggedPayload` extended with:

- `flagId` — stable id for linking
- `category` — `allergy | drug_interaction | trauma_mechanism | missing_critical_info | missed_followup | nremt_gap | vision_conflict | administration_risk | trajectory | general`
- `sourceFacts?` — e.g. `["stated: warfarin", "vision: aspirin"]`
- `relatedTimelineId?` — optional link to timeline entry

**Files:** [`types/events.ts`](../types/events.ts), [`backend/events.py`](../backend/events.py), [`backend/agents/safety.py`](../backend/agents/safety.py)

#### C. Encounter context

- `chiefComplaint` on `MedicalEntities`
- `encounterCategory` derived: `cardiac | trauma | respiratory | neurologic | metabolic | pediatric | behavioral | general`
- Category-aware missing-info and follow-up via `guidance.updated` event (backend single source of truth)
- Remove frontend warfarin/chest-pain hardcoding from `getMissingInfo` / `getSuggestedFollowUps`

**Files:** [`backend/guidance.py`](../backend/guidance.py), [`backend/prompts/extraction.py`](../backend/prompts/extraction.py)

#### D. Adaptive layout

Use `phase` (`scene | en_route | hospital`) + `topSeverity`:

| Mode | Trigger | UI behavior |
|------|---------|-------------|
| Critical | any `critical` flag | Banner + Now strip; collapse agent strip & SOAP |
| Active | `high` flags or en route | Patient card + insights prominent |
| Normal | otherwise | Full dashboard |

Wire **TelemetryBar** for phase progression and handoff nudge at hospital.

#### E. Scenario coverage

Pitch-ready scripts live in [`fixtures/scenarios/`](../fixtures/scenarios/) — see [`fixtures/scenarios/README.md`](../fixtures/scenarios/README.md) for narration beats and expected agent outcomes.

| Scenario | Demonstrates |
|----------|----------------|
| `chest-pain-warfarin` | Primary pitch: drug interaction, missed follow-up, vision conflict, handoff |
| `trauma-limb` | Trauma mechanism / immobilization flags |
| `stroke-ams` | Neurologic gaps, time sensitivity |
| `peds-fever` | Pediatric weight/caregiver gaps |
| `overdose-opioid` | Airway compromise, naloxone, sedative co-use |

---

### 4. Vision → safety linkage

**Problem:** Vision capture is buried; demo trio (aspirin vial vs warfarin) is not visually connected to safety.

**Changes:**
- Pulse vision panel border when `vision_conflict` category flag active
- Entity chips show provenance (`stated` vs `camera`)
- Link vision timeline entries to safety flags via `sourceFacts`

**Files:** [`components/VisionCapture.tsx`](../components/VisionCapture.tsx), [`components/Dashboard.tsx`](../components/Dashboard.tsx)

---

### 5. Telemetry bar

**Problem:** `TelemetryBar` imported but not rendered; `phase` exists in state but is invisible.

**Changes:**
- Render telemetry strip below header
- Phase drives handoff CTA hint at `hospital`

**Files:** [`components/TelemetryBar.tsx`](../components/TelemetryBar.tsx), [`components/Dashboard.tsx`](../components/Dashboard.tsx)

---

### 6. Naming consistency

**Problem:** Nos, Ambulance Copilot, ER Copilot, Open console, PCR, Handoff used interchangeably.

**Recommendation:**
- **Brand:** Nos
- **Category:** Paramedic copilot
- **Primary action:** Start call / Run scenario
- **Output:** ED handoff report

---

### 7. Startup polish

- Handoff copy → toast confirmation
- Optional PDF export from handoff modal
- Landing hero: real dashboard screenshot vs SVG ECG
- Move “Built at hackathon” to secondary footer line for investor pitches

**Files:** [`components/HandoffModal.tsx`](../components/HandoffModal.tsx), [`app/page.tsx`](../app/page.tsx)

---

### 8. Presenter / director mode

Optional spotlight layout for pitches: dim all panels except the one being narrated. Lower priority than #1–#4.

---

## Implementation phases

| Phase | Scope | Status |
|-------|-------|--------|
| P0 | This document | Done |
| P1 | Severity banner, auto-expand, Now strip, Timeline fix | Done |
| P2 | `flagId`, `category`, `sourceFacts` on safety payload | Done |
| P3 | `chiefComplaint`, `encounterCategory`, `guidance.updated` | Done |
| P4 | TelemetryBar, adaptive layout, vision conflict UI | Done |

Demo scenario scripts: [`fixtures/scenarios/`](../fixtures/scenarios/README.md) (content, not a separate UX phase).

---

## Pitch / demo checklist

1. Rehearse with **Demo scenario** at least twice before live mic
2. End on **handoff modal** (before/after) — not architecture slide
3. Mention only tools that visibly worked in the demo
4. Keep 3 golden replay sessions in `/logs` as backup
5. Pre-grant camera permission if using live vial scan

See [DEMO_RUNBOOK.md](./DEMO_RUNBOOK.md) for the 5-minute beat-by-beat script.

---

## Contract sync warning

Per [CLAUDE.md](../CLAUDE.md), changes to [`types/events.ts`](../types/events.ts) and [`backend/events.py`](../backend/events.py) must stay in sync. New fields on `SafetyFlaggedPayload` or `MedicalEntities` require both files plus reducer updates in `useEncounterEvents`.
