"use client";

import { DEFAULT_SESSION_CODE } from "@/lib/types";
import { useEffect, useState } from "react";

type ScenarioDef = {
  id: string;
  label: string;
  description: string;
  code: string;
  color: string;
};

const SCENARIOS: ScenarioDef[] = [
  {
    id: "A",
    label: "Normal experience",
    description:
      "Active Silver-rank bunch, 3 bot teammates, meals in the feed, one open seat for a new participant.",
    code: "DEMO-A",
    color: "#8b84f3",
  },
  {
    id: "D",
    label: "Close competition",
    description:
      "Two bunches. Yours (Plate Patrol) has 14 XP; opponents (Goal Bunch) have 16 XP. Log + share a meal to hit Gold and jump to #1.",
    code: "DEMO-D",
    color: "#F5C518",
  },
  {
    id: "E",
    label: "Rank promotion",
    description:
      "Bunch at 15 XP (Silver). One share away from Gold — the rank-up overlay fires when you hit 16 XP.",
    code: "DEMO-E",
    color: "#dfff83",
  },
  {
    id: "F",
    label: "Inactive teammates",
    description:
      "2 of 3 bot teammates stopped logging. Shows how the weekly target adjusts for active humans only.",
    code: "DEMO-F",
    color: "#ffb9a6",
  },
];

const P_SCENARIOS: ScenarioDef[] = [
  {
    id: "PA",
    label: "Live competition",
    description:
      "3 bunches racing: Plate Patrol leads at ~85 pts, Goal Bunch at ~65, Fuel Friends trailing at ~30. Use Finalize below to end the competition.",
    code: "DEMO-PA",
    color: "#5B50E8",
  },
  {
    id: "PB",
    label: "2nd place result",
    description:
      "Competition finalized. Plate Patrol placed 2nd of 3. The results overlay fires when participants open the app.",
    code: "DEMO-PB",
    color: "#C0C7D1",
  },
  {
    id: "PC",
    label: "1st place prize!",
    description:
      "Competition finalized. Plate Patrol won 1st — +100 RP and $5/member prize. Results overlay + Loot prize section both active.",
    code: "DEMO-PC",
    color: "#dfff83",
  },
  {
    id: "PD",
    label: "Opt-out demo",
    description:
      "Drew has opted out of competing this week. The bunch competes with the remaining 3 active members.",
    code: "DEMO-PD",
    color: "#ffb9a6",
  },
];

const I_SCENARIOS: ScenarioDef[] = [
  {
    id: "PE",
    label: "Integrity flag",
    description:
      "Iron Crew has a flagged meal (Quinn logged 350g protein — auto-flagged). They appear Under Review in the global leaderboard. Use Integrity Controls to disqualify them.",
    code: "DEMO-PE",
    color: "#FFAE98",
  },
];

const ML_SCENARIOS: ScenarioDef[] = [
  {
    id: "02A",
    label: "Meal variety",
    description:
      "Active bunch with varied public meal posts and reactions. Sam's lunch is logged privately and won't appear in others' feeds.",
    code: "DEMO-02A",
    color: "#dfff83",
  },
];

const CL_SCENARIOS: ScenarioDef[] = [
  {
    id: "06-classroom",
    label: "Classroom demo",
    description:
      "4 bunches of 4 bots, mid-competition. Open /projector on the classroom display and /facilitator on your laptop.",
    code: "DEMO-CLASS",
    color: "#dfff83",
  },
  {
    id: "06-rehearsal",
    label: "Rehearsal run",
    description:
      "2 bunches with 3 bots each, one open seat per squad. Rehearse the full flow before class — join as a participant and test every screen.",
    code: "DEMO-REHE",
    color: "#7C74F0",
  },
];

const T_SCENARIOS: ScenarioDef[] = [
  {
    id: "PF",
    label: "Titles demo",
    description:
      "Title Trackers bunch: bot teammates have pre-unlocked titles (Protein Maxxer, Yapper, Comeback Kid) equipped and visible. Join and log a meal to unlock your first title.",
    code: "DEMO-PF",
    color: "#dfff83",
  },
  {
    id: "PG",
    label: "Comeback Kid",
    description:
      "Comeback Crew: participant joins with a missed-day flag set. Log a meal to earn the Comeback Kid title — Bunch Bot announces it in chat.",
    code: "DEMO-PG",
    color: "#7C74F0",
  },
];

