import { Loading } from "@/components/Loading";
import { MAP_CATALOG } from "@/domain/hots/constants";
import type { HeroMapRow } from "../rank-hero-maps";
import { formatRate, type PageResult, SnapshotMeta, TierBadge } from "./tier-shared";

interface HeroMapRankingSectionProps {
  readonly result: PageResult<HeroMapRow> | null;
}

export function HeroMapRankingSection({ result }: HeroMapRankingSectionProps) {
  return (
    <section className="space-y-4" aria-label="영웅별 맵 순위">
      <div>
        <h3 className="text-xl font-bold">맵별 순위</h3>
        <p className="mt-1 text-sm text-slate-400">각 맵에서 같은 역할 영웅들과 비교한 티어 순으로 맵을 나열합니다.</p>
      </div>

      {result === null && <Loading />}
      {result && <SnapshotMeta patch={result.patch} updatedAt={result.updatedAt} stale={result.stale} />}
      {result?.status === "pending" && (
        <output className="block rounded-lg border border-cyan-400/30 bg-cyan-400/10 p-6 text-center text-cyan-100">
          맵별 데이터 준비 중입니다. 하루 한 번 통계를 수집합니다.
        </output>
      )}
      {result?.status === "error" && (
        <output className="block rounded-lg border border-rose-400/30 bg-rose-400/10 p-6 text-center text-rose-100">
          {result.error ?? "맵 순위를 불러오지 못했습니다."}
        </output>
      )}
      {result?.status === "ready" && result.rows.length === 0 && (
        <p className="rounded-lg border border-white/15 bg-white/5 p-6 text-center text-slate-300">
          이 영웅의 맵별 기록이 없습니다.
        </p>
      )}
      {result?.status === "ready" && result.rows.length > 0 && (
        <div className="rounded-[14px] border border-white/10 bg-white/3 px-2 py-3 sm:px-4">
          <table className="w-full text-sm lg:text-base">
            <thead className="text-xs text-gray-400 lg:text-sm">
              <tr>
                <th className="w-8 px-1 py-2 text-right font-medium sm:px-2">#</th>
                <th className="w-12 px-1 py-2 text-center font-medium">티어</th>
                <th className="px-1 py-2 text-left font-medium sm:px-2">맵</th>
                <th className="px-1 py-2 text-right font-medium sm:px-2">승률</th>
                <th className="px-1 py-2 text-right font-medium sm:px-2">픽률</th>
                <th className="px-1 py-2 text-right font-medium sm:px-2">밴률</th>
                <th className="px-1 py-2 text-right font-medium max-sm:hidden sm:px-2">티어 점수</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {result.rows.map((row, index) => (
                <tr key={row.map} className="border-t border-white/6">
                  <td className="px-1 py-2 text-right text-gray-400 sm:px-2">{index + 1}</td>
                  <td className="px-1 py-2">
                    <div className="flex justify-center whitespace-nowrap text-xs text-gray-400">
                      <TierBadge tier={row.tier} games={row.games} />
                    </div>
                  </td>
                  <td className="px-1 py-2 font-semibold text-white sm:px-2">{MAP_CATALOG[row.map].nameKo}</td>
                  <td className="whitespace-nowrap px-1 py-2 text-right sm:px-2">
                    <div className={`font-semibold ${row.winRate >= 50 ? "text-emerald-200" : "text-rose-200"}`}>
                      {formatRate(row.winRate)}
                    </div>
                    <div className="text-xs text-gray-400 lg:text-sm">{row.games.toLocaleString("ko-KR")}경기</div>
                  </td>
                  <td className="px-1 py-2 text-right text-gray-200 sm:px-2">{formatRate(row.pickRate)}</td>
                  <td className="px-1 py-2 text-right text-gray-200 sm:px-2">{formatRate(row.banRate)}</td>
                  <td className="px-1 py-2 text-right text-gray-200 max-sm:hidden sm:px-2">
                    {row.tierScore?.toFixed(1) ?? "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
