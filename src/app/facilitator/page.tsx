"use client";

import { ArrowIcon } from "@/components/ui";
import { DEFAULT_SESSION_CODE, type SimTime } from "@/lib/types";
import Link from "next/link";
import { useEffect, useState } from "react";

type MemberDetail = {
  id: string;
  name: string;
  roleId: string;
  objectivesCompleted: number;
  objectivesTotal: number;
  manualMeals: number;
  backgroundMeals: number;
};

type SquadRow = {
  id: string;
  name: string;
  memberCount: number;
  memberNames: string[];
  competitiveScore: number;
  rankLabel: string;
  rankRp: number;
  weeklyGoalDays: number;
  weeklyGoalTarget: number;
  questCount: number;
  integrityStatus: string;
  open: boolean;
  memberDetails?: MemberDetail[];
};

type EventEntry = {
  id: string;
  type: string;
  ts: number;
  note?: string;
};

type Board = {
  sessionCode: string;
  demoStarted: boolean;
  paused: boolean;
  rehearsalMode: boolean;
  humanCount: number;
  botCount: number;
  squadCount: number;
  competitionEndsAt?: number;
  competitionFinalized: boolean;
  squads: SquadRow[];
  eventLog: EventEntry[];
};

type LobbyState = {
  sessionCode: string;
  phase: "pre" | "lobby" | "reveal" | "play" | "results";
  lobbyCount: number;
  lobbyNames: string[];
  demoStarted: boolean;
  simTime?: SimTime;
};

