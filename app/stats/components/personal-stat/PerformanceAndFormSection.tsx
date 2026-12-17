"use client";

import type {
  PlayerClubComparison,
  PlayerOverviewResponse,
  PlayerPerformanceMetrics,
  PlayerRecentGameItem,
} from "@/app/api/stats/types";
import { HERO_CATALOG, MAP_CATALOG } from "@/domain/hots/constants";
import { HeroRole, HeroRoleLabelMap } from "@/domain/hots/models";
import { commarize } from "@/utils/commarize";
import dayjs from "dayjs";
import { meanBy, round } from "es-toolkit";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  type TooltipContentProps,
  XAxis,
  YAxis,
} from "recharts";
import { formatStatsYear, useStatsYear } from "../../hooks/useStatsYearFilter";

interface Props {
  readonly overview: PlayerOverviewResponse;
}

type RoleScope = "ALL" | HeroRole;

type FormChartPoint = {
  readonly gameLabel: string;
  readonly dateLabel: string;
  readonly mapLabel: string;
  readonly heroLabel: string;
  readonly roleLabel: string;
  readonly result: PlayerRecentGameItem["result"];
  readonly opRank: number;
  readonly score: number;
  readonly winRateScore: number;
  readonly opScore: number;
};

const ROLLING_WINDOW = 5;

const ROLE_PRIORITY_METRICS: Record<RoleScope, ReadonlyArray<MetricKey>> = {
  ALL: [
    "heroDamagePerMin",
    "healingDonePerMin",
    "damageTakenPerMin",
    "experiencePerMin",
    "siegeDamagePerMin",
    "ccPerMin",
  ],
  TANKER: ["damageTakenPerMin", "ccPerMin", "heroDamagePerMin", "experiencePerMin", "siegeDamagePerMin"],
  OFFLANER: ["experiencePerMin", "siegeDamagePerMin", "heroDamagePerMin", "damageTakenPerMin", "ccPerMin"],
  MAIN_DEALER: ["heroDamagePerMin", "siegeDamagePerMin", "experiencePerMin", "ccPerMin"],
  SUB_DEALER: ["heroDamagePerMin", "siegeDamagePerMin", "experiencePerMin", "ccPerMin"],
  HEALER: ["healingDonePerMin", "ccPerMin", "experiencePerMin", "heroDamagePerMin"],
};

type MetricKey =
  | "heroDamagePerMin"
  | "siegeDamagePerMin"
  | "healingDonePerMin"
  | "damageTakenPerMin"
  | "experiencePerMin"
  | "ccPerMin";

const METRIC_META: Record<
  MetricKey,
  {
    readonly label: string;
    readonly fallbackKey: keyof PlayerPerformanceMetrics;
    readonly unit: string;
    readonly isDecimal?: boolean;
  }
> = {
  heroDamagePerMin: { label: "분당 영웅 피해", fallbackKey: "averageHeroDamage", unit: "/분" },
  siegeDamagePerMin: { label: "분당 공성 피해", fallbackKey: "averageSiegeDamage", unit: "/분" },
  healingDonePerMin: { label: "분당 치유량", fallbackKey: "averageHealingDone", unit: "/분" },
  damageTakenPerMin: { label: "분당 받은 피해", fallbackKey: "averageDamageTaken", unit: "/분" },
  experiencePerMin: { label: "분당 경험치", fallbackKey: "averageExperienceContribution", unit: "/분" },
  ccPerMin: { label: "분당 CC 시간", fallbackKey: "averageTimeCCd", unit: "초/분", isDecimal: true },
};

