"use client";

import Link from "next/link";
import { useState } from "react";
import { useEncounterEvents } from "@/hooks/useEncounterEvents";
import { NosMark } from "@/components/NosMark";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { SafetyAlertBanner } from "@/components/SafetyAlertBanner";
import { SafetyNowStrip } from "@/components/SafetyNowStrip";
import { PatientCard } from "@/components/PatientCard";
import { ScenarioPicker } from "@/components/ScenarioPicker";
import { TranscriptPanel } from "@/components/TranscriptPanel";
import { TimelinePanel } from "@/components/TimelinePanel";
import { InsightsPanel } from "@/components/InsightsPanel";
import { SoapPanel } from "@/components/SoapPanel";
import { HandoffModal } from "@/components/HandoffModal";
import { LiveMic } from "@/components/LiveMic";
import { VisionCapture } from "@/components/VisionCapture";
import { TelemetryBar } from "@/components/TelemetryBar";
import { handoffNudgeVisible, resolveLayoutMode } from "@/lib/encounterLayout";
import { hasVisionConflict, topSeverity } from "@/lib/safetyUtils";

const AGENT_LABELS: Record<string, string> = {
  extraction: "Extraction",
  timeline: "Timeline",
  safety: "Safety",
  documentation: "PCR",
  research: "Research",
  vision: "Vision",
  handoff: "Handoff",
};

