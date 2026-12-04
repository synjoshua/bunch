"use client";

import { DEFAULT_SESSION_CODE } from "@/lib/types";
import { useEffect, useRef, useState } from "react";

type SquadCard = {
  id: string;
  name: string;
  position: number;
  memberCount: number;
  memberNames: string[];
  weeklyGoalDays: number;
  weeklyGoalTarget: number;
  questCount: number;
  questTarget: number;
  rankLabel: string;
  rankRp: number;
  competitiveScore: number;
  integrityStatus?: string;
};

type Board = {
  sessionCode: string;
  demoStarted: boolean;
  squadCount: number;
  squads: SquadCard[];
};

function PositionMedal({ position }: { position: number }) {
  const bg =
    position === 1
      ? "#F5C518"
      : position === 2
        ? "#C0C7D1"
        : position === 3
          ? "#CD7F32"
          : "rgba(255,255,255,0.1)";
  const color = position <= 3 ? "#17151f" : "var(--ink-muted)";
  return (
    <span
      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-2xl font-extrabold"
      style={{ background: bg, color }}
    >
      {position}
    </span>
  );
}

function ProgressBar({
  value,
  max,
  tone = "lime",
}: {
  value: number;
  max: number;
  tone?: "lime" | "sky";
}) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="h-2 overflow-hidden rounded-full bg-white/10">
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{
          width: `${pct}%`,
          background: tone === "lime" ? "var(--lime)" : "#7dd3fc",
        }}
      />
    </div>
  );
}