export function PerformanceAndFormSection({ overview }: Props) {
  const { selectedYear } = useStatsYear();
  const [roleScope, setRoleScope] = useState<RoleScope>("ALL");
  const [showAllRecent, setShowAllRecent] = useState(false);

  const playedRoles = useMemo(
    () => overview.roleStats.filter((r) => r.totalGames > 0).map((r) => r.role),
    [overview.roleStats],
  );

  const activeScope: RoleScope = roleScope === "ALL" || overview.performanceByRole[roleScope] ? roleScope : "ALL";
  const perf: PlayerPerformanceMetrics =
    activeScope === "ALL" ? overview.performance : (overview.performanceByRole[activeScope] ?? overview.performance);
  const comparison: PlayerClubComparison =
    activeScope === "ALL"
      ? overview.clubComparison
      : (overview.clubComparisonByRole[activeScope] ?? overview.clubComparison);

  const formChartData = useMemo<FormChartPoint[]>(() => {
    const chronological = overview.recentGames.toReversed();
    return chronological.map((game, index) => {
      const from = Math.max(0, index - ROLLING_WINDOW + 1);
      const windowGames = chronological.slice(from, index + 1);
      const effectiveWins = windowGames.reduce(
        (sum, item) => sum + (item.result === "WIN" ? 1 : item.result === "DRAW" ? 0.5 : 0),
        0,
      );
      const winRateScore = round((effectiveWins / windowGames.length) * 100, 1);
      const opScore = round(
        meanBy(windowGames, (item) => item.opRankScore),
        1,
      );
      const score = round(winRateScore * 0.5 + opScore * 0.5, 1);

      return {
        gameLabel: `G${index + 1}`,
        dateLabel: dayjs(game.playedAt).format("MM/DD"),
        mapLabel: MAP_CATALOG[game.map].nameKo,
        heroLabel: HERO_CATALOG[game.hero]?.nameKo ?? game.hero,
        roleLabel: HeroRoleLabelMap[game.position],
        result: game.result,
        opRank: game.opRank,
        score,
        winRateScore,
        opScore,
      };
    });
  }, [overview.recentGames]);

  const latestPoint = formChartData.at(-1);
  const previousPoint = formChartData.length >= 6 ? formChartData.at(-6) : formChartData.at(0);
  const scoreDelta =
    latestPoint && previousPoint && formChartData.length >= 2
      ? round(latestPoint.score - previousPoint.score, 1)
      : null;

  const visibleRecentGames = showAllRecent ? overview.recentGames.slice(0, 15) : overview.recentGames.slice(0, 5);
  const metricKeys = ROLE_PRIORITY_METRICS[activeScope];

  if (overview.gameStats.totalGames === 0) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* 1) 인게임 퍼포먼스 패널 */}
      <section className="rounded-[14px] border border-white/10 bg-white/3 px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white lg:text-lg">인게임 퍼포먼스</h3>
            <p className="mt-0.5 text-xs text-gray-400">
              {activeScope === "ALL"
                ? "동호회 전체 평균과 비교한 역할별 경기 효율입니다."
                : `${HeroRoleLabelMap[activeScope]} 포지션 동호회 평균과 비교한 기록입니다.`}
            </p>
          </div>
          <div className="flex gap-1.5 overflow-x-auto scrollbar-hide" role="group" aria-label="퍼포먼스 포지션 필터">
            <FilterChip active={activeScope === "ALL"} onClick={() => setRoleScope("ALL")}>
              전체 ({overview.gameStats.totalGames})
            </FilterChip>
            {playedRoles.map((role) => {
              const count = overview.performanceByRole[role]?.totalGames ?? 0;
              return (
                <FilterChip key={role} active={activeScope === role} onClick={() => setRoleScope(role)}>
                  {HeroRoleLabelMap[role]} ({count})
                </FilterChip>
              );
            })}
          </div>
        </div>

        {/* 핵심 효율 4열 */}
        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-y border-white/6 py-3.5 sm:grid-cols-4 sm:gap-x-0 sm:divide-x sm:divide-white/10">
          <MetricHeadline
            label="평균 OP 순위"
            value={`${perf.averageOpRank.toFixed(1)}위`}
            sub={`동호회 평균 ${comparison.clubAverage.averageOpRank.toFixed(1)}위`}
            percentile={comparison.percentiles.averageOpRank}
            first
          />
          <MetricHeadline
            label="MVP · ACE"
            value={`${perf.mvpCount} · ${perf.aceCount}`}
            sub={`MVP ${perf.mvpRate}% / ACE ${perf.aceRate}%`}
          />
          <MetricHeadline
            label="평균 K/D/T · KP"
            value={`${perf.averageKills}/${perf.averageDeaths}/${perf.averageTakedowns}`}
            sub={
              perf.killParticipation !== null
                ? `KDA ${perf.kda.toFixed(2)} · KP ${perf.killParticipation}%`
                : `KDA ${perf.kda.toFixed(2)}`
            }
            percentile={comparison.percentiles.killParticipation}
          />
          <MetricHeadline
            label="데스 시간 비율"
            value={perf.deadTimeRatio !== null ? `${perf.deadTimeRatio}%` : "-"}
            sub={
              comparison.clubAverage.deadTimeRatio !== null
                ? `동호회 평균 ${comparison.clubAverage.deadTimeRatio}%`
                : "경기 시간 기록 없음"
            }
            percentile={comparison.percentiles.deadTimeRatio}
          />
        </div>

        {/* 역할별 분당 지표 + 동호회 평균 대비 백분위 테이블 */}
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-gray-400">
              <tr>
                <th scope="col" className="pb-2 text-left font-medium">
                  지표
                </th>
                <th scope="col" className="pb-2 text-right font-medium">
                  내 기록
                </th>
                <th scope="col" className="pb-2 text-right font-medium">
                  동호회 평균
                </th>
                <th scope="col" className="pb-2 pl-4 text-right font-medium max-sm:hidden">
                  동호회 내 위치
                </th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {metricKeys.map((key) => {
                const meta = METRIC_META[key];
                const usePerMin = perf[key] !== null && comparison.clubAverage[key] !== null;
                const myVal = usePerMin ? (perf[key] as number) : (perf[meta.fallbackKey] as number);
                const clubVal = usePerMin
                  ? (comparison.clubAverage[key] as number)
                  : (comparison.clubAverage[meta.fallbackKey] as number);
                const percentile = comparison.percentiles[key];
                const isAboveAvg = clubVal > 0 ? myVal >= clubVal : false;

                return (
                  <tr key={key} className="border-t border-white/6">
                    <td className="py-2.5 text-left text-gray-300">
                      {usePerMin ? meta.label : meta.label.replace("분당 ", "경기당 평균 ")}
                    </td>
                    <td className={`py-2.5 text-right font-semibold ${isAboveAvg ? "text-gray-100" : "text-gray-300"}`}>
                      {formatMetricValue(myVal, meta.isDecimal)}
                      <span className="ml-0.5 text-xs font-normal text-gray-400">
                        {usePerMin ? meta.unit : meta.isDecimal ? "초" : ""}
                      </span>
                    </td>
                    <td className="py-2.5 text-right text-gray-400">
                      {formatMetricValue(clubVal, meta.isDecimal)}
                      <span className="ml-0.5 text-xs text-gray-500">
                        {usePerMin ? meta.unit : meta.isDecimal ? "초" : ""}
                      </span>
                    </td>
                    <td className="w-48 py-2.5 pl-4 max-sm:hidden">
                      {percentile !== null ? (
                        <div className="flex items-center justify-end gap-2">
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/8">
                            <div
                              className={`h-full rounded-full ${percentile >= 70 ? "bg-cyan-400" : "bg-white/40"}`}
                              style={{ width: `${Math.max(4, percentile)}%` }}
                            />
                          </div>
                          <span className="w-14 text-right text-xs text-gray-400">
                            상위 {Math.max(1, 100 - percentile)}%
                          </span>
                        </div>
                      ) : (
                        <span className="block text-right text-xs text-gray-500">표본 부족</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="mt-3 border-t border-white/6 pt-2.5 text-xs text-gray-400 tabular-nums">
          경기당 평균 캠프 <span className="text-gray-200">{perf.averageMercCamps}회</span> · 회복 구슬{" "}
          <span className="text-gray-200">{perf.averageRegenGlobes}개</span>
          {perf.timedGames < perf.totalGames && (
            <span className="ml-2">(분당 지표 및 데스 시간 비율은 경기 시간이 기록된 {perf.timedGames}경기 기준)</span>
          )}
        </p>
      </section>

      {/* 2) 최근 폼 & 경기 기록 패널 */}
      <section className="rounded-[14px] border border-white/10 bg-white/3 px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white lg:text-lg">
              최근 폼 ({formatStatsYear(selectedYear)} 최근 {formChartData.length}경기)
            </h3>
            <p className="mt-0.5 text-xs text-gray-400">5경기 이동평균 · 승률 50% + 포지션 가중 OP 순위 점수 50%</p>
          </div>
          {latestPoint && (
            <div className="flex items-baseline gap-2 tabular-nums">
              <span className="text-xs text-gray-400">최신 폼</span>
              <span className="text-2xl font-bold text-cyan-300">{latestPoint.score}</span>
              {scoreDelta !== null && scoreDelta !== 0 && (
                <span className={`text-xs font-semibold ${scoreDelta > 0 ? "text-emerald-200" : "text-rose-200"}`}>
                  {scoreDelta > 0 ? `+${scoreDelta}` : scoreDelta}
                </span>
              )}
            </div>
          )}
        </div>

        {formChartData.length > 0 && (
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer minWidth={0} minHeight={0}>
              <LineChart data={formChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#333333" />
                <XAxis dataKey="gameLabel" stroke="#888888" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} stroke="#888888" tick={{ fontSize: 11 }} />
                <ReferenceLine y={50} stroke="#64748b" strokeDasharray="4 4" />
                <Tooltip content={FormTooltip} />
                <Line
                  type="monotone"
                  dataKey="score"
                  name="폼 점수"
                  stroke="#06b6d4"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: "#0a0a12", stroke: "#06b6d4", strokeWidth: 1.5 }}
                  activeDot={{ r: 5, fill: "#22d3ee" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* 최근 경기 컴팩트 리스트 */}
        {visibleRecentGames.length > 0 && (
          <div className="mt-4 border-t border-white/6 pt-4">
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-sm font-bold text-gray-200">최근 경기 기록</h4>
              {overview.recentGames.length > 5 && (
                <button
                  type="button"
                  onClick={() => setShowAllRecent((prev) => !prev)}
                  className="min-h-11 rounded-md px-2 text-xs font-semibold text-cyan-200 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                >
                  {showAllRecent ? "최근 5경기만 보기" : `최근 ${Math.min(15, overview.recentGames.length)}경기 보기`}
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs text-gray-400">
                  <tr>
                    <th scope="col" className="pb-2 text-left font-medium">
                      영웅
                    </th>
                    <th scope="col" className="pb-2 text-left font-medium max-sm:hidden">
                      맵 · 날짜
                    </th>
                    <th scope="col" className="pb-2 text-center font-medium">
                      결과
                    </th>
                    <th scope="col" className="pb-2 text-right font-medium">
                      K/D/T
                    </th>
                    <th scope="col" className="pb-2 text-right font-medium">
                      OP 순위
                    </th>
                    <th scope="col" className="pb-2 text-right font-medium max-sm:hidden">
                      피드백
                    </th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {visibleRecentGames.map((game) => {
                    const heroInfo = HERO_CATALOG[game.hero];
                    const mapName = MAP_CATALOG[game.map].nameKo;
                    const resultLabel = game.result === "WIN" ? "승" : game.result === "LOSE" ? "패" : "무";
                    const resultClass =
                      game.result === "WIN"
                        ? "text-emerald-200"
                        : game.result === "LOSE"
                          ? "text-rose-200"
                          : "text-gray-400";

                    return (
                      <tr key={game.gameId} className="border-t border-white/6 hover:bg-white/5">
                        <td className="py-2 pr-2">
                          <div className="flex items-center gap-2.5">
                            <Image
                              src={heroInfo.image}
                              alt=""
                              width={28}
                              height={28}
                              className="shrink-0 rounded-md border border-white/10"
                            />
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-gray-100">{heroInfo.nameKo}</div>
                              <div className="truncate text-[11px] text-gray-400">
                                {HeroRoleLabelMap[game.position]}
                                <span className="sm:hidden"> · {mapName}</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2 pr-2 text-left max-sm:hidden">
                          <div className="text-gray-200">{mapName}</div>
                          <div className="text-xs text-gray-400">
                            {dayjs(game.playedAt).format("MM/DD")} · {game.matchType === "LUNCH" ? "점심" : "저녁"}{" "}
                            {game.gameNumber}경기
                          </div>
                        </td>
                        <td className={`py-2 text-center font-semibold ${resultClass}`}>{resultLabel}</td>
                        <td className="py-2 text-right text-gray-200">
                          {game.kills}/{game.deaths}/{game.takedowns}
                        </td>
                        <td className="py-2 text-right">
                          {game.isMvp ? (
                            <span className="inline-flex rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                              MVP
                            </span>
                          ) : game.isAce ? (
                            <span className="inline-flex rounded-full border border-purple-400/40 bg-purple-500/15 px-2 py-0.5 text-[11px] font-semibold text-purple-200">
                              ACE
                            </span>
                          ) : (
                            <span className="text-gray-300">{game.opRank}위</span>
                          )}
                        </td>
                        <td className="py-2 pl-2 text-right max-sm:hidden">
                          {game.hasFeedback ? (
                            <Link
                              href={`/match-history/${game.matchId}/feedback`}
                              className="text-xs font-semibold text-cyan-200 hover:underline"
                            >
                              보기 →
                            </Link>
                          ) : (
                            <span className="text-xs text-gray-600">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  readonly active: boolean;
  readonly onClick: () => void;
  readonly children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-9 shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
        active
          ? "border-cyan-300/80 bg-cyan-300/15 text-cyan-100"
          : "border-white/15 text-gray-300 hover:bg-white/10 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

function MetricHeadline({
  label,
  value,
  sub,
  percentile,
  first = false,
}: {
  readonly label: string;
  readonly value: string;
  readonly sub: string;
  readonly percentile?: number | null;
  readonly first?: boolean;
}) {
  return (
    <div className={first ? "pr-3" : "sm:px-4"}>
      <div className="flex items-center justify-between gap-1">
        <span className="text-xs font-medium text-gray-400">{label}</span>
        {percentile !== undefined && percentile !== null && (
          <span className="text-[11px] font-semibold text-cyan-200 tabular-nums">
            상위 {Math.max(1, 100 - percentile)}%
          </span>
        )}
      </div>
      <p className="mt-1 text-xl font-bold text-white tabular-nums">{value}</p>
      <p className="mt-0.5 text-xs text-gray-400 tabular-nums">{sub}</p>
    </div>
  );
}

function FormTooltip({ active, payload }: TooltipContentProps<number, string>) {
  if (!active || !payload?.length || !payload[0].payload) {
    return null;
  }

  const point = payload[0].payload as FormChartPoint;
  const resultText = point.result === "WIN" ? "승" : point.result === "LOSE" ? "패" : "무";

  return (
    <div
      style={{
        backgroundColor: "#1a1a2e",
        border: "1px solid #333333",
        borderRadius: 8,
        padding: "10px 12px",
        color: "#e0e0e0",
        fontSize: 12,
        minWidth: 200,
        lineHeight: 1.6,
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 4 }}>
        {point.dateLabel} · {resultText} · OP {point.opRank}위
      </div>
      <div>
        {point.mapLabel} · {point.heroLabel} ({point.roleLabel})
      </div>
      <div style={{ marginTop: 6, color: "#67e8f9", fontWeight: 700 }}>폼 점수: {point.score}</div>
      <div>최근 5경기 승률 점수: {point.winRateScore}</div>
      <div>최근 5경기 OP 점수: {point.opScore}</div>
    </div>
  );
}

function formatMetricValue(value: number, isDecimal = false): string {
  if (isDecimal) return value.toFixed(1);
  return commarize(Math.round(value));
}
