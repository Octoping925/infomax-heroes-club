"use client";

import type { PlayerListItem } from "@/app/api/players/route";
import type { PlayerCompareRelationResponse } from "@/app/api/stats/types";
import { resolveScrimTierByScore } from "@/app/stats/utils/scrim-tier";
import { Loading } from "@/components/Loading";
import { statsQueryKeys } from "@/config/query-keys";
import { HERO_CATALOG, MAP_CATALOG } from "@/domain/hots/constants";
import { HeroRoleLabelMap } from "@/domain/hots/models";
import { useSuspenseQuery } from "@tanstack/react-query";
import Image from "next/image";
import { Suspense, useMemo, useState } from "react";
import { usePlayerOverview } from "../../hooks/usePlayerOverview";
import { useStatsYear } from "../../hooks/useStatsYearFilter";
import { buildStatsUrl } from "../../utils/build-stats-url";
import {
  buildCommonHeroComparisons,
  buildCommonMapComparisons,
  buildCompareMetricRows,
} from "./player-compare-logic";

interface PlayerCompareTabProps {
  readonly players: ReadonlyArray<PlayerListItem>;
  readonly initialPair?: readonly [string, string] | null;
  readonly onSelectPlayer?: (playerId: string) => void;
}

export function PlayerCompareTab({ players, initialPair, onSelectPlayer }: PlayerCompareTabProps) {
  const [selectedAId, setSelectedAId] = useState<string>(() => initialPair?.[0] ?? players[0]?.id ?? "");
  const [selectedBId, setSelectedBId] = useState<string>(() => initialPair?.[1] ?? players[1]?.id ?? "");

  const playerA = useMemo(() => {
    const found = players.find((p) => p.id === selectedAId);
    return found ?? players[0] ?? null;
  }, [players, selectedAId]);

  const playerB = useMemo(() => {
    const found = players.find((p) => p.id === selectedBId && p.id !== playerA?.id);
    return found ?? players.find((p) => p.id !== playerA?.id) ?? null;
  }, [playerA?.id, players, selectedBId]);

  if (!playerA || !playerB) {
    return (
      <div className="rounded-[14px] border border-white/10 bg-white/3 py-12 text-center text-sm text-gray-400">
        비교할 수 있는 선수가 2명 이상 필요합니다.
      </div>
    );
  }

  const handleSwap = () => {
    setSelectedAId(playerB.id);
    setSelectedBId(playerA.id);
  };

  return (
    <div className="space-y-5">
      {/* 선수 선택 바 (모바일 스택 / 데스크톱 1줄) */}
      <section className="rounded-[14px] border border-white/10 bg-white/3 p-3.5 sm:p-4">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-cyan-300">선수 A</span>
            <select
              aria-label="선수 A 선택"
              value={playerA.id}
              onChange={(event) => {
                const next = event.target.value;
                if (next === playerB.id) {
                  handleSwap();
                } else {
                  setSelectedAId(next);
                }
              }}
              className="min-h-11 w-full rounded-lg border border-cyan-400/35 bg-[#0a0a12] px-3 text-sm text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nickname} ({p.name})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleSwap}
            aria-label="선수 A와 B 자리 바꾸기"
            className="min-h-10 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold text-gray-200 transition hover:bg-white/10 sm:mt-5"
          >
            ⇄ 바꾸기
          </button>

          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-purple-300">선수 B</span>
            <select
              aria-label="선수 B 선택"
              value={playerB.id}
              onChange={(event) => {
                const next = event.target.value;
                if (next === playerA.id) {
                  handleSwap();
                } else {
                  setSelectedBId(next);
                }
              }}
              className="min-h-11 w-full rounded-lg border border-purple-400/35 bg-[#0a0a12] px-3 text-sm text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nickname} ({p.name})
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <Suspense fallback={<Loading />}>
        <PlayerCompareBody
          key={`${playerA.id}:${playerB.id}`}
          playerA={playerA}
          playerB={playerB}
          onSelectPlayer={onSelectPlayer}
        />
      </Suspense>
    </div>
  );
}