function msToTime(ms: number) {
  if (ms <= 0) return "00:00";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1_000);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function FacilitatorPage() {
  const [code, setCode] = useState(DEFAULT_SESSION_CODE);
  const [facilitatorKey, setFacilitatorKey] = useState("");
  const [board, setBoard] = useState<Board | null>(null);
  const [lobby, setLobby] = useState<LobbyState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [acting, setActing] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const fetchBoard = async (sessionCode: string) => {
    try {
      const res = await fetch(
        `/api/facilitator?session=${encodeURIComponent(sessionCode)}`,
        facilitatorKey ? { headers: { "x-facilitator-key": facilitatorKey } } : {},
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load");
      setBoard(data as Board);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    }
    try {
      const res2 = await fetch(`/api/classroom?session=${encodeURIComponent(sessionCode)}`);
      const data2 = await res2.json();
      if (res2.ok) setLobby(data2 as LobbyState);
    } catch {
      // lobby state is optional
    }
  };

  useEffect(() => {
    void fetchBoard(code);
    const id = setInterval(() => void fetchBoard(code), 3000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, facilitatorKey]);

  const act = async (action: string) => {
    setActing(action);
    try {
      const res = await fetch("/api/facilitator", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(facilitatorKey ? { "x-facilitator-key": facilitatorKey } : {}),
        },
        body: JSON.stringify({ sessionCode: code, action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");
      setBoard(data as Board);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setActing(null);
    }
  };

  const actClassroom = async (action: string, extra?: Record<string, unknown>) => {
    setActing(`classroom-${action}`);
    try {
      const res = await fetch("/api/classroom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, sessionCode: code, ...extra }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");
      if (action === "init-lobby") {
        setLobby({ sessionCode: code, phase: "lobby", lobbyCount: 0, lobbyNames: [], demoStarted: false });
      } else if (action === "start") {
        setBoard(data as Board);
      } else if ((data as { simTime?: SimTime }).simTime) {
        // sim-timer actions return { ok, simTime } — update lobby simTime inline
        setLobby((prev) => prev ? { ...prev, simTime: (data as { simTime: SimTime }).simTime } : prev);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setActing(null);
    }
  };

  const timeLeft = board?.competitionEndsAt ? board.competitionEndsAt - now : null;
  const busy = acting !== null;

  return (
    <main className="live-stage min-h-dvh px-5 py-8 md:px-10 md:py-10">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[var(--lime)] px-3 py-1 text-xs font-extrabold text-[var(--ink-on-bright)]">
                FACILITATOR
              </span>
              {board?.rehearsalMode && (
                <span className="rounded-full border border-[var(--peach)]/60 px-3 py-1 text-xs font-bold text-[var(--peach)]">
                  REHEARSAL
                </span>
              )}
            </div>
            <p className="mt-2 font-display text-3xl text-[var(--lime)] md:text-4xl">
              Dashboard
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="w-28 rounded-2xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm font-semibold tracking-[0.14em] text-[var(--ink)]"
              aria-label="Session code"
            />
            <input
              value={facilitatorKey}
              onChange={(e) => setFacilitatorKey(e.target.value)}
              placeholder="Facilitator key (optional)"
              className="w-48 rounded-2xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm text-[var(--ink-muted)]"
            />
            <Link
              href={`/projector?s=${code}`}
              target="_blank"
              className="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] px-4 py-2 text-sm font-semibold text-[var(--ink)]"
            >
              Projector view <ArrowIcon />
            </Link>
            <Link
              href="/live"
              className="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] px-4 py-2 text-sm font-semibold text-[var(--ink)]"
            >
              Live host panel
            </Link>
          </div>
        </div>

        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

        {/* Status bar */}
        {board && (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="People" value={String(board.humanCount + board.botCount)} />
            <Stat label="Bunches" value={String(board.squadCount)} />
            <Stat
              label="Time left"
              value={
                board.competitionEndsAt && board.demoStarted
                  ? timeLeft !== null && timeLeft > 0
                    ? msToTime(timeLeft)
                    : "Ended"
                  : "—"
              }
            />
            <Stat
              label="Status"
              value={
                !board.demoStarted
                  ? "Waiting"
                  : board.competitionFinalized
                    ? "Finalized"
                    : board.paused
                      ? "Paused"
                      : "Live"
              }
              highlight={board.demoStarted && !board.paused && !board.competitionFinalized}
            />
          </div>
        )}

        {/* Controls */}
        <div className="mt-5 rounded-[24px] border border-[var(--card-border)] bg-[var(--card)] p-5">
          <p className="text-xs font-semibold text-[var(--ink-faint)]">Controls</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {!board?.demoStarted && (
              <CtrlBtn label="Start demo" action="start" acting={acting} onAct={act} accent />
            )}
            {board?.demoStarted && !board.paused && !board.competitionFinalized && (
              <CtrlBtn label="Pause" action="pause" acting={acting} onAct={act} />
            )}
            {board?.paused && (
              <CtrlBtn label="Resume" action="resume" acting={acting} onAct={act} accent />
            )}
            {board?.demoStarted && !board.competitionFinalized && (
              <CtrlBtn label="Finalize competition" action="finalize" acting={acting} onAct={act} />
            )}
            {board?.competitionFinalized && (
              <CtrlBtn label="New period" action="new-period" acting={acting} onAct={act} />
            )}
            <CtrlBtn label="Reset session" action="reset" acting={acting} onAct={act} danger />
          </div>
        </div>

        {/* Classroom mode */}
        <div className="mt-3 rounded-[24px] border border-[var(--card-border)] bg-[var(--card)] p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[var(--ink-faint)]">Classroom mode</p>
            {lobby && (
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                lobby.phase === "lobby" ? "bg-[var(--lime)]/20 text-[var(--lime)]" :
                lobby.phase === "reveal" ? "bg-blue-500/20 text-blue-400" :
                lobby.phase === "play" ? "bg-[var(--lime)]/30 text-[var(--lime)]" : "bg-white/10 text-[var(--ink-faint)]"
              }`}>
                {lobby.phase?.toUpperCase()}
              </span>
            )}
          </div>

          {lobby && (
            <div className="mt-3 rounded-[16px] bg-[var(--surface)] px-4 py-3">
              <p className="text-sm font-bold text-[var(--ink)]">
                {lobby.lobbyCount} player{lobby.lobbyCount === 1 ? "" : "s"} in lobby
              </p>
              {lobby.lobbyNames.length > 0 && (
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  {lobby.lobbyNames.join(" · ")}
                </p>
              )}
            </div>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            {(!lobby || lobby.phase === "pre" || lobby.phase === "results") && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void actClassroom("init-lobby")}
                className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-5 py-2.5 text-sm font-extrabold text-[var(--ink)] disabled:opacity-50"
              >
                {acting === "classroom-init-lobby" ? "…" : "Open lobby"}
              </button>
            )}
            {lobby?.phase === "lobby" && (
              <button
                type="button"
                disabled={busy || lobby.lobbyCount === 0}
                onClick={() => void actClassroom("start")}
                className="rounded-full bg-[var(--lime)] px-5 py-2.5 text-sm font-extrabold text-[var(--ink-on-bright)] disabled:opacity-50"
              >
                {acting === "classroom-start" ? "…" : `Start — assign ${lobby.lobbyCount} players`}
              </button>
            )}
          </div>
          <p className="mt-2 text-[11px] text-[var(--ink-faint)]">
            Open lobby → players join → Start assigns random teams + roles.
          </p>
        </div>

        {/* Simulated Calendar */}
        {lobby?.simTime && (
          <div className="mt-3 rounded-[24px] border border-[var(--card-border)] bg-[var(--card)] p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[var(--ink-faint)]">Simulated calendar</p>
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                lobby.simTime.paused ? "bg-[var(--peach)]/20 text-[var(--peach)]" : "bg-[var(--lime)]/20 text-[var(--lime)]"
              }`}>
                {lobby.simTime.paused ? "PAUSED" : "RUNNING"}
              </span>
            </div>

            {/* Day pills */}
            <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
              {["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map((day, i) => {
                const dayNum = i + 1;
                const isCurrent = dayNum === lobby.simTime!.currentDay;
                const isPast = dayNum < lobby.simTime!.currentDay;
                return (
                  <div key={day} className={`flex shrink-0 flex-col items-center rounded-[14px] px-3 py-2.5 text-center ${
                    isCurrent ? "bg-[var(--lime)] text-[var(--ink-on-bright)]" :
                    isPast ? "bg-[var(--surface)] text-[var(--ink-faint)]" :
                    "border border-[var(--line)] bg-transparent text-[var(--ink-faint)]"
                  }`}>
                    <p className="text-[10px] font-bold">{day}</p>
                    {isCurrent && (
                      <p className="mt-0.5 text-[10px] font-bold">
                        {(() => {
                          const s = lobby.simTime!;
                          const totalSecs = Math.floor(s.msToDayEnd / 1000);
                          const m = Math.floor(totalSecs / 60);
                          const sec = totalSecs % 60;
                          return `${m}:${String(sec).padStart(2,"0")}`;
                        })()}
                      </p>
                    )}
                    {isPast && <p className="mt-0.5 text-[8px]">done</p>}
                  </div>
                );
              })}
            </div>

            {/* Sim timer controls */}
            <div className="mt-3 flex flex-wrap gap-2">
              {lobby.simTime.paused ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void actClassroom("sim-resume")}
                  className="rounded-full bg-[var(--lime)] px-4 py-2 text-xs font-extrabold text-[var(--ink-on-bright)] disabled:opacity-50"
                >
                  {acting === "classroom-sim-resume" ? "…" : "▶ Resume day"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void actClassroom("sim-pause")}
                  className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-xs font-extrabold text-[var(--ink)] disabled:opacity-50"
                >
                  {acting === "classroom-sim-pause" ? "…" : "⏸ Pause day"}
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => void actClassroom("sim-extend-30")}
                className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)] disabled:opacity-50"
              >
                {acting === "classroom-sim-extend-30" ? "…" : "+30s"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void actClassroom("sim-extend-60")}
                className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-xs font-bold text-[var(--ink)] disabled:opacity-50"
              >
                {acting === "classroom-sim-extend-60" ? "…" : "+60s"}
              </button>
              {lobby.simTime.currentDay < 7 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void actClassroom("sim-next-day")}
                  className="rounded-full border border-[var(--peach)]/60 bg-transparent px-4 py-2 text-xs font-bold text-[var(--peach)] disabled:opacity-50"
                >
                  {acting === "classroom-sim-next-day" ? "…" : `Skip to ${["Tue","Wed","Thu","Fri","Sat","Sun","—"][lobby.simTime.currentDay - 1]}`}
                </button>
              )}
            </div>
            <p className="mt-2 text-[11px] text-[var(--ink-faint)]">
              Day {lobby.simTime.currentDay} of 7 · Week {lobby.simTime.weekNumber} · {lobby.simTime.totalDayMs / 1000}s per day
            </p>
          </div>
        )}

        {/* Squad grid */}
        {board && board.squads.length > 0 && (
          <>
            <p className="mt-7 font-display text-xl text-[var(--ink)]">Bunches</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {board.squads.map((sq, idx) => (
                <div
                  key={sq.id}
                  className="rounded-[24px] border border-[var(--card-border)] bg-[var(--card)] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] text-xs font-extrabold text-[var(--ink)]">
                        {idx + 1}
                      </span>
                      <p className="font-display text-lg text-[var(--ink)]">{sq.name}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[var(--lime)] px-2 py-0.5 text-xs font-bold text-[var(--ink-on-bright)]">
                      {sq.competitiveScore}pts
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--ink-faint)]">
                    {sq.rankLabel} · {sq.weeklyGoalDays}/{sq.weeklyGoalTarget} goal-days
                    {sq.integrityStatus !== "ok" && (
                      <span className={`ml-2 font-bold ${sq.integrityStatus === "disqualified" ? "text-red-400" : "text-amber-400"}`}>
                        · {sq.integrityStatus === "disqualified" ? "DQ'd" : "Under review"}
                      </span>
                    )}
                    {sq.open && <span className="ml-2 text-[var(--lime)]">· Open</span>}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {sq.memberNames.map((name) => (
                      <span
                        key={name}
                        className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--ink)]"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                  {sq.memberDetails && sq.memberDetails.length > 0 && (
                    <div className="mt-3 overflow-hidden rounded-[14px] border border-[var(--line)]">
                      <table className="w-full text-[10px]">
                        <thead>
                          <tr className="border-b border-[var(--line)] bg-[var(--surface)]">
                            <th className="px-2.5 py-1.5 text-left font-semibold text-[var(--ink-faint)]">Member</th>
                            <th className="px-2.5 py-1.5 text-left font-semibold text-[var(--ink-faint)]">Role</th>
                            <th className="px-2.5 py-1.5 text-center font-semibold text-[var(--ink-faint)]">Obj</th>
                            <th className="px-2.5 py-1.5 text-center font-semibold text-[var(--ink-faint)]">Manual</th>
                            <th className="px-2.5 py-1.5 text-center font-semibold text-[var(--ink-faint)]">BG</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sq.memberDetails.map((m) => (
                            <tr key={m.id} className="border-b border-[var(--line)] last:border-0">
                              <td className="px-2.5 py-1.5 font-semibold text-[var(--ink)]">{m.name}</td>
                              <td className="px-2.5 py-1.5 text-[var(--ink-muted)]">{m.roleId}</td>
                              <td className="px-2.5 py-1.5 text-center text-[var(--ink)]">
                                <span className={m.objectivesCompleted === m.objectivesTotal && m.objectivesTotal > 0 ? "text-[var(--lime)]" : ""}>
                                  {m.objectivesCompleted}/{m.objectivesTotal}
                                </span>
                              </td>
                              <td className="px-2.5 py-1.5 text-center text-[var(--ink)]">{m.manualMeals}</td>
                              <td className="px-2.5 py-1.5 text-center text-[var(--ink-faint)]">{m.backgroundMeals}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {board && board.squads.length === 0 && (
          <div className="mt-5 rounded-[24px] border border-[var(--card-border)] bg-[var(--card)] p-6 text-sm text-[var(--ink-muted)]">
            No bunches yet. Load a classroom scenario or wait for participants to join at{" "}
            <strong className="text-[var(--ink)]">/</strong>.
          </div>
        )}

        {/* Event log */}
        {board && board.eventLog.length > 0 && (
          <div className="mt-7">
            <p className="font-display text-xl text-[var(--ink)]">Event log</p>
            <div className="mt-3 rounded-[20px] border border-[var(--card-border)] bg-[var(--card)] px-4 py-3">
              <div className="space-y-1.5">
                {board.eventLog.slice(0, 15).map((e) => (
                  <div key={e.id} className="flex items-baseline justify-between gap-4 text-xs">
                    <span className="font-semibold text-[var(--ink)]">{e.type}</span>
                    {e.note && (
                      <span className="min-w-0 flex-1 truncate text-[var(--ink-muted)]">{e.note}</span>
                    )}
                    <span className="shrink-0 text-[var(--ink-faint)]">
                      {new Date(e.ts).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Footer links */}
        <div className="mt-8 text-xs text-[var(--ink-faint)]">
          Projector:{" "}
          <Link href={`/projector?s=${code}`} target="_blank" className="underline">
            /projector?s={code}
          </Link>
          {" "}· Player app:{" "}
          <Link href="/" className="underline">
            /
          </Link>
          {" "}· Scenario tool:{" "}
          <Link href="/scenario" className="underline">
            /scenario
          </Link>
        </div>
      </div>
    </main>
  );
}

function Stat({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-[20px] border border-[var(--card-border)] bg-[var(--card)] px-4 py-4">
      <p className="text-xs font-semibold text-[var(--ink-faint)]">{label}</p>
      <p
        className={`mt-1.5 font-display text-2xl ${highlight ? "text-[var(--lime)]" : "text-[var(--ink)]"}`}
      >
        {value}
      </p>
    </div>
  );
}

function CtrlBtn({
  label,
  action,
  acting,
  onAct,
  accent,
  danger,
}: {
  label: string;
  action: string;
  acting: string | null;
  onAct: (a: string) => void;
  accent?: boolean;
  danger?: boolean;
}) {
  const busy = acting !== null;
  const active = acting === action;
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => onAct(action)}
      className={`rounded-full px-5 py-2.5 text-sm font-extrabold disabled:opacity-50 ${
        danger
          ? "border border-red-500/40 text-red-400"
          : accent
            ? "bg-[var(--lime)] text-[var(--ink-on-bright)]"
            : "border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
      }`}
    >
      {active ? "…" : label}
    </button>
  );
}