type BoardStatus = {
  humanCount: number;
  squadCount: number;
  demoStarted: boolean;
  squads: Array<{
    id: string;
    name: string;
    rankPoints: number;
    rankLabel: string;
    memberCount: number;
    integrityStatus?: string;
  }>;
};

export default function ScenarioPage() {
  const [loading, setLoading] = useState<string | null>(null);
  const [result, setResult] = useState<{ message: string; instructions?: string } | null>(null);
  const [customCode, setCustomCode] = useState(DEFAULT_SESSION_CODE);
  const [status, setStatus] = useState<BoardStatus | null>(null);

  const fetchStatus = async (code: string) => {
    try {
      const res = await fetch("/api/scenario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "status", sessionCode: code }),
      });
      const data = await res.json();
      setStatus(data as BoardStatus);
    } catch {
      setStatus(null);
    }
  };

  useEffect(() => {
    void fetchStatus(customCode);
  }, [customCode]);

  const loadScenario = async (s: ScenarioDef) => {
    setLoading(s.id);
    setResult(null);
    try {
      const res = await fetch("/api/scenario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "seed", scenarioId: s.id, sessionCode: s.code }),
      });
      const data = await res.json() as { instructions?: string; ok?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setResult({ message: `Scenario ${s.id} loaded on code ${s.code}`, instructions: data.instructions });
      void fetchStatus(s.code);
    } catch (err) {
      setResult({ message: err instanceof Error ? err.message : "Failed" });
    } finally {
      setLoading(null);
    }
  };

  const resetCustom = async () => {
    setLoading("reset");
    try {
      await fetch("/api/scenario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset", sessionCode: customCode }),
      });
      setResult({ message: `Session "${customCode}" reset.` });
      void fetchStatus(customCode);
    } finally {
      setLoading(null);
    }
  };

  const setHeroState = async (heroState: string | null) => {
    setLoading("hero-" + (heroState ?? "clear"));
    try {
      await fetch("/api/scenario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "heroDemo", sessionCode: customCode, heroState }),
      });
      setResult({
        message: heroState
          ? `Hero state "${heroState}" active on ${customCode}`
          : `Hero state cleared on ${customCode}`,
      });
    } finally {
      setLoading(null);
    }
  };

  return (
    <main className="live-stage min-h-dvh px-5 py-8 md:px-10 md:py-10">
      <div className="mx-auto max-w-2xl">
        {/* Header */}
        <div className="mb-2 flex items-center gap-3">
          <span className="rounded-full bg-[#dfff83] px-3 py-1 text-xs font-extrabold text-[#17151f]">
            FACILITATOR
          </span>
          <span className="text-xs text-[var(--ink-faint)]">
            Not visible to participants — use in a separate tab
          </span>
        </div>
        <p className="font-display text-3xl text-[var(--lime)]">Prototype Control</p>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          Load a scenario to seed session data, then share the session code with participants.
        </p>

        {/* Result banner */}
        {result && (
          <div className="mt-4 rounded-[20px] border border-[var(--lime)]/40 bg-[var(--lime)]/10 px-4 py-3">
            <p className="text-sm font-semibold text-[var(--lime)]">{result.message}</p>
            {result.instructions && (
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                {result.instructions}
              </p>
            )}
          </div>
        )}

        {/* Scenario cards */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {SCENARIOS.map((s) => (
            <div
              key={s.id}
              className="rounded-[24px] border border-[var(--card-border)] bg-[var(--card)] p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-[#17151f]"
                  style={{ background: s.color }}
                >
                  {s.id}
                </div>
                <span className="rounded-full border border-[var(--line)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--ink-faint)]">
                  {s.code}
                </span>
              </div>
              <p className="mt-3 font-display text-lg text-[var(--ink)]">{s.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                {s.description}
              </p>
              <button
                type="button"
                disabled={loading !== null}
                onClick={() => void loadScenario(s)}
                className="mt-4 w-full rounded-full bg-[var(--surface)] py-2.5 text-sm font-extrabold text-[var(--ink)] disabled:opacity-50"
                style={loading === s.id ? { opacity: 0.6 } : undefined}
              >
                {loading === s.id ? "Loading…" : `Load Scenario ${s.id}`}
              </button>
            </div>
          ))}
        </div>

        {/* Part 05 scenarios */}
        <p className="mt-8 font-display text-xl text-[var(--ink)]">Part 05 — Competition</p>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">Rank progression, results overlays, and prize demos.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {P_SCENARIOS.map((s) => (
            <div
              key={s.id}
              className="rounded-[24px] border border-[var(--card-border)] bg-[var(--card)] p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-[#17151f]"
                  style={{ background: s.color }}
                >
                  {s.id}
                </div>
                <span className="rounded-full border border-[var(--line)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--ink-faint)]">
                  {s.code}
                </span>
              </div>
              <p className="mt-3 font-display text-lg text-[var(--ink)]">{s.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                {s.description}
              </p>
              <button
                type="button"
                disabled={loading !== null}
                onClick={() => void loadScenario(s)}
                className="mt-4 w-full rounded-full bg-[var(--surface)] py-2.5 text-sm font-extrabold text-[var(--ink)] disabled:opacity-50"
                style={loading === s.id ? { opacity: 0.6 } : undefined}
              >
                {loading === s.id ? "Loading…" : `Load ${s.id}`}
              </button>
            </div>
          ))}
        </div>

        {/* Part 03 — Integrity scenarios */}
        <p className="mt-8 font-display text-xl text-[var(--ink)]">Part 03 — Integrity</p>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">Competitive integrity flags, disqualification, and RP gating.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {I_SCENARIOS.map((s) => (
            <div
              key={s.id}
              className="rounded-[24px] border border-[var(--card-border)] bg-[var(--card)] p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-[#17151f]"
                  style={{ background: s.color }}
                >
                  {s.id}
                </div>
                <span className="rounded-full border border-[var(--line)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--ink-faint)]">
                  {s.code}
                </span>
              </div>
              <p className="mt-3 font-display text-lg text-[var(--ink)]">{s.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                {s.description}
              </p>
              <button
                type="button"
                disabled={loading !== null}
                onClick={() => void loadScenario(s)}
                className="mt-4 w-full rounded-full bg-[var(--surface)] py-2.5 text-sm font-extrabold text-[var(--ink)] disabled:opacity-50"
                style={loading === s.id ? { opacity: 0.6 } : undefined}
              >
                {loading === s.id ? "Loading…" : `Load ${s.id}`}
              </button>
            </div>
          ))}
        </div>

        {/* Part 02 — Meal Logging scenarios */}
        <p className="mt-8 font-display text-xl text-[var(--ink)]">Part 02 — Meal Logging</p>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">Public vs. private meal logging, feed visibility, and reactions.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {ML_SCENARIOS.map((s) => (
            <div
              key={s.id}
              className="rounded-[24px] border border-[var(--card-border)] bg-[var(--card)] p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-[#17151f]"
                  style={{ background: s.color }}
                >
                  {s.id}
                </div>
                <span className="rounded-full border border-[var(--line)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--ink-faint)]">
                  {s.code}
                </span>
              </div>
              <p className="mt-3 font-display text-lg text-[var(--ink)]">{s.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                {s.description}
              </p>
              <button
                type="button"
                disabled={loading !== null}
                onClick={() => void loadScenario(s)}
                className="mt-4 w-full rounded-full bg-[var(--surface)] py-2.5 text-sm font-extrabold text-[var(--ink)] disabled:opacity-50"
                style={loading === s.id ? { opacity: 0.6 } : undefined}
              >
                {loading === s.id ? "Loading…" : `Load ${s.id}`}
              </button>
            </div>
          ))}
        </div>

        {/* Part 06 — Classroom + Rehearsal */}
        <p className="mt-8 font-display text-xl text-[var(--ink)]">Part 06 — Classroom Demo</p>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">Pre-seeded sessions for live classroom use. Open the projector view on your display.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {CL_SCENARIOS.map((s) => (
            <div
              key={s.id}
              className="rounded-[24px] border border-[var(--card-border)] bg-[var(--card)] p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-[#17151f]"
                  style={{ background: s.color }}
                >
                  06
                </div>
                <span className="rounded-full border border-[var(--line)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--ink-faint)]">
                  {s.code}
                </span>
              </div>
              <p className="mt-3 font-display text-lg text-[var(--ink)]">{s.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                {s.description}
              </p>
              <button
                type="button"
                disabled={loading !== null}
                onClick={() => void loadScenario(s)}
                className="mt-4 w-full rounded-full bg-[var(--surface)] py-2.5 text-sm font-extrabold text-[var(--ink)] disabled:opacity-50"
                style={loading === s.id ? { opacity: 0.6 } : undefined}
              >
                {loading === s.id ? "Loading…" : `Load ${s.label}`}
              </button>
            </div>
          ))}
        </div>

        {/* Part 04 — Titles scenarios */}
        <p className="mt-8 font-display text-xl text-[var(--ink)]">Part 04 — Titles & Social</p>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">Individual title unlocks, Bunch Bot announcements, and social reactions.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {T_SCENARIOS.map((s) => (
            <div
              key={s.id}
              className="rounded-[24px] border border-[var(--card-border)] bg-[var(--card)] p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-[#17151f]"
                  style={{ background: s.color }}
                >
                  {s.id}
                </div>
                <span className="rounded-full border border-[var(--line)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--ink-faint)]">
                  {s.code}
                </span>
              </div>
              <p className="mt-3 font-display text-lg text-[var(--ink)]">{s.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                {s.description}
              </p>
              <button
                type="button"
                disabled={loading !== null}
                onClick={() => void loadScenario(s)}
                className="mt-4 w-full rounded-full bg-[var(--surface)] py-2.5 text-sm font-extrabold text-[var(--ink)] disabled:opacity-50"
                style={loading === s.id ? { opacity: 0.6 } : undefined}
              >
                {loading === s.id ? "Loading…" : `Load ${s.id}`}
              </button>
            </div>
          ))}
        </div>

        {/* Integrity controls */}
        <div className="mt-6 rounded-[24px] border border-[var(--card-border)] bg-[var(--card)] p-5">
          <p className="font-display text-xl text-[var(--ink)]">Integrity controls</p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Applies to session <code className="font-bold">{customCode}</code>
          </p>
          {status?.squads && status.squads.length > 0 ? (
            <div className="mt-4 space-y-2">
              {status.squads.map((sq) => (
                <div
                  key={sq.id}
                  className="flex items-center justify-between gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[var(--ink)]">{sq.name}</p>
                    <p className="text-[10px] text-[var(--ink-faint)]">
                      {sq.rankLabel} · {sq.memberCount} members
                      {sq.integrityStatus && sq.integrityStatus !== "ok" && (
                        <span className={`ml-2 font-bold ${sq.integrityStatus === "disqualified" ? "text-red-400" : "text-amber-400"}`}>
                          {sq.integrityStatus === "disqualified" ? "Disqualified" : "Under review"}
                        </span>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={loading !== null || sq.integrityStatus === "disqualified"}
                    onClick={async () => {
                      setLoading(`dq-${sq.id}`);
                      try {
                        await fetch("/api/scenario", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "verify",
                            sessionCode: customCode,
                            squadId: sq.id,
                            verifyAction: "disqualify-squad",
                          }),
                        });
                        setResult({ message: `${sq.name} disqualified on ${customCode}.` });
                        void fetchStatus(customCode);
                      } finally {
                        setLoading(null);
                      }
                    }}
                    className="shrink-0 rounded-full border border-red-500/40 px-3 py-1 text-[10px] font-bold text-red-400 disabled:opacity-40"
                  >
                    {sq.integrityStatus === "disqualified" ? "DQ'd" : "Disqualify"}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-xs text-[var(--ink-faint)]">Load a scenario or refresh to see squads.</p>
          )}
        </div>

        {/* Competition controls */}
        <div className="mt-6 rounded-[24px] border border-[var(--card-border)] bg-[var(--card)] p-5">
          <p className="font-display text-xl text-[var(--ink)]">Competition controls</p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Applies to session <code className="font-bold">{customCode}</code>
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={loading !== null}
              onClick={async () => {
                setLoading("finalize");
                try {
                  await fetch("/api/scenario", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "finalize", sessionCode: customCode }),
                  });
                  setResult({ message: `Competition finalized on ${customCode}. RP distributed.` });
                  void fetchStatus(customCode);
                } finally { setLoading(null); }
              }}
              className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] px-3 py-3 text-left disabled:opacity-50"
            >
              <p className="text-xs font-extrabold text-[var(--ink)]">Finalize competition</p>
              <p className="mt-0.5 text-[10px] text-[var(--ink-faint)]">Award RP + prizes to all squads</p>
            </button>
            <button
              type="button"
              disabled={loading !== null}
              onClick={async () => {
                setLoading("newPeriod");
                try {
                  await fetch("/api/scenario", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "newPeriod", sessionCode: customCode }),
                  });
                  setResult({ message: `New competition period started on ${customCode}.` });
                  void fetchStatus(customCode);
                } finally { setLoading(null); }
              }}
              className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] px-3 py-3 text-left disabled:opacity-50"
            >
              <p className="text-xs font-extrabold text-[var(--ink)]">New period</p>
              <p className="mt-0.5 text-[10px] text-[var(--ink-faint)]">Reset scores, start fresh race</p>
            </button>
          </div>
        </div>

        {/* Hero state demo */}
        <div className="mt-8 rounded-[24px] border border-[var(--card-border)] bg-[var(--card)] p-5">
          <p className="font-display text-xl text-[var(--ink)]">Hero state demo</p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Force a specific hero on session <code className="font-bold">{customCode}</code> — all participants see it immediately.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {([
              { id: "default",         label: "Default",          desc: "No meals logged — food inspiration" },
              { id: "just-logged",     label: "Just logged",      desc: "Post-log confirmation card" },
              { id: "in-progress",     label: "In progress",      desc: "Logged, goal not complete" },
              { id: "goal-complete",   label: "Goal complete",    desc: "Daily goal reached" },
              { id: "reward-unlocked", label: "Reward unlocked",  desc: "Gift card CTA at Gold+" },
              { id: "weekly-recap",    label: "Weekly recap",     desc: "Week summary ready" },
              { id: "inactive-bunch",  label: "Inactive bunch",   desc: "Teammates haven't logged" },
            ] as const).map((s) => (
              <button
                key={s.id}
                type="button"
                disabled={loading !== null}
                onClick={() => void setHeroState(s.id === "default" ? null : s.id)}
                className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-left disabled:opacity-50"
              >
                <p className="text-xs font-extrabold text-[var(--ink)]">{s.label}</p>
                <p className="mt-0.5 text-[10px] text-[var(--ink-faint)]">{s.desc}</p>
              </button>
            ))}
            <button
              type="button"
              disabled={loading !== null}
              onClick={() => void setHeroState(null)}
              className="rounded-[16px] border border-[var(--peach)]/40 bg-[var(--surface)] px-3 py-2.5 text-left disabled:opacity-50"
            >
              <p className="text-xs font-extrabold text-[var(--peach)]">Clear override</p>
              <p className="mt-0.5 text-[10px] text-[var(--ink-faint)]">Back to automatic state</p>
            </button>
          </div>
        </div>

        {/* Custom session management */}
        <div className="mt-8 rounded-[24px] border border-[var(--card-border)] bg-[var(--card)] p-5">
          <p className="font-display text-xl text-[var(--ink)]">Session management</p>
          <div className="mt-4 flex gap-2">
            <input
              value={customCode}
              onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
              className="flex-1 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm font-semibold tracking-[0.1em] text-[var(--ink)]"
              placeholder="BUNCH"
            />
            <button
              type="button"
              onClick={() => void fetchStatus(customCode)}
              className="rounded-2xl bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--ink)]"
            >
              Refresh
            </button>
            <button
              type="button"
              disabled={loading !== null}
              onClick={() => void resetCustom()}
              className="rounded-2xl px-4 py-2 text-sm font-semibold text-red-400 disabled:opacity-50"
            >
              {loading === "reset" ? "Resetting…" : "Reset"}
            </button>
          </div>

          {status && (
            <div className="mt-4 space-y-1.5">
              <p className="text-xs text-[var(--ink-faint)]">
                {status.humanCount} seated · {status.squadCount} squad{status.squadCount !== 1 ? "s" : ""} ·{" "}
                {status.demoStarted ? "Demo live" : "Waiting"}
              </p>
              {status.squads.map((sq, i) => (
                <div key={i} className="flex justify-between text-xs text-[var(--ink-muted)]">
                  <span>{sq.name}</span>
                  <span>
                    {sq.rankLabel} · {sq.rankPoints} XP · {sq.memberCount} members
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Help */}
        <div className="mt-8 text-xs text-[var(--ink-faint)]">
          <p className="font-semibold text-[var(--ink-muted)]">How to run a scenario</p>
          <ol className="mt-2 space-y-1">
            <li>1. Click &quot;Load Scenario&quot; — this seeds the session with demo data.</li>
            <li>2. Tell participants the session code shown on the card.</li>
            <li>3. Everyone opens the player app at <code>/</code> and enters the code.</li>
            <li>4. Use the player app to demonstrate the scenario interactively.</li>
            <li>5. Reset the session here when ready for a fresh run.</li>
          </ol>
          <p className="mt-3">
            Player app: <strong className="text-[var(--ink-muted)]">your-deployment-url/</strong>
            &nbsp;· Host board: <strong className="text-[var(--ink-muted)]">/live</strong>
            &nbsp;· This panel: <strong className="text-[var(--ink-muted)]">/scenario</strong>
          </p>
        </div>
      </div>
    </main>
  );
}
