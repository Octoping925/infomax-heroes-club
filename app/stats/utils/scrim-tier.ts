import type { WinRateStats } from "@/domain/hots/service/record-stats";
import { calculateCompositeConservativeScore } from "./conservative-win-rate";

export type ScrimTierKey = "challenger" | "diamond" | "platinum" | "gold" | "silver" | "bronze";

export type ScrimTier = {
  readonly key: ScrimTierKey;
  readonly label: string;
  readonly className: string;
  /** 순위표 왼쪽 랭크 레일 색 */
  readonly railClassName: string;
  /** Canvas 전적 카드 등 비-Tailwind 렌더링용 대표 색 */
  readonly accentHex: string;
};

export type ScrimTierResult = {
  readonly tier: ScrimTier;
  readonly score: number;
};

export type ScrimTierRule = ScrimTier & {
  readonly min: number;
};

export const TIER_RULES: ReadonlyArray<ScrimTierRule> = [
  {
    key: "challenger",
    label: "챌린저",
    min: 49,
    className: "text-purple-200 bg-purple-500/15 border-purple-400/40",
    railClassName: "bg-purple-400",
    accentHex: "#c084fc",
  },
  {
    key: "diamond",
    label: "다이아",
    min: 45,
    className: "text-cyan-200 bg-cyan-500/15 border-cyan-400/40",
    railClassName: "bg-cyan-400",
    accentHex: "#22d3ee",
  },
  {
    key: "platinum",
    label: "플래티넘",
    min: 42,
    className: "text-sky-200 bg-sky-500/15 border-sky-400/40",
    railClassName: "bg-sky-400",
    accentHex: "#38bdf8",
  },
  {
    key: "gold",
    label: "골드",
    min: 36,
    className: "text-amber-200 bg-amber-500/15 border-amber-400/40",
    railClassName: "bg-amber-400",
    accentHex: "#fbbf24",
  },
  {
    key: "silver",
    label: "실버",
    min: 32,
    className: "text-slate-200 bg-slate-500/15 border-slate-400/40",
    railClassName: "bg-slate-400",
    accentHex: "#94a3b8",
  },
  {
    key: "bronze",
    label: "브론즈",
    min: 0,
    className: "text-orange-200 bg-orange-500/15 border-orange-400/40",
    railClassName: "bg-orange-400",
    accentHex: "#fb923c",
  },
];

const FALLBACK_TIER = TIER_RULES.at(-1)!;

export function resolveScrimTierByScore(score: number): ScrimTierRule {
  return TIER_RULES.find((entry) => score >= entry.min) ?? FALLBACK_TIER;
}

export function resolveScrimTier(matchStats: WinRateStats, gameStats: WinRateStats): ScrimTierResult {
  const score = calculateCompositeConservativeScore(matchStats, gameStats);
  const tier = resolveScrimTierByScore(score);
  return { tier, score };
}

export function resolveNextScrimTier(score: number): {
  readonly label: string;
  readonly pointsNeeded: number;
} | null {
  const currentIndex = TIER_RULES.findIndex((entry) => score >= entry.min);
  const effectiveIndex = currentIndex === -1 ? TIER_RULES.length - 1 : currentIndex;
  if (effectiveIndex <= 0) {
    return null;
  }

  const nextRule = TIER_RULES[effectiveIndex - 1];
  return {
    label: nextRule.label,
    pointsNeeded: Math.max(0, Math.round((nextRule.min - score) * 10) / 10),
  };
}