function PlayerCompareBody({
  playerA,
  playerB,
  onSelectPlayer,
}: {
  readonly playerA: PlayerListItem;
  readonly playerB: PlayerListItem;
  readonly onSelectPlayer?: (playerId: string) => void;
}) {
  const { selectedYear } = useStatsYear();
  const year = selectedYear ?? undefined;
  const { data: overviewA } = usePlayerOverview(playerA.nickname);
  const { data: overviewB } = usePlayerOverview(playerB.nickname);
  const { data: relation } = useSuspenseQuery<PlayerCompareRelationResponse>({
    queryKey: statsQueryKeys.stats.players.compare(playerA.id, playerB.id, year),
    queryFn: async () => {
      const response = await fetch(
        buildStatsUrl("/api/stats/players/compare", {
          a: playerA.id,
          b: playerB.id,
          year,
        }),
      );
      if (!response.ok) {
        throw new Error("상대 전적 데이터를 불러오는데 실패했습니다.");
      }
      return (await response.json()) as PlayerCompareRelationResponse;
    },
  });

  const tierA = resolveScrimTierByScore(overviewA.standing.score);
  const tierB = resolveScrimTierByScore(overviewB.standing.score);
  const metricRows = useMemo(() => buildCompareMetricRows(overviewA, overviewB), [overviewA, overviewB]);
  const commonHeroes = useMemo(() => buildCommonHeroComparisons(overviewA, overviewB), [overviewA, overviewB]);
  const commonMaps = useMemo(() => buildCommonMapComparisons(overviewA, overviewB), [overviewA, overviewB]);

  const winsCountA = metricRows.filter((r) => r.winner === "A").length;
  const winsCountB = metricRows.filter((r) => r.winner === "B").length;

  return (
    <div className="space-y-5">
      {/* 1. 프로필 요약 비교 */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {[
          { overview: overviewA, tier: tierA, rail: "bg-cyan-400", accent: "text-cyan-200", side: "A" },
          { overview: overviewB, tier: tierB, rail: "bg-purple-400", accent: "text-purple-200", side: "B" },
        ].map(({ overview, tier, rail, accent, side }) => (
          <article
            key={overview.playerId}
            className="flex overflow-hidden rounded-[14px] border border-white/10 bg-white/3"
          >
            <div className={`w-1.5 shrink-0 ${rail}`} aria-hidden="true" />
            <div className="min-w-0 flex-1 p-3.5 sm:p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`text-xs font-bold ${accent}`}>{side}</span>
                  {onSelectPlayer ? (
                    <button
                      type="button"
                      onClick={() => onSelectPlayer(overview.playerId)}
                      className="truncate text-base font-bold text-white hover:text-cyan-300"
                    >
                      {overview.playerNickname}
                    </button>
                  ) : (
                    <span className="truncate text-base font-bold text-white">{overview.playerNickname}</span>
                  )}
                </div>
                <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tier.className}`}>
                  {tier.label}
                </span>
              </div>
              <p className="text-xs tabular-nums text-gray-300">
                순위 {overview.standing.rank ? `${overview.standing.rank}위` : "-"} · 점수{" "}
                {overview.standing.score.toFixed(1)} ·{" "}
                {overview.primaryRole ? HeroRoleLabelMap[overview.primaryRole] : "-"}
              </p>
              <p className="text-xs tabular-nums text-gray-400">
                내전 {overview.matchStats.wins}승 {overview.matchStats.losses}패 ({overview.matchStats.winRate}%) · 경기{" "}
                {overview.gameStats.totalGames}판
              </p>
            </div>
          </article>
        ))}
      </section>

      {/* 2. 직접 맞대결 & 같은 팀 관계 */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <article className="rounded-[14px] border border-white/10 bg-white/3 p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">적군으로 맞대결</h3>
            <span className="text-xs tabular-nums text-gray-400">총 {relation.headToHead.matches}내전</span>
          </div>

          {relation.headToHead.matches === 0 ? (
            <p className="py-3 text-xs text-gray-500">아직 상대로 맞붙은 내전 기록이 없습니다.</p>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                <span className="font-bold text-cyan-300">
                  {overviewA.playerNickname} {relation.headToHead.winRateA}% ({relation.headToHead.winsA}승)
                </span>
                <span className="font-bold text-purple-300">
                  ({relation.headToHead.winsB}승) {relation.headToHead.winRateB}% {overviewB.playerNickname}
                </span>
              </div>
              <div className="relative flex h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-cyan-400" style={{ width: `${relation.headToHead.winRateA}%` }} />
                <div className="h-full bg-purple-400" style={{ width: `${relation.headToHead.winRateB}%` }} />
                <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white/60" aria-hidden="true" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-400">
                {relation.topOpponentMap ? (
                  <span className="tabular-nums">
                    최다 격전지 <strong className="text-gray-200">{MAP_CATALOG[relation.topOpponentMap.map].nameKo}</strong> (
                    {relation.topOpponentMap.winsA}:{relation.topOpponentMap.winsB})
                  </span>
                ) : (
                  <span>최근 맞대결</span>
                )}
                <div className="flex items-center gap-1">
                  {relation.headToHead.recent5.map((r, idx) => (
                    <span
                      key={`${idx}-${r}`}
                      className={`h-2.5 w-2.5 rounded-full ${
                        r === "A" ? "bg-cyan-400" : r === "B" ? "bg-purple-400" : "bg-gray-500"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </article>

        <article className="rounded-[14px] border border-white/10 bg-white/3 p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">같은 팀 케미</h3>
            <span className="text-xs tabular-nums text-gray-400">총 {relation.sameTeam.matches}내전</span>
          </div>

          {relation.sameTeam.matches === 0 ? (
            <p className="py-3 text-xs text-gray-500">아직 같은 팀으로 뛴 내전 기록이 없습니다.</p>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between tabular-nums">
                <span
                  className={`text-xl font-bold ${
                    relation.sameTeam.winRate >= 50 ? "text-emerald-300" : "text-rose-300"
                  }`}
                >
                  {relation.sameTeam.winRate}%
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                    relation.sameTeam.synergyLift >= 0
                      ? "border-cyan-400/35 bg-cyan-500/15 text-cyan-200"
                      : "border-rose-400/35 bg-rose-500/15 text-rose-200"
                  }`}
                >
                  시너지 {relation.sameTeam.synergyLift >= 0 ? "+" : ""}
                  {relation.sameTeam.synergyLift}%p
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full ${relation.sameTeam.winRate >= 50 ? "bg-emerald-400" : "bg-rose-400"}`}
                  style={{ width: `${Math.min(100, relation.sameTeam.winRate)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] tabular-nums text-gray-400">
                <span>
                  {relation.sameTeam.wins}승 {relation.sameTeam.losses}패
                  {relation.sameTeam.draws > 0 ? ` ${relation.sameTeam.draws}무` : ""} (기대{" "}
                  {relation.sameTeam.expectedWinRate}%)
                </span>
                <div className="flex items-center gap-1">
                  {relation.sameTeam.recent5.map((r, idx) => (
                    <span
                      key={`${idx}-${r}`}
                      className={`h-2.5 w-2.5 rounded-full ${
                        r === "W" ? "bg-emerald-400" : r === "L" ? "bg-rose-400" : "bg-gray-500"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </article>
      </section>

      {/* 3. 핵심 스탯 미러 비교 */}
      <section className="rounded-[14px] border border-white/10 bg-white/3 p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white sm:text-base">핵심 지표 1:1 비교</h3>
          <span className="text-xs tabular-nums text-gray-300">
            우세 항목{" "}
            <strong className="text-cyan-300">
              {overviewA.playerNickname} {winsCountA}
            </strong>{" "}
            :
            <strong className="text-purple-300">
              {" "}
              {winsCountB} {overviewB.playerNickname}
            </strong>
          </span>
        </div>

        <ul className="divide-y divide-white/8">
          {metricRows.map((row) => (
            <li key={row.key} className="space-y-1.5 py-2.5">
              <div className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-2 text-xs tabular-nums">
                <span className={row.winner === "A" ? "font-bold text-cyan-300" : "text-gray-300"}>{row.textA}</span>
                <span className="text-center font-medium text-gray-400">{row.label}</span>
                <span className={`text-right ${row.winner === "B" ? "font-bold text-purple-300" : "text-gray-300"}`}>
                  {row.textB}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                <div className="flex h-2 justify-end overflow-hidden rounded-l-full bg-white/8">
                  <div
                    className={`h-full rounded-l-full ${row.winner === "A" ? "bg-cyan-400" : "bg-cyan-400/35"}`}
                    style={{ width: `${row.barPercentA}%` }}
                  />
                </div>
                <div className="flex h-2 justify-start overflow-hidden rounded-r-full bg-white/8">
                  <div
                    className={`h-full rounded-r-full ${row.winner === "B" ? "bg-purple-400" : "bg-purple-400/35"}`}
                    style={{ width: `${row.barPercentB}%` }}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* 4. 공통 영웅 & 공통 맵 비교 */}
      {(commonHeroes.length > 0 || commonMaps.length > 0) && (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {commonHeroes.length > 0 && (
            <article className="rounded-[14px] border border-white/10 bg-white/3 p-3.5 sm:p-4 space-y-3">
              <h3 className="text-sm font-bold text-white">공통 모스트 영웅 비교</h3>
              <ul className="divide-y divide-white/8 text-xs tabular-nums">
                {commonHeroes.map((item) => {
                  const hero = HERO_CATALOG[item.hero];
                  return (
                    <li key={item.hero} className="flex items-center justify-between gap-2 py-2.5">
                      <span
                        className={`w-20 font-semibold ${
                          item.winRateA > item.winRateB ? "text-cyan-300" : "text-gray-300"
                        }`}
                      >
                        {item.winRateA}% <span className="font-normal text-gray-500">({item.gamesA})</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Image
                          src={hero.image}
                          alt={hero.nameKo}
                          width={22}
                          height={22}
                          className="h-5.5 w-5.5 rounded-full object-cover"
                        />
                        <span className="font-semibold text-white">{hero.nameKo}</span>
                      </div>
                      <span
                        className={`w-20 text-right font-semibold ${
                          item.winRateB > item.winRateA ? "text-purple-300" : "text-gray-300"
                        }`}
                      >
                        <span className="font-normal text-gray-500">({item.gamesB})</span> {item.winRateB}%
                      </span>
                    </li>
                  );
                })}
              </ul>
            </article>
          )}

          {commonMaps.length > 0 && (
            <article className="rounded-[14px] border border-white/10 bg-white/3 p-3.5 sm:p-4 space-y-3">
              <h3 className="text-sm font-bold text-white">공통 전장 승률 비교</h3>
              <ul className="divide-y divide-white/8 text-xs tabular-nums">
                {commonMaps.map((item) => (
                  <li key={item.map} className="flex items-center justify-between gap-2 py-2.5">
                    <span
                      className={`w-20 font-semibold ${
                        item.winRateA > item.winRateB ? "text-cyan-300" : "text-gray-300"
                      }`}
                    >
                      {item.winRateA}% <span className="font-normal text-gray-500">({item.gamesA})</span>
                    </span>
                    <span className="truncate font-semibold text-white">{MAP_CATALOG[item.map].nameKo}</span>
                    <span
                      className={`w-20 text-right font-semibold ${
                        item.winRateB > item.winRateA ? "text-purple-300" : "text-gray-300"
                      }`}
                    >
                      <span className="font-normal text-gray-500">({item.gamesB})</span> {item.winRateB}%
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          )}
        </section>
      )}
    </div>
  );
}
