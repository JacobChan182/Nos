# Demo scenarios

Scripted ambulance encounters for **Run scenario** on the dashboard. Each file replays through [`backend/demo/injector.py`](../../backend/demo/injector.py) via the live event bus (same path as a real call).

## Quick reference

| ID | Name | Duration | Best for demonstrating |
|----|------|----------|------------------------|
| `chest-pain-warfarin` | Chest Pain + Warfarin | ~4 min | **Primary pitch** — allergies, warfarin + chest pain, missed follow-up, aspirin vision conflict, handoff |
| `trauma-limb` | Trauma — Unstable Limb | ~1.5 min | Trauma mechanism flag when paramedic proposes limb manipulation |
| `stroke-ams` | Stroke — Altered Mental Status | ~2 min | Neurologic category, last-known-normal gaps, stroke alert |
| `peds-fever` | Pediatric — High Fever | ~1.5 min | Pediatric category, weight/caregiver guidance gaps |
| `overdose-opioid` | Overdose — Opioid | ~1.5 min | Airway compromise, naloxone, sedative co-use |

## Primary pitch (`chest-pain-warfarin`)

Narrate along these beats (see `pitchBeats` in the JSON):

1. **Scene** — chest pain onset while gardening  
2. **History** — penicillin allergy, lisinopril, then warfarin + heart valve  
3. **Safety** — warfarin + chest pain flag fires  
4. **Gap** — vitals and transport talk for 3+ minutes without revisiting chest pain → missed-follow-up flag (~3:05)  
5. **Vision** — aspirin vial scan → warfarin bleeding-risk flag (~3:30)  
6. **Handoff** — click **Generate Handoff Report** at hospital arrival (or right after the aspirin flag)

You do not need to wait the full run — once the aspirin flag appears, jump to handoff.

## JSON format

```json
{
  "id": "scenario-id",
  "name": "Display name",
  "description": "One-line summary",
  "durationMs": 245000,
  "encounterCategory": "cardiac",
  "pitchBeats": ["Narration cues for presenters"],
  "expectedOutcomes": ["What agents should surface"],
  "beats": [
    { "delayMs": 0, "type": "telemetry", "event": "scene_arrival", "label": "..." },
    { "delayMs": 800, "type": "transcript", "speaker": "paramedic", "text": "..." },
    { "delayMs": 210000, "type": "vision", "identified": "aspirin 325mg", "captureType": "vial_label" },
    { "delayMs": 211000, "type": "console", "text": "Observing — aspirin 325mg identified." }
  ]
}
```

**Beat types:** `transcript` · `telemetry` · `vision` · `console`  
**Speakers:** `paramedic` · `patient` · `bystander` · `console`  
**Telemetry events:** `scene_arrival` · `patient_contact` · `en_route` · `hospital_arrival`

## Adding a scenario

1. Add `fixtures/scenarios/your-id.json`  
2. Restart backend (or rely on file read at inject time)  
3. It appears automatically in **Run scenario ▾** via `GET /api/demo/scenarios`
