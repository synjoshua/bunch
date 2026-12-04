"use client";

import { Avatar, Button, ProgressBar, SectionCard } from "@/components/ui";
import { useBunch } from "@/lib/bunch-context";
import { DEFAULT_RANK_RP, TITLES, rankFromRp, type TitleId } from "@/lib/types";
import { Bell, BellOff, CalendarDays, Camera, LogOut, Trophy, X } from "lucide-react";
import { useCallback, useRef, useState } from "react";

// ── Avatar crop helpers ────────────────────────────────────────────────────

function compressToSquare(
  src: string,
  cropX: number,
  cropY: number,
  cropSize: number,
  outputSize = 128,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = outputSize;
      canvas.height = outputSize;
      const ctx = canvas.getContext("2d");
      if (!ctx) { reject(new Error("No canvas context")); return; }
      ctx.drawImage(img, cropX, cropY, cropSize, cropSize, 0, 0, outputSize, outputSize);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = reject;
    img.src = src;
  });
}

// ── Title progress hints ────────────────────────────────────────────────────

function progressHint(tid: TitleId, progress: number): { current: number; max: number; label: string } | null {
  switch (tid) {
    case "protein-maxxer":    return { current: Math.min(progress, 3),  max: 3,  label: "consecutive goal days" };
    case "big-back":          return { current: Math.min(progress, 3),  max: 3,  label: "meals logged" };
    case "locked-tf-in":      return { current: Math.min(progress, 5),  max: 5,  label: "consecutive goal days" };
    case "glazer":            return { current: Math.min(progress, 8),  max: 8,  label: "unique teammates reacted to" };
    case "unemployed":        return { current: Math.min(progress, 15), max: 15, label: "chat messages sent" };
    case "meat-rider":        return { current: Math.min(progress, 10), max: 10, label: "meals shared" };
    case "generational-carry":return { current: Math.min(progress, 2),  max: 2,  label: "competition wins" };
    case "chronically-online":return { current: Math.min(progress, 7),  max: 7,  label: "consecutive days" };
    default:                  return null;
  }
}

// ── Crop modal ─────────────────────────────────────────────────────────────

