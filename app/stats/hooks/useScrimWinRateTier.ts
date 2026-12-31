import type { WinRateStats } from "@/domain/hots/service/record-stats";
import {
  resolveScrimTier,
  TIER_RULES,
  type ScrimTier,
  type ScrimTierKey,
  type ScrimTierResult,
  type ScrimTierRule,
} from "@/app/stats/utils/scrim-tier";
import { useCallback } from "react";

export { TIER_RULES, type ScrimTier, type ScrimTierKey, type ScrimTierResult, type ScrimTierRule };

export function useScrimWinRateTier() {
  return useCallback((matchStats: WinRateStats, gameStats: WinRateStats): ScrimTierResult => {
    return resolveScrimTier(matchStats, gameStats);
  }, []);
}
