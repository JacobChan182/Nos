"use client";

import { useEffect, useState } from "react";

interface Scenario {
  id: string;
  name: string;
  description: string;
}

const FALLBACK_SCENARIOS: Scenario[] = [
  {
    id: "chest-pain-warfarin",
    name: "Chest Pain + Warfarin",
    description: "Primary pitch scenario — allergies, warfarin, vision cross-check.",
  },
  {
    id: "trauma-limb",
    name: "Trauma — Unstable Limb",
    description: "Fall with grossly deformed leg; immobilization flags.",
  },
  {
    id: "stroke-ams",
    name: "Stroke — Altered Mental Status",
    description: "Facial droop and arm weakness; neurologic gaps.",
  },
  {
    id: "peds-fever",
    name: "Pediatric — High Fever",
    description: "4-year-old with fever; pediatric guidance gaps.",
  },
  {
    id: "overdose-opioid",
    name: "Overdose — Opioid",
    description: "Respiratory depression; naloxone on scene.",
  },
];

export function ScenarioPicker({
  disabled,
  onStartDemo,
}: {
  disabled?: boolean;
  onStartDemo: (scenarioId: string) => void;
}) {
  const [scenarios, setScenarios] = useState<Scenario[]>(FALLBACK_SCENARIOS);
  const [selected, setSelected] = useState("chest-pain-warfarin");
  const [open, setOpen] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    fetch("/api/demo/scenarios")
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data: { scenarios?: Scenario[] }) => {
        const list = data.scenarios ?? [];
        if (list.length === 0) {
          setLoadError(true);
          return;
        }
        setLoadError(false);
        setScenarios(list);
        setSelected((prev) =>
          list.some((s) => s.id === prev) ? prev : list[0].id
        );
      })
      .catch(() => {
        setLoadError(true);
        setScenarios(FALLBACK_SCENARIOS);
      });
  }, []);

  const current = scenarios.find((s) => s.id === selected);

  return (
    <div className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className="rounded-lg border border-[var(--line-strong)] bg-ink-900 px-3 py-2 text-sm font-medium text-[var(--text-muted)] transition-colors hover:bg-white/5 hover:text-white disabled:opacity-40"
      >
        Run scenario ▾
      </button>
      {open && (
        <div className="absolute right-0 top-full z-20 mt-2 w-72 rounded-xl border border-[var(--line)] bg-ink-850 p-3 shadow-panel">
          <p className="panel-label mb-2">Demo scenarios</p>
          {loadError && (
            <p className="mb-2 text-xs text-amber-300/90">
              Could not load scenarios from server — using defaults. Restart backend
              if demos fail to start.
            </p>
          )}
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            className="mb-2 w-full rounded-lg border border-[var(--line-strong)] bg-ink-900 px-2 py-1.5 text-sm text-[var(--text)]"
          >
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          {current?.description && (
            <p className="mb-3 text-xs leading-relaxed text-[var(--text-faint)]">
              {current.description}
            </p>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setOpen(false);
              onStartDemo(selected);
            }}
            className="w-full rounded-lg bg-clinical-500 px-3 py-2 text-sm font-semibold text-ink-950 hover:bg-clinical-400 disabled:opacity-40"
          >
            Start scenario
          </button>
        </div>
      )}
    </div>
  );
}
