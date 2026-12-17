import type { PlayerHeroTalentsResponse } from "@/app/api/stats/types";
import { statsQueryKeys } from "@/config/query-keys";
import type { Hero } from "@/domain/hots/models";
import { useQuery } from "@tanstack/react-query";
import { buildStatsUrl } from "../utils/build-stats-url";
import { useStatsYear } from "./useStatsYearFilter";

export function usePlayerHeroTalents(nickname: string, hero: Hero, enabled: boolean) {
  const { selectedYear } = useStatsYear();
  const year = selectedYear ?? undefined;

  return useQuery<PlayerHeroTalentsResponse>({
    queryKey: statsQueryKeys.stats.players.heroTalents(nickname, hero, year),
    enabled,
    queryFn: async () => {
      const response = await fetch(
        buildStatsUrl(`/api/stats/players/${encodeURIComponent(nickname)}/heroes/${encodeURIComponent(hero)}/talents`, {
          year,
        }),
      );

      if (response.ok) {
        return (await response.json()) as PlayerHeroTalentsResponse;
      }

      throw new Error("특성 빌드 데이터를 불러오는데 실패했습니다.");
    },
  });
}
