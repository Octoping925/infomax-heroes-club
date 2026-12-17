"use client";

import { HERO_CATALOG } from "@/domain/hots/constants";
import { HeroRole, HeroRoleLabelMap } from "@/domain/hots/models";
import Image from "next/image";
import { useMemo, useState } from "react";
import { usePlayerAverageStats } from "../hooks/usePlayerAverageStats";
import {
  buildRankedEntries,
  computeClubAvgMarkerPercent,
  getMetricSpec,
  LEADERBOARD_CATEGORIES,
  LEADERBOARD_METRICS,
  type LeaderboardCategoryId,
  type MetricId,
} from "./performance-leaderboard";

interface AvgStatsRankingChartProps {
  readonly onSelectPlayer?: (playerId: string) => void;
}

const MIN_GAME_PRESETS = [3, 5, 10, 20] as const;
const ROLE_OPTIONS: ReadonlyArray<{ value: HeroRole | "ALL"; label: string }> = [
  { value: "ALL", label: "전체 포지션" },
  { value: HeroRole.TANKER, label: HeroRoleLabelMap.TANKER },
  { value: HeroRole.OFFLANER, label: HeroRoleLabelMap.OFFLANER },
  { value: HeroRole.MAIN_DEALER, label: HeroRoleLabelMap.MAIN_DEALER },
  { value: HeroRole.SUB_DEALER, label: HeroRoleLabelMap.SUB_DEALER },
  { value: HeroRole.HEALER, label: HeroRoleLabelMap.HEALER },
];

const ROLE_SHORT_LABEL: Record<HeroRole, string> = {
  TANKER: "탱",
  OFFLANER: "투",
  MAIN_DEALER: "메딜",
  SUB_DEALER: "서딜",
  HEALER: "힐",
};

/**
 * 부문별 퍼포먼스 리더보드
 */
