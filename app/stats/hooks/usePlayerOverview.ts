import type { PlayerOverviewResponse } from "@/app/api/stats/types";
import { statsQueryKeys } from "@/config/query-keys";
import { useSuspenseQuery } from "@tanstack/react-query";
import { buildStatsUrl } from "../utils/build-stats-url";
import { useStatsYear } from "./useStatsYearFilter";

export function usePlayerOverview(nickname: string) {
  const { selectedYear } = useStatsYear();
  const year = selectedYear ?? undefined;

  return useSuspenseQuery<PlayerOverviewResponse>({
    queryKey: statsQueryKeys.stats.players.overview(nickname, year),
    queryFn: async () => {
      const response = await fetch(
        buildStatsUrl(`/api/stats/players/${encodeURIComponent(nickname)}/overview`, { year }),
      );

      if (response.ok) {
        return (await response.json()) as PlayerOverviewResponse;
      }

      if (response.status === 404) {
        throw new Error("플레이어를 찾을 수 없습니다.");
      }

      throw new Error("개인 통계 데이터를 불러오는데 실패했습니다.");
    },
  });
}
