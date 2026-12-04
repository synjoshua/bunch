import { BADGE_PATHS, TIER_LABELS, type RankTier } from "@/lib/types";

const SIZE_MAP = {
  xs:  { img: 20, wrap: 20 },
  sm:  { img: 32, wrap: 32 },
  md:  { img: 48, wrap: 48 },
  lg:  { img: 72, wrap: 72 },
  xl:  { img: 96, wrap: 96 },
};

export function RankBadge({
  tier,
  division,
  size = "md",
  showLabel = false,
  className = "",
}: {
  tier: RankTier;
  division?: 1 | 2 | 3;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  showLabel?: boolean;
  className?: string;
}) {
  const { img } = SIZE_MAP[size];
  const divLabel = division ? ["I", "II", "III"][division - 1] : null;
  const label = tier === "master" ? "Master" : divLabel ? `${TIER_LABELS[tier]} ${divLabel}` : TIER_LABELS[tier];

  return (
    <div className={`inline-flex flex-col items-center gap-1 ${className}`}>
      <img
        src={BADGE_PATHS[tier]}
        alt={label}
        width={img}
        height={img}
        style={{ width: img, height: img }}
        draggable={false}
      />
      {showLabel && (
        <span className="text-[11px] font-semibold text-[var(--ink-muted)]">{label}</span>
      )}
    </div>
  );
}