export function AvgStatsRankingChart({ onSelectPlayer }: AvgStatsRankingChartProps) {
  const [roleFilter, setRoleFilter] = useState<HeroRole | "ALL">("ALL");
  const [category, setCategory] = useState<LeaderboardCategoryId>("impact");
  const [metricId, setMetricId] = useState<MetricId>("opRank");
  const [minGames, setMinGames] = useState<number>(5);
  const [perMinute, setPerMinute] = useState<boolean>(true);

  const { data, error } = usePlayerAverageStats(roleFilter === "ALL" ? undefined : roleFilter);

  const categoryMetrics = useMemo(
    () => LEADERBOARD_METRICS.filter((metric) => metric.category === category),
    [category],
  );

  const activeMetric = useMemo(() => {
    const found = categoryMetrics.find((m) => m.id === metricId);
    return found ?? categoryMetrics[0] ?? getMetricSpec("opRank");
  }, [categoryMetrics, metricId]);

  const effectivePerMinute = Boolean(activeMetric.supportsPerMinute && perMinute);

  const { entries } = useMemo(
    () =>
      buildRankedEntries({
        players: data.players,
        metric: activeMetric,
        minGames,
        perMinute: effectivePerMinute,
      }),
    [activeMetric, data.players, effectivePerMinute, minGames],
  );

  const clubAvgValue = activeMetric.getValue(data.clubAverage, effectivePerMinute);
  const clubAvgMarkerPercent = computeClubAvgMarkerPercent({
    entries,
    metric: activeMetric,
    clubAvgValue,
  });

  const handleSelectCategory = (nextCategory: LeaderboardCategoryId) => {
    setCategory(nextCategory);
    const firstMetric = LEADERBOARD_METRICS.find((m) => m.category === nextCategory);
    if (firstMetric) {
      setMetricId(firstMetric.id);
    }
  };

  if (error) {
    return (
      <div className="flex justify-center py-12">
        <p className="text-rose-300">❌ {error.message}</p>
      </div>
    );
  }

  const topThree = entries.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* 컨트롤 바 */}
      <section className="rounded-[14px] border border-white/10 bg-white/3 p-4 space-y-4">
        {/* 카테고리 탭 */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 rounded-xl border border-white/10 bg-black/30 p-1" role="tablist" aria-label="퍼포먼스 부문">
            {LEADERBOARD_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={category === cat.id}
                onClick={() => handleSelectCategory(cat.id)}
                className={`min-h-10 rounded-lg px-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                  category === cat.id ? "bg-cyan-500 text-black" : "text-gray-300 hover:text-white"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {activeMetric.supportsPerMinute && (
            <div className="inline-flex rounded-lg border border-white/10 bg-black/30 p-0.5" role="group" aria-label="시간 기준">
              <button
                type="button"
                aria-pressed={perMinute}
                onClick={() => setPerMinute(true)}
                className={`min-h-9 rounded-md px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                  perMinute ? "bg-white/15 text-white" : "text-gray-400 hover:text-white"
                }`}
              >
                분당 (/분)
              </button>
              <button
                type="button"
                aria-pressed={!perMinute}
                onClick={() => setPerMinute(false)}
                className={`min-h-9 rounded-md px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                  !perMinute ? "bg-white/15 text-white" : "text-gray-400 hover:text-white"
                }`}
              >
                경기당 평균
              </button>
            </div>
          )}
        </div>

        {/* 세부 지표 칩 */}
        <div className="flex flex-wrap gap-1.5">
          {categoryMetrics.map((metric) => {
            const active = activeMetric.id === metric.id;
            return (
              <button
                key={metric.id}
                type="button"
                aria-pressed={active}
                onClick={() => setMetricId(metric.id)}
                className={`min-h-9 rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                  active
                    ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                    : "border-white/10 bg-white/4 text-gray-300 hover:bg-white/10"
                }`}
              >
                {metric.label}
              </button>
            );
          })}
        </div>

        {/* 포지션 필터 + 최소 경기 수 */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {ROLE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={roleFilter === opt.value}
                onClick={() => setRoleFilter(opt.value)}
                className={`min-h-9 rounded-lg border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                  roleFilter === opt.value
                    ? "border-cyan-400/70 bg-cyan-500/15 text-white"
                    : "border-white/10 bg-white/4 text-gray-400 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-gray-400">최소 경기</span>
            {MIN_GAME_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                aria-pressed={minGames === preset}
                onClick={() => setMinGames(preset)}
                className={`min-h-9 rounded-lg border px-2.5 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                  minGames === preset
                    ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                    : "border-white/10 bg-white/4 text-gray-300 hover:bg-white/10"
                }`}
              >
                {preset}판+
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-400">
          <span>{activeMetric.description}</span>
          {clubAvgValue !== null && (
            <span className="tabular-nums text-gray-300">
              동호회 평균{" "}
              <strong className="font-semibold text-white">
                {activeMetric.formatValue(clubAvgValue, effectivePerMinute)}
              </strong>
            </span>
          )}
        </div>
      </section>

      {entries.length === 0 ? (
        <div className="rounded-[14px] border border-white/10 bg-white/3 py-12 text-center text-sm text-gray-400">
          조건에 맞는 선수 데이터가 없습니다. 포지션이나 최소 경기 수를 낮춰보세요.
        </div>
      ) : (
        <>
          {/* Top 3 포디움 카드 */}
          <section className="grid gap-3 md:grid-cols-3" aria-label={`${activeMetric.label} 상위 3명`}>
            {topThree.map((entry, idx) => {
              const railColor = idx === 0 ? "bg-amber-400" : idx === 1 ? "bg-cyan-400" : "bg-indigo-400";
              const heroEntry = entry.player.signatureHero ? HERO_CATALOG[entry.player.signatureHero] : null;
              return (
                <article
                  key={entry.player.playerId}
                  className="flex overflow-hidden rounded-[14px] border border-white/10 bg-white/3"
                >
                  <div className={`w-1.5 shrink-0 ${railColor}`} aria-hidden="true" />
                  <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-gray-400">#{idx + 1}</span>
                      <span className="text-xs tabular-nums text-gray-400">
                        {entry.player.totalGames}판 · 승률 {entry.player.winRate}%
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      {heroEntry && (
                        <Image
                          src={heroEntry.image}
                          alt={heroEntry.nameKo}
                          width={40}
                          height={40}
                          className="h-10 w-10 shrink-0 rounded-full border border-white/15 object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        {onSelectPlayer ? (
                          <button
                            type="button"
                            onClick={() => onSelectPlayer(entry.player.playerId)}
                            className="block truncate text-left text-base font-bold text-white hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                          >
                            {entry.player.playerNickname}
                          </button>
                        ) : (
                          <p className="truncate text-base font-bold text-white">{entry.player.playerNickname}</p>
                        )}
                        <p className="text-xs text-gray-400">
                          {entry.player.primaryRole ? HeroRoleLabelMap[entry.player.primaryRole] : "-"}
                          {heroEntry ? ` · 주력 ${heroEntry.nameKo}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="mt-auto flex items-baseline justify-between border-t border-white/8 pt-2.5 tabular-nums">
                      <span className="text-2xl font-bold text-white">
                        {activeMetric.formatValue(entry.value, effectivePerMinute)}
                      </span>
                      <span className="text-xs text-gray-400">KDA {entry.player.kda.toFixed(2)}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          {/* 전체 순위 리스트 */}
          <section className="overflow-x-auto rounded-[14px] border border-white/10 bg-white/3">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-xs text-gray-400">
              <span>
                <strong className="font-semibold text-white">{activeMetric.label}</strong> 전체 순위 ({entries.length}명)
              </span>
              {clubAvgValue !== null && (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <span className="inline-block h-3 w-0.5 bg-white/80" aria-hidden="true" />
                  동호회 평균 ({activeMetric.formatValue(clubAvgValue, effectivePerMinute)})
                </span>
              )}
            </div>

            <ul className="divide-y divide-white/8">
              {entries.map((entry, idx) => {
                const heroEntry = entry.player.signatureHero ? HERO_CATALOG[entry.player.signatureHero] : null;
                return (
                  <li
                    key={entry.player.playerId}
                    className="grid grid-cols-[2rem_minmax(0,11rem)_1fr_auto] items-center gap-3 px-4 py-3 transition-colors hover:bg-white/5 sm:grid-cols-[2.5rem_13rem_1fr_7.5rem]"
                  >
                    <span className="text-right text-xs font-semibold tabular-nums text-gray-400">{idx + 1}</span>

                    <div className="flex min-w-0 items-center gap-2">
                      {heroEntry && (
                        <Image
                          src={heroEntry.image}
                          alt={heroEntry.nameKo}
                          width={26}
                          height={26}
                          className="h-6.5 w-6.5 shrink-0 rounded-full border border-white/15 object-cover max-sm:hidden"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {onSelectPlayer ? (
                            <button
                              type="button"
                              onClick={() => onSelectPlayer(entry.player.playerId)}
                              className="truncate text-left text-sm font-semibold text-white hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                            >
                              {entry.player.playerNickname}
                            </button>
                          ) : (
                            <span className="truncate text-sm font-semibold text-white">
                              {entry.player.playerNickname}
                            </span>
                          )}
                          {entry.player.primaryRole && (
                            <span className="shrink-0 rounded bg-white/8 px-1.5 py-0.5 text-[10px] font-medium text-gray-300">
                              {ROLE_SHORT_LABEL[entry.player.primaryRole]}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] tabular-nums text-gray-400">
                          {entry.player.totalGames}판 · 승률 {entry.player.winRate}%
                        </p>
                      </div>
                    </div>

                    <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-white/8">
                      <div
                        className={`h-full rounded-full ${activeMetric.barColorClass}`}
                        style={{ width: `${entry.barPercent}%` }}
                      />
                      {clubAvgMarkerPercent !== null && (
                        <div
                          className="absolute inset-y-0 w-0.5 bg-white/85"
                          style={{ left: `${clubAvgMarkerPercent}%` }}
                          title="동호회 평균"
                        />
                      )}
                    </div>

                    <span className="text-right text-sm font-bold tabular-nums text-white">
                      {activeMetric.formatValue(entry.value, effectivePerMinute)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