export default function ProjectorPage() {
  const [code, setCode] = useState<string | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [now, setNow] = useState(Date.now());
  const rankedUp = useRef<Map<string, NodeJS.Timeout>>(new Map());
  const [flashIds, setFlashIds] = useState<Set<string>>(new Set());
  const prevScores = useRef<Map<string, number>>(new Map());

  // Pull session code from URL ?s= param
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setCode(params.get("s")?.toUpperCase() ?? DEFAULT_SESSION_CODE);
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!code) return;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(
          `/api/live?session=${encodeURIComponent(code)}`,
        );
        if (!res.ok) return;
        const data = (await res.json()) as Board;
        if (cancelled) return;

        // Flash cards that just moved up in score
        for (const sq of data.squads) {
          const prev = prevScores.current.get(sq.id);
          if (prev !== undefined && sq.competitiveScore > prev) {
            setFlashIds((f) => new Set(f).add(sq.id));
            const existing = rankedUp.current.get(sq.id);
            if (existing) clearTimeout(existing);
            const t = setTimeout(() => {
              setFlashIds((f) => {
                const n = new Set(f);
                n.delete(sq.id);
                return n;
              });
              rankedUp.current.delete(sq.id);
            }, 2500);
            rankedUp.current.set(sq.id, t);
          }
          prevScores.current.set(sq.id, sq.competitiveScore);
        }
        setBoard(data);
      } catch {
        // silent
      }
    };
    void load();
    const id = setInterval(() => void load(), 2000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [code]);

  useEffect(() => {
    const timers = rankedUp.current;
    return () => {
      for (const t of timers.values()) clearTimeout(t);
    };
  }, []);

  void now;

  if (!code) return null;

  const squads = board?.squads ?? [];
  const waiting = !board?.demoStarted;

  return (
    <main
      className="live-stage min-h-dvh"
      style={{ padding: "clamp(24px, 3vw, 48px)" }}
    >
      {/* Header */}
      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <span
            className="font-display text-[var(--lime)]"
            style={{ fontSize: "clamp(28px, 4vw, 48px)" }}
          >
            bunch live
          </span>
          <span
            className="font-semibold text-[var(--ink-muted)]"
            style={{ fontSize: "clamp(14px, 1.6vw, 20px)" }}
          >
            {code}
          </span>
        </div>
        <span
          className={`rounded-full px-4 py-1.5 font-bold ${
            waiting
              ? "bg-[var(--surface)] text-[var(--ink-muted)]"
              : "bg-[var(--lime)] text-[var(--ink-on-bright)]"
          }`}
          style={{ fontSize: "clamp(12px, 1.2vw, 16px)" }}
        >
          {waiting ? "Waiting for start" : "Competition live"}
        </span>
      </div>

      {/* Squad grid */}
      {squads.length === 0 ? (
        <div
          className="flex items-center justify-center rounded-[32px] border border-[var(--line)] bg-[var(--card)] text-[var(--ink-muted)]"
          style={{ minHeight: "60vh", fontSize: "clamp(16px, 2vw, 24px)" }}
        >
          Waiting for bunches to form…
        </div>
      ) : (
        <div
          className="grid gap-4"
          style={{
            gridTemplateColumns: `repeat(${Math.min(squads.length, 4)}, 1fr)`,
          }}
        >
          {squads.map((sq) => {
            const flashing = flashIds.has(sq.id);
            return (
              <article
                key={sq.id}
                className="rounded-[28px] border bg-[var(--card)] transition-all duration-500"
                style={{
                  padding: "clamp(16px, 2vw, 28px)",
                  borderColor: flashing
                    ? "rgba(223,255,131,0.6)"
                    : "var(--card-border)",
                  boxShadow: flashing
                    ? "0 0 40px rgba(223,255,131,0.2)"
                    : undefined,
                }}
              >
                {/* Position + name */}
                <div className="flex items-center gap-3">
                  {sq.position > 0 && <PositionMedal position={sq.position} />}
                  <div className="min-w-0">
                    <h2
                      className="truncate font-display text-[var(--ink)]"
                      style={{ fontSize: "clamp(20px, 2.4vw, 32px)" }}
                    >
                      {sq.name}
                    </h2>
                    <p
                      className="text-[var(--ink-muted)]"
                      style={{ fontSize: "clamp(11px, 1.1vw, 15px)" }}
                    >
                      {sq.rankLabel} · {sq.memberCount} members
                    </p>
                  </div>
                  <span
                    className="ml-auto shrink-0 rounded-full bg-[var(--lime)] font-extrabold text-[var(--ink-on-bright)]"
                    style={{
                      padding: "4px 12px",
                      fontSize: "clamp(14px, 1.6vw, 20px)",
                    }}
                  >
                    {sq.competitiveScore}pts
                  </span>
                </div>

                {/* Goal-days */}
                <div style={{ marginTop: "clamp(12px, 1.6vw, 20px)" }}>
                  <p
                    className="font-semibold text-[var(--ink-faint)]"
                    style={{ fontSize: "clamp(10px, 1vw, 13px)" }}
                  >
                    Goal-days
                  </p>
                  <p
                    className="font-display text-[var(--ink)]"
                    style={{ fontSize: "clamp(22px, 2.8vw, 40px)" }}
                  >
                    {sq.weeklyGoalDays}
                    <span className="text-[var(--ink-faint)]">/{sq.weeklyGoalTarget}</span>
                  </p>
                  <div style={{ marginTop: "clamp(4px, 0.5vw, 8px)" }}>
                    <ProgressBar value={sq.weeklyGoalDays} max={sq.weeklyGoalTarget} />
                  </div>
                </div>

                {/* Shared meals */}
                <div style={{ marginTop: "clamp(10px, 1.2vw, 16px)" }}>
                  <p
                    className="font-semibold text-[var(--ink-faint)]"
                    style={{ fontSize: "clamp(10px, 1vw, 13px)" }}
                  >
                    Shared meals
                  </p>
                  <p
                    className="font-semibold text-[var(--ink)]"
                    style={{ fontSize: "clamp(14px, 1.4vw, 18px)" }}
                  >
                    {sq.questCount}/{sq.questTarget}
                  </p>
                  <div style={{ marginTop: "clamp(4px, 0.5vw, 6px)" }}>
                    <ProgressBar value={sq.questCount} max={sq.questTarget} tone="sky" />
                  </div>
                </div>

                {/* Member names */}
                <p
                  className="mt-3 leading-relaxed text-[var(--ink-muted)]"
                  style={{ fontSize: "clamp(10px, 1vw, 13px)" }}
                >
                  {sq.memberNames.join(" · ") || "—"}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
