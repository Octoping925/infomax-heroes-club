import Link from "next/link";
import { fetchPlayerMap } from "@/app/api/stats/utils/player";
import { TopBar } from "@/components/TopBar";
import { prisma } from "@/config/prisma";
import { loadMatchHealth } from "@/domain/hots/service/match-health";
import { MatchHealthList } from "../_components/MatchHealthList";
import ManualJsonForm from "./ManualJsonForm";
import ReplayImportForm from "./ReplayImportForm";

export const dynamic = "force-dynamic";

export default async function MatchInputPage() {
  const [playerMap, recentMatches, aliasRows] = await Promise.all([
    fetchPlayerMap({ includeWithdrawn: true }),
    loadMatchHealth(prisma, { take: 5 }),
    prisma.playerAlias.findMany({ select: { rawName: true, playerId: true } }),
  ]);
  const learnedAliases = Object.fromEntries(aliasRows.map((row) => [row.rawName, row.playerId]));
  const allPlayers = Array.from(playerMap.values())
    .map(({ id, name, nickname, withdrawnAt }) => ({
      id,
      name,
      nickname,
      withdrawnAt: withdrawnAt ? withdrawnAt.toISOString() : null,
    }))
    .toSorted((a, b) => a.nickname.localeCompare(b.nickname, "ko"));
  // 리플레이 입력은 경기일 기준으로 탈퇴자를 거르고, 수동 입력은 활동 중인 멤버만 노출한다.
  const activePlayers = allPlayers.filter((player) => player.withdrawnAt === null);

  return (
    <div className="min-h-screen bg-[#0a0a12] text-white">
      <TopBar title="📝 내전 경기 입력" value="match" />
      <main className="mx-auto w-full max-w-6xl space-y-10 px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Link
            href="/admin"
            className="inline-flex min-h-10 items-center rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-gray-200 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            관리 홈
          </Link>
          <Link
            href="/admin/strategy"
            className="inline-flex min-h-10 items-center rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-gray-200 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            관리자 전략 분석
          </Link>
        </div>
        <ReplayImportForm players={allPlayers} learnedAliases={learnedAliases} />
        <ManualJsonForm players={activePlayers} />
        <section aria-labelledby="recent-matches-heading" className="space-y-3">
          <h2 id="recent-matches-heading" className="text-lg font-bold">
            최근 입력한 내전
          </h2>
          <MatchHealthList matches={recentMatches} />
        </section>
      </main>
    </div>
  );
}