function formatStartTime(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

export function Dashboard({ replayEncounterId }: { replayEncounterId?: string }) {
  const {
    state,
    missingInfo,
    suggestedFollowUps,
    startEncounter,
    resetSession,
    requestHandoff,
    pushTranscript,
    readOnly,
  } = useEncounterEvents({ replayEncounterId });
  const [handoffOpen, setHandoffOpen] = useState(false);

  const severity = topSeverity(state.safetyFlags);
  const layoutMode = resolveLayoutMode(severity, state.phase);
  const visionConflict = hasVisionConflict(state.safetyFlags);
  const sessionActive = state.mode === "live" || state.mode === "demo";
  const showHandoffNudge = handoffNudgeVisible(state.phase) && sessionActive;

  const handleHandoff = async () => {
    setHandoffOpen(true);
    if (!readOnly) {
      await requestHandoff();
    }
  };

  const loadingReplay = readOnly && !state.encounterId;

  if (loadingReplay) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-900 font-mono text-sm text-[var(--text-faint)]">
        <span className="mr-2 h-2 w-2 animate-pulse rounded-full bg-clinical-400" />
        Loading session…
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-ink-900 text-[var(--text)]">
      <DisclaimerBanner />

      {readOnly && (
        <div className="flex items-center justify-between gap-4 border-b border-[var(--line)] bg-ink-850 px-6 py-2 text-sm text-[var(--text-muted)]">
          <span>
            <span className="font-semibold text-amber-400">Replay mode</span>
            {" — "}
            {state.startedAt
              ? `Session from ${formatStartTime(state.startedAt)}`
              : "Viewing archived session"}
            . Recordings disabled.
          </span>
          <div className="flex shrink-0 items-center gap-3">
            <Link
              href="/logs"
              className="text-[var(--text-muted)] underline-offset-2 hover:text-white hover:underline"
            >
              ← All sessions
            </Link>
            <Link
              href="/dashboard?new=1"
              className="rounded-md bg-signal-500 px-3 py-1 text-xs font-semibold text-white hover:bg-signal-400"
            >
              New Session
            </Link>
          </div>
        </div>
      )}

      <header className="flex items-center justify-between border-b border-[var(--line)] bg-ink-850/90 px-6 py-3 backdrop-blur supports-[backdrop-filter]:bg-ink-850/70">
        <Link href="/" className="flex items-center gap-3">
          <NosMark size={32} />
          <div>
            <h1 className="font-display text-xl font-extrabold leading-none tracking-tight">
              Nos
            </h1>
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-faint)]">
              Paramedic Copilot · scene → handoff
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          {!readOnly && (
            <>
              <span
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] font-medium ${
                  state.connected
                    ? "bg-vitals-400/15 text-vitals-400"
                    : "animate-pulse bg-signal-500/15 text-signal-300"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    state.connected ? "bg-vitals-400" : "bg-signal-400"
                  }`}
                />
                {state.connected ? "CONNECTED" : "RECONNECTING"}
              </span>

              <Link
                href="/logs"
                className="rounded-lg border border-[var(--line-strong)] px-3 py-2 text-sm font-medium text-[var(--text-muted)] transition-colors hover:bg-white/5 hover:text-white"
              >
                Sessions
              </Link>

              {sessionActive && (
                <button
                  type="button"
                  onClick={resetSession}
                  className="rounded-lg border border-[var(--line-strong)] px-3 py-2 text-sm font-medium text-[var(--text-muted)] transition-colors hover:bg-white/5 hover:text-white"
                >
                  New Session
                </button>
              )}

              <ScenarioPicker
                disabled={state.mode === "demo"}
                onStartDemo={(id) => startEncounter("demo", id)}
              />

              <button
                onClick={() => startEncounter("live")}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                  state.mode === "live"
                    ? "bg-signal-500 text-white"
                    : "border border-[var(--line-strong)] bg-transparent text-[var(--text-muted)] hover:bg-white/5"
                }`}
              >
                {state.mode === "live" ? "Live" : "Start call"}
              </button>

              <LiveMic
                active={state.mode === "live"}
                onTranscript={pushTranscript}
              />
            </>
          )}

          {readOnly && (
            <span className="rounded-full bg-white/5 px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--text-muted)]">
              ARCHIVED
            </span>
          )}
        </div>
      </header>

      {sessionActive && (
        <div className="border-b border-[var(--line)] bg-ink-950/60 px-6 py-2.5">
          <TelemetryBar phase={state.phase} />
        </div>
      )}

      {!readOnly && layoutMode !== "critical" && (
        <div className="flex items-center gap-5 border-b border-[var(--line)] bg-ink-950/60 px-6 py-2">
          <span className="panel-label">Agents</span>
          {Object.entries(AGENT_LABELS).map(([key, label]) => {
            const active = state.activeAgents.has(key);
            return (
              <div key={key} className="flex items-center gap-1.5">
                <span
                  className={`h-1.5 w-1.5 rounded-full transition-all duration-300 ${
                    active
                      ? "bg-vitals-400 shadow-[0_0_8px_2px_rgba(61,220,151,0.6)]"
                      : "bg-ink-600"
                  }`}
                />
                <span
                  className={`text-xs font-medium transition-colors ${
                    active ? "text-vitals-400" : "text-[var(--text-faint)]"
                  }`}
                >
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <PatientCard
        entities={state.entities}
        encounterCategory={state.encounterCategory}
      />

      <SafetyAlertBanner safetyFlags={state.safetyFlags} entities={state.entities} />
      <SafetyNowStrip safetyFlags={state.safetyFlags} />

      {!sessionActive && !readOnly && (
        <div className="mx-4 mt-4 rounded-2xl border border-dashed border-[var(--line-strong)] bg-ink-850/40 px-6 py-8 text-center">
          <p className="font-display text-lg font-bold text-white">
            Ready when you are
          </p>
          <p className="mx-auto mt-2 max-w-lg text-sm text-[var(--text-muted)]">
            Run a demo scenario to see safety flags, timeline, and handoff in action —
            or start a live call and use the microphone.
          </p>
        </div>
      )}

      {state.mode === "demo" && (
        <div className="mx-4 mt-2 rounded-lg border border-clinical-400/25 bg-clinical-400/10 px-4 py-2 text-center text-xs text-clinical-200">
          Demo scenario running — transcript and agents update automatically.
        </div>
      )}

      <main className="grid flex-1 grid-rows-[1fr_auto] gap-4 overflow-hidden p-4">
        <div className="grid min-h-0 grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="panel flex min-h-[280px] flex-col p-4 lg:col-span-3 lg:min-h-0">
            <TranscriptPanel lines={state.transcript} />
          </div>
          <div className="panel flex min-h-[280px] flex-col p-4 lg:col-span-5 lg:min-h-0">
            <TimelinePanel events={state.timeline} />
          </div>
          <div className="panel flex min-h-[280px] flex-col p-4 lg:col-span-4 lg:min-h-0">
            <InsightsPanel
              safetyFlags={state.safetyFlags}
              missingInfo={missingInfo}
              research={layoutMode === "critical" ? [] : state.research}
              suggestedFollowUps={suggestedFollowUps}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div
            className={`panel p-4 lg:col-span-4 ${
              visionConflict
                ? "animate-pulse ring-2 ring-signal-500/50 ring-offset-2 ring-offset-ink-900"
                : ""
            }`}
          >
            <VisionCapture
              active={!readOnly && state.mode === "live"}
              readOnly={readOnly}
              encounterId={state.encounterId}
              visionItems={state.visionItems}
              highlightConflict={visionConflict}
            />
          </div>
          {layoutMode !== "critical" && (
            <div className="panel p-4 lg:col-span-8">
              <SoapPanel soap={state.soap} />
            </div>
          )}
        </div>
      </main>

      <footer className="flex items-center justify-between gap-6 border-t border-[var(--line)] bg-ink-850/80 px-6 py-3">
        {showHandoffNudge && (
          <p className="text-sm text-[var(--text-muted)]">
            Approaching ED —{" "}
            <span className="font-medium text-clinical-300">
              generate handoff report for receiving team
            </span>
          </p>
        )}
        <button
          onClick={handleHandoff}
          disabled={state.transcript.length === 0}
          className="ml-auto shrink-0 rounded-lg bg-signal-500 px-6 py-2.5 text-sm font-semibold text-white shadow-glow transition-transform hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-30 disabled:shadow-none disabled:hover:translate-y-0"
        >
          {readOnly ? "View Handoff Report" : "Generate Handoff Report"}
        </button>
      </footer>

      <HandoffModal
        open={handoffOpen}
        onClose={() => setHandoffOpen(false)}
        transcript={state.transcript}
        report={state.handoff}
        loading={!readOnly && state.loading && !state.handoff}
      />
    </div>
  );
}
