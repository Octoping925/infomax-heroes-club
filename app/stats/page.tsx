import { TopBar } from "@/components/TopBar";
import { StatsPageLayout } from "./components/StatsPage";
import { prisma } from "@/config/prisma";
import { getKoreanYear } from "@/app/api/stats/utils/query";
import { uniq } from "es-toolkit";

// 데이터 변경 시 revalidateMatchPages()로 즉시 갱신하고, 1시간마다 안전망으로 재생성한다.
export const revalidate = 3600;

/**
 * 통계 대시보드 페이지
 */
export default async function StatsPage() {
  const [rawPlayers, matches] = await Promise.all([
    prisma.player.findMany({
      select: {
        id: true,
        name: true,
        nickname: true,
        withdrawnAt: true,
      },
      orderBy: {
        name: "asc",
      },
    }),
    prisma.match.findMany({
      select: {
        playedAt: true,
      },
      orderBy: {
        playedAt: "desc",
      },
    }),
  ]);

  const players = rawPlayers.map((player) => ({
    id: player.id,
    name: player.name,
    nickname: player.nickname,
    withdrawnAt: player.withdrawnAt ? player.withdrawnAt.toISOString() : null,
  }));

  const availableYears = uniq(matches.map((match) => getKoreanYear(match.playedAt)));

  return (
    <div className="min-h-screen bg-[#0a0a12] text-white">
      <TopBar title="📊 내전 통계 대시보드" value="stats" />
      <StatsPageLayout players={players} availableYears={availableYears} />
    </div>
  );
}
