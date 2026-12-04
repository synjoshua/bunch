"use client";

import { ProgressBar } from "@/components/ui";
import { DEFAULT_SESSION_CODE, SQUAD_SIZE, type LiveSquadCard } from "@/lib/types";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type LiveBoard = {
  sessionCode: string;
  humanCount: number;
  squadCount: number;
  demoStarted: boolean;
  seatsFilled: number;
  seatsTarget: number;
  squads: LiveSquadCard[];
};

export default function LivePage() {
  const [code, setCode] = useState(DEFAULT_SESSION_CODE);
  const [board, setBoard] = useState<LiveBoard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [filling, setFilling] = useState(false);
  const [rankedUp, setRankedUp] = useState<Map<string, string>>(new Map());
  const prevRankLabels = useRef<Map<string, string>>(new Map());
  const rankUpTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(
          `/api/live?session=${encodeURIComponent(code || DEFAULT_SESSION_CODE)}`,
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load");
        if (!cancelled) {
          setBoard(data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load");
        }
      }
    };
    void load();
    const id = window.setInterval(() => void load(), 2000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [code]);

  // Detect squad rank-tier upgrades between polls.
  useEffect(() => {
    if (!board) return;
    const rankOrder: Record<string, number> = { Bronze: 0, Silver: 1, Gold: 2, Platinum: 3 };
    for (const squad of board.squads) {
      const prev = prevRankLabels.current.get(squad.id);
      if (prev !== undefined && prev !== squad.rankLabel) {
        if ((rankOrder[squad.rankLabel] ?? -1) > (rankOrder[prev] ?? -1)) {
          setRankedUp((m) => new Map(m).set(squad.id, squad.rankLabel));
          const existing = rankUpTimers.current.get(squad.id);
          if (existing) clearTimeout(existing);
          const t = setTimeout(() => {
            setRankedUp((m) => { const n = new Map(m); n.delete(squad.id); return n; });
            rankUpTimers.current.delete(squad.id);
          }, 8000);
          rankUpTimers.current.set(squad.id, t);
        }
      }
      prevRankLabels.current.set(squad.id, squad.rankLabel);
    }
  }, [board]);

  // Clean up timers on unmount.
  useEffect(() => {
    const timers = rankUpTimers.current;
    return () => { for (const t of timers.values()) clearTimeout(t); };
  }, []);

  const reset = async () => {
    if (!window.confirm(`Reset session ${code}? Everyone will need to rejoin.`)) {
      return;
    }
    await fetch(`/api/live?session=${encodeURIComponent(code)}`, {
      method: "DELETE",
    });
  };

  const start = async () => {
    setStarting(true);
    try {
      const res = await fetch("/api/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionCode: code, action: "start" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start");
      setBoard(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start");
    } finally {
      setStarting(false);
    }
  };

  // TEMP — remove autofill before real class demo
  const autofill = async () => {
    setFilling(true);
    try {
      const res = await fetch("/api/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionCode: code,
          action: "autofill",
          targetPeople: 12,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not autofill");
      setBoard(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not autofill");
    } finally {
      setFilling(false);
    }
  };

  const waiting = board ? !board.demoStarted : true;

  return (
    <main className="live-stage min-h-dvh px-5 py-8 md:px-10 md:py-10">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-display text-4xl text-[var(--lime)] md:text-5xl">
              bunch live
            </p>
            <p className="mt-2 max-w-xl text-sm text-[var(--ink-muted)] md:text-base">
              {waiting
                ? "Waiting room — let everyone join a bunch, then start the demo."
                : "Demo is live. Watch bunches log meals and climb ranks."}{" "}
              Code{" "}
              <span className="font-semibold text-[var(--ink)]">
                {board?.sessionCode ?? code}
              </span>
              .
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="rounded-2xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm font-semibold tracking-[0.14em] text-[var(--ink)]"
              aria-label="Session code"
            />
            <Link
              href="/"
              className="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] px-4 py-2 text-sm font-semibold text-[var(--ink)]"
            >
              Player app
            </Link>
            <Link
              href={`/facilitator?s=${code || "BUNCH"}`}
              className="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] px-4 py-2 text-sm font-semibold text-[var(--ink)]"
            >
              Facilitator
            </Link>
            <Link
              href={`/projector?s=${code || "BUNCH"}`}
              target="_blank"
              className="rounded-2xl border border-[var(--card-border)] bg-[var(--card)] px-4 py-2 text-sm font-semibold text-[var(--ink)]"
            >
              Projector ↗
            </Link>
            <button
              type="button"
              onClick={() => void reset()}
              className="rounded-2xl px-4 py-2 text-sm font-semibold text-[var(--ink-muted)]"
            >
              Reset session
            </button>
          </div>
        </div>

        {waiting ? (
          <div className="mt-6 rounded-[28px] border border-[var(--lime)]/35 bg-[var(--lime)]/10 p-5 md:p-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm font-semibold text-[var(--ink-on-bright)]/80">
                  Host control
                </p>
                <p className="mt-1 font-display text-2xl text-[var(--ink-on-bright)] md:text-3xl">
                  {board?.humanCount ?? 0} people seated ·{" "}
                  {board?.squadCount ?? 0} bunches
                </p>
                <p className="mt-1 text-sm text-[var(--ink-on-bright)]/80">
                  Start when groups look ready (e.g. 12 people → 3 bunches of 4).
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={filling}
                  onClick={() => void autofill()}
                  className="rounded-full bg-white px-5 py-3.5 text-sm font-extrabold text-[var(--ink-on-bright)] disabled:opacity-50"
                >
                  {filling ? "Filling…" : "Autofill room (test)"}
                </button>
                <button
                  type="button"
                  disabled={starting || (board?.humanCount ?? 0) < 1}
                  onClick={() => void start()}
                  className="rounded-full bg-[var(--ink-on-bright)] px-6 py-3.5 text-base font-extrabold text-[var(--lime)] disabled:opacity-50"
                >
                  {starting ? "Starting…" : "Start demo"}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-6 rounded-[24px] border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--ink-muted)]">
            Demo started. Players left the waiting room and can log meals.
          </div>
        )}

        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="People in room" value={String(board?.humanCount ?? 0)} />
          <Stat label="Bunches" value={String(board?.squadCount ?? 0)} />
          <Stat
            label={waiting ? "Seats per bunch" : "Top quest"}
            value={
              waiting
                ? String(SQUAD_SIZE)
                : board?.squads[0]
                  ? `${Math.max(...board.squads.map((s) => s.questCount), 0)}/12`
                  : "0/12"
            }
          />
          <Stat
            label="Status"
            value={waiting ? "Waiting" : "Live"}
            subtle
          />
        </div>

        {error ? (
          <p className="mt-4 text-sm text-red-400">{error}</p>
        ) : null}

        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {(board?.squads ?? []).length === 0 ? (
            <div className="rounded-[28px] border border-[var(--card-border)] bg-[var(--card)] p-6 text-[var(--ink-muted)] shadow-sm sm:col-span-2 xl:col-span-3">
              Waiting for the first people to join. Ask the room to open the
              player app, enter a name, and use code{" "}
              <strong className="text-[var(--ink)]">{code || "BUNCH"}</strong>.
            </div>
          ) : (
            board?.squads.map((squad) => (
              <SquadCard
                key={squad.id}
                squad={squad}
                waiting={waiting}
                newRankLabel={rankedUp.get(squad.id)}
              />
            ))
          )}
        </div>
      </div>
    </main>
  );
}

function PositionBadge({ position }: { position: number }) {
  const styles =
    position === 1
      ? "bg-[#F5C518] text-[#17151f]"
      : position === 2
        ? "bg-[#C0C7D1] text-[#17151f]"
        : position === 3
          ? "bg-[#CD7F32] text-white"
          : "bg-white/10 text-[var(--ink-muted)]";
  return (
    <span
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${styles}`}
    >
      {position}
    </span>
  );
}

function Stat({
  label,
  value,
  subtle,
}: {
  label: string;
  value: string;
  subtle?: boolean;
}) {
  return (
    <div className="rounded-[24px] border border-[var(--card-border)] bg-[var(--card)] px-4 py-4 shadow-sm">
      <p className="text-xs font-semibold text-[var(--ink-faint)]">
        {label}
      </p>
      <p
        className={`mt-2 font-display ${
          subtle ? "text-xl" : "text-3xl"
        } text-[var(--ink)]`}
      >
        {value}
      </p>
    </div>
  );
}

function SquadCard({
  squad,
  waiting,
  newRankLabel,
}: {
  squad: LiveSquadCard;
  waiting: boolean;
  newRankLabel?: string;
}) {
  const open = Math.max(0, SQUAD_SIZE - squad.memberCount);

  if (waiting) {
    return (
      <article className="rounded-[28px] border border-[var(--card-border)] bg-[var(--card)] p-5 shadow-[0_12px_40px_rgba(0,0,0,0.28)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl text-[var(--ink)]">{squad.name}</h2>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              {squad.memberCount}/{SQUAD_SIZE} seated
              {open > 0 ? ` · ${open} open` : " · full"}
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-bold ${
              open === 0
                ? "bg-[var(--lime)] text-[var(--ink-on-bright)]"
                : "bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)]"
            }`}
          >
            {open === 0 ? "Ready" : "Filling"}
          </span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {squad.memberNames.map((name) => (
            <span
              key={name}
              className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--ink)]"
            >
              {name}
            </span>
          ))}
          {Array.from({ length: open }).map((_, i) => (
            <span
              key={`open-${i}`}
              className="rounded-full border border-dashed border-white/20 px-3 py-1 text-xs text-[var(--ink-faint)]"
            >
              open seat
            </span>
          ))}
        </div>
      </article>
    );
  }

  return (
    <article
      className="rounded-[28px] border bg-[var(--card)] p-5 shadow-[0_12px_40px_rgba(0,0,0,0.28)]"
      style={
        newRankLabel
          ? { borderColor: "rgba(223,255,131,0.5)", boxShadow: "0 12px 40px rgba(0,0,0,0.28), 0 0 32px rgba(223,255,131,0.18)" }
          : undefined
      }
    >
      {newRankLabel && (
        <div className="mb-4 flex items-center justify-center gap-2 rounded-2xl bg-[var(--lime)] px-3 py-2">
          <span className="text-sm font-extrabold text-[var(--ink-on-bright)]">
            ↑ Ranked up to {newRankLabel}!
          </span>
        </div>
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          {squad.position > 0 && <PositionBadge position={squad.position} />}
          <div>
            <h2 className="font-display text-2xl text-[var(--ink)]">{squad.name}</h2>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              {squad.memberCount} members · {squad.rankLabel}
            </p>
          </div>
        </div>
        <span className="rounded-full bg-[var(--lime)] px-2.5 py-1 text-xs font-bold text-[var(--ink-on-bright)]">
          {squad.competitiveScore}pts
        </span>
      </div>

      <p className="mt-4 text-xs font-semibold text-[var(--ink-faint)]">
        Goal-days
      </p>
      <p className="font-display text-2xl text-[var(--ink)]">
        {squad.weeklyGoalDays}/{squad.weeklyGoalTarget}
      </p>
      <ProgressBar
        className="mt-2"
        value={squad.weeklyGoalDays}
        max={Math.max(1, squad.weeklyGoalTarget)}
      />

      <p className="mt-4 text-xs font-semibold text-[var(--ink-faint)]">
        Shared meals
      </p>
      <p className="text-sm font-semibold text-[var(--ink)]">
        {squad.questCount}/{squad.questTarget}
      </p>
      <ProgressBar
        className="mt-2"
        value={squad.questCount}
        max={squad.questTarget}
        tone="sky"
      />

      <p className="mt-4 text-xs leading-relaxed text-[var(--ink-muted)]">
        {squad.memberNames.join(" · ") || "Seats filling…"}
      </p>
    </article>
  );
}