function AvatarCropModal({
  src,
  onConfirm,
  onCancel,
}: {
  src: string;
  onConfirm: (cropped: string) => void;
  onCancel: () => void;
}) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);
  const [imgSize, setImgSize] = useState({ w: 1, h: 1 });
  const [loading, setLoading] = useState(false);

  const CROP_SIZE = 220;

  const clampOffset = useCallback((dx: number, dy: number, iw: number, ih: number) => {
    const maxX = Math.max(0, iw - CROP_SIZE);
    const maxY = Math.max(0, ih - CROP_SIZE);
    return { x: Math.max(0, Math.min(dx, maxX)), y: Math.max(0, Math.min(dy, maxY)) };
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStart.current = { px: e.clientX, py: e.clientY, ox: offset.x, oy: offset.y };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging || !dragStart.current) return;
    const dx = dragStart.current.ox - (e.clientX - dragStart.current.px);
    const dy = dragStart.current.oy - (e.clientY - dragStart.current.py);
    setOffset(clampOffset(dx, dy, imgSize.w, imgSize.h));
  };

  const handlePointerUp = () => { setDragging(false); dragStart.current = null; };

  const handleConfirm = async () => {
    setLoading(true);
    try {
      const scale = imgSize.w > 0 ? (imgSize.w / (typeof window !== "undefined" ? Math.min(window.innerWidth - 48, 340) : 340)) : 1;
      const dataUrl = await compressToSquare(src, offset.x * scale, offset.y * scale, CROP_SIZE * scale);
      onConfirm(dataUrl);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-6" style={{ backdropFilter: "blur(4px)" }}>
      <div className="w-full max-w-sm rounded-[28px] bg-[var(--card-solid)] p-5">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-bold text-[var(--ink)]">Drag to reposition</p>
          <button type="button" onClick={onCancel} className="rounded-full p-1.5 text-[var(--ink-muted)]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div
          className="relative overflow-hidden rounded-[20px] select-none"
          style={{ width: "100%", paddingBottom: "100%", cursor: dragging ? "grabbing" : "grab" }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt=""
            draggable={false}
            onLoad={(e) => {
              const img = e.currentTarget;
              setImgSize({ w: img.naturalWidth, h: img.naturalHeight });
            }}
            style={{
              position: "absolute",
              transform: `translate(${-offset.x}px, ${-offset.y}px)`,
              maxWidth: "none",
              userSelect: "none",
              pointerEvents: "none",
            }}
          />
        </div>
        <p className="mt-2 text-center text-[11px] text-[var(--ink-faint)]">Drag to frame your photo</p>
        <div className="mt-4 flex gap-2">
          <Button className="flex-1" variant="secondary" onClick={onCancel}>Cancel</Button>
          <Button className="flex-1" variant="lime" disabled={loading} onClick={() => void handleConfirm()}>
            {loading ? "Saving…" : "Save photo"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Main screen ─────────────────────────────────────────────────────────────

export function ProfileScreen() {
  const { you, squad, sessionCode, goTo, leaveSession, equipTitle, setAnnouncementsEnabled, uploadAvatar } =
    useBunch();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  if (!you || !squad) return null;

  const people = squad.members.filter((m) => !m.isBot);
  const rank = rankFromRp(squad.rankRp ?? DEFAULT_RANK_RP);
  const proteinPct = Math.min(
    100,
    Math.round((you.personalProtein / Math.max(1, you.proteinTarget)) * 100),
  );

  const unlockedTitles = squad.myUnlockedTitles ?? [];
  const equippedTitle = squad.myEquippedTitle ?? null;
  const myXp = squad.myXp ?? 0;
  const announcementsEnabled = squad.myAnnouncementsEnabled !== false;
  const titleProgress = squad.myTitleProgress ?? {};

  const ALL_TITLE_IDS = Object.keys(TITLES) as TitleId[];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setCropSrc(ev.target?.result as string);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleCropConfirm = async (dataUrl: string) => {
    setCropSrc(null);
    setUploadingAvatar(true);
    await uploadAvatar(dataUrl);
    setUploadingAvatar(false);
  };

  const handleRemoveAvatar = async () => {
    setUploadingAvatar(true);
    await uploadAvatar(null);
    setUploadingAvatar(false);
  };

  return (
    <>
      {cropSrc && (
        <AvatarCropModal
          src={cropSrc}
          onConfirm={(dataUrl) => void handleCropConfirm(dataUrl)}
          onCancel={() => setCropSrc(null)}
        />
      )}

      <div className="px-5 pb-8 pt-6 animate-rise">
        <p className="text-sm font-semibold text-[var(--peach)]">
          Your profile
        </p>
        <div className="mt-3 flex items-center gap-3">
          <div className="relative shrink-0">
            <Avatar short={you.short} color={you.color} size="lg" ring avatarUrl={you.avatarUrl} />
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
              className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--lime)] text-[var(--ink-on-bright)] disabled:opacity-60"
            >
              <Camera className="h-3 w-3" strokeWidth={2.5} />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-3xl leading-none text-[var(--ink)]">
              {you.name}
            </h1>
            {equippedTitle && (
              <p className="mt-0.5 text-sm font-semibold text-[var(--lime)]">
                {TITLES[equippedTitle].emoji} {TITLES[equippedTitle].name}
              </p>
            )}
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              {squad.name} · code {sessionCode}
            </p>
            {you.avatarUrl && (
              <button
                type="button"
                onClick={() => void handleRemoveAvatar()}
                className="mt-0.5 text-[10px] text-[var(--ink-faint)] underline"
              >
                Remove photo
              </button>
            )}
          </div>
        </div>

        <SectionCard className="mt-5 p-4" glass={false}>
          <p className="text-xs font-semibold text-[var(--ink-faint)]">
            Today&apos;s protein
          </p>
          <p className="mt-1 font-display text-3xl text-[var(--ink)]">
            {Math.min(you.personalProtein, you.proteinTarget + 40)}
            <span className="text-lg text-[var(--ink-muted)]">
              /{you.proteinTarget}g
            </span>
          </p>
          <ProgressBar
            className="mt-3"
            value={you.personalProtein}
            max={Math.max(1, you.proteinTarget)}
            tone="amber"
          />
          <p className="mt-2 text-xs text-[var(--ink-muted)]">
            {you.mealLogged
              ? you.goalDayComplete
                ? "Goal-day complete — nice work."
                : `${proteinPct}% of today's target`
              : "Log a meal to start today's goal."}
          </p>
          {!you.mealLogged ? (
            <Button
              className="mt-3 w-full rounded-full"
              variant="lime"
              onClick={() => goTo("log")}
            >
              Log a meal
            </Button>
          ) : null}
        </SectionCard>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <SectionCard className="p-4" glass={false}>
            <Trophy className="h-4 w-4 text-[var(--lime)]" />
            <p className="mt-2 text-xs text-[var(--ink-faint)]">Bunch medal</p>
            <p className="font-display text-xl text-[var(--ink)]">{rank.label}</p>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {squad.rankRp ?? 0} RP
              {rank.reward > 0
                ? " · gift card unlocked"
                : " · earn RP to climb"}
            </p>
          </SectionCard>
          <SectionCard className="p-4" glass={false}>
            <CalendarDays className="h-4 w-4 text-[var(--peach)]" />
            <p className="mt-2 text-xs text-[var(--ink-faint)]">Your week</p>
            <p className="font-display text-xl text-[var(--ink)]">
              {you.goalDaysDone}/{you.goalDaysPlanned}
            </p>
            <p className="text-[11px] text-[var(--ink-muted)]">goal-days done</p>
          </SectionCard>
        </div>

        {/* ── Titles ── */}
        <SectionCard className="mt-3 p-4" glass={false}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-[var(--ink)]">Your titles</p>
              <p className="text-[11px] text-[var(--ink-muted)]">
                {unlockedTitles.length}/{ALL_TITLE_IDS.length} unlocked · {myXp} XP
              </p>
            </div>
            <button
              type="button"
              onClick={() => void setAnnouncementsEnabled(!announcementsEnabled)}
              className="flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-[10px] font-semibold text-[var(--ink-muted)]"
              title={announcementsEnabled ? "Disable Bunch Bot announcements" : "Enable Bunch Bot announcements"}
            >
              {announcementsEnabled ? <Bell className="h-3 w-3" /> : <BellOff className="h-3 w-3" />}
              {announcementsEnabled ? "Alerts on" : "Alerts off"}
            </button>
          </div>

          {unlockedTitles.length > 0 && (
            <div className="mt-3 space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-faint)]">Unlocked</p>
              {unlockedTitles.map((tid) => {
                const def = TITLES[tid];
                const isEquipped = equippedTitle === tid;
                return (
                  <div
                    key={tid}
                    className={`flex items-center gap-2.5 rounded-[14px] border px-3 py-2 ${
                      isEquipped
                        ? "border-[var(--lime)]/50 bg-[var(--lime)]/10"
                        : "border-[var(--line)] bg-[var(--surface)]"
                    }`}
                  >
                    <span className="text-lg">{def.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[var(--ink)]">{def.name}</p>
                      <p className="text-[10px] text-[var(--ink-faint)]">{def.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void equipTitle(isEquipped ? null : tid)}
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                        isEquipped
                          ? "bg-[var(--lime)]/20 text-[var(--lime)]"
                          : "bg-[var(--surface)] border border-[var(--line)] text-[var(--ink-muted)]"
                      }`}
                    >
                      {isEquipped ? "Equipped" : "Equip"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Locked titles */}
          {ALL_TITLE_IDS.filter((t) => !unlockedTitles.includes(t)).length > 0 && (
            <div className="mt-3 space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-faint)]">Locked</p>
              {ALL_TITLE_IDS.filter((t) => !unlockedTitles.includes(t)).map((tid) => {
                const def = TITLES[tid];
                const rawProgress = titleProgress[tid] ?? 0;
                const hint = progressHint(tid, rawProgress);
                return (
                  <div
                    key={tid}
                    className="flex flex-col gap-1.5 rounded-[14px] border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 opacity-80"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-lg grayscale">{def.emoji}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[var(--ink-muted)]">{def.name}</p>
                        <p className="text-[10px] text-[var(--ink-faint)]">{def.hint}</p>
                      </div>
                      <span className="shrink-0 text-[10px] font-bold text-[var(--ink-faint)]">+{def.xpReward} XP</span>
                    </div>
                    {hint && hint.max > 0 && (
                      <div>
                        <div className="mb-1 flex justify-between text-[10px] text-[var(--ink-faint)]">
                          <span>{hint.label}</span>
                          <span>{hint.current}/{hint.max}</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-[var(--ink-faint)] transition-all duration-500"
                            style={{ width: `${Math.min(100, (hint.current / hint.max) * 100)}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>

        <SectionCard className="mt-3 p-4" glass={false}>
          <p className="text-sm font-bold text-[var(--ink)]">Your bunch</p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            {people.length} classmates
          </p>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {people.map((m) => (
              <div key={m.id} className="w-14 shrink-0 text-center">
                <Avatar short={m.short} color={m.color} size="md" avatarUrl={m.avatarUrl} />
                <p className="mt-1 truncate text-[10px] font-semibold text-[var(--ink)]">
                  {m.isYou ? "You" : m.name}
                </p>
                {m.equippedTitle && (
                  <p className="text-[9px] text-[var(--ink-faint)]">
                    {TITLES[m.equippedTitle].emoji}
                  </p>
                )}
              </div>
            ))}
          </div>
        </SectionCard>

        <Button
          className="mt-4 w-full"
          variant="secondary"
          onClick={() => goTo("recap")}
        >
          Weekly recap
        </Button>
        <Button
          className="mt-2 w-full"
          variant="secondary"
          onClick={() => goTo("rank")}
        >
          Rewards &amp; ranks
        </Button>
        <Button
          className="mt-2 w-full"
          variant="secondary"
          onClick={() => goTo("quest")}
        >
          Shared meals / recipes
        </Button>

        <button
          type="button"
          onClick={leaveSession}
          className="mt-6 flex w-full items-center justify-center gap-2 text-sm font-semibold text-[var(--ink-muted)]"
        >
          <LogOut className="h-4 w-4" />
          Leave bunch / switch name
        </button>
      </div>
    </>
  );
}
