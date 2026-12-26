import { Loading } from "@/components/Loading";
import { MAP_CATALOG } from "@/domain/hots/constants";
import type { HeroMapRow } from "../rank-hero-maps";
import { formatRate, type PageResult, SnapshotMeta, TierBadge } from "./tier-shared";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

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
        <Card className="px-2 py-3 sm:px-4">
          <Table className="lg:text-base">
            <TableHeader className="lg:text-sm">
              <TableRow>
                <TableHead className="w-8 px-1 py-2 text-right sm:px-2">#</TableHead>
                <TableHead className="w-12 px-1 py-2 text-center">티어</TableHead>
                <TableHead className="px-1 py-2 sm:px-2">맵</TableHead>
                <TableHead className="px-1 py-2 text-right sm:px-2">승률</TableHead>
                <TableHead className="px-1 py-2 text-right sm:px-2">픽률</TableHead>
                <TableHead className="px-1 py-2 text-right sm:px-2">밴률</TableHead>
                <TableHead className="px-1 py-2 text-right max-sm:hidden sm:px-2">티어 점수</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.rows.map((row, index) => (
                <TableRow key={row.map} className="border-t border-white/6">
                  <TableCell className="px-1 py-2 text-right text-gray-400 sm:px-2">{index + 1}</TableCell>
                  <TableCell className="px-1 py-2">
                    <div className="flex justify-center whitespace-nowrap text-xs text-gray-400">
                      <TierBadge tier={row.tier} games={row.games} />
                    </div>
                  </TableCell>
                  <TableCell className="px-1 py-2 font-semibold text-white sm:px-2">
                    {MAP_CATALOG[row.map].nameKo}
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-1 py-2 text-right sm:px-2">
                    <div className={`font-semibold ${row.winRate >= 50 ? "text-emerald-200" : "text-rose-200"}`}>
                      {formatRate(row.winRate)}
                    </div>
                    <div className="text-xs text-gray-400 lg:text-sm">{row.games.toLocaleString("ko-KR")}경기</div>
                  </TableCell>
                  <TableCell className="px-1 py-2 text-right text-gray-200 sm:px-2">
                    {formatRate(row.pickRate)}
                  </TableCell>
                  <TableCell className="px-1 py-2 text-right text-gray-200 sm:px-2">
                    {formatRate(row.banRate)}
                  </TableCell>
                  <TableCell className="px-1 py-2 text-right text-gray-200 max-sm:hidden sm:px-2">
                    {row.tierScore?.toFixed(1) ?? "-"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </section>
  );
}
