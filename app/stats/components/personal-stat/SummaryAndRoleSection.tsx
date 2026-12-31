"use client";

import { formatWinRate } from "@/utils/format-win-rate";
import type { PlayerOverviewResponse } from "@/app/api/stats/types";
import type { WinRateStats } from "@/domain/hots/service/record-stats";
import { HeroRoleLabelMap } from "@/domain/hots/models";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface Props {
  readonly overview: PlayerOverviewResponse;
}

const MIN_SITUATION_SAMPLE = 3;

export function SummaryAndRoleSection({ overview }: Props) {
  const { matchStats, gameStats, matchStreak, situationStats, roleStats } = overview;

  const situationRows: ReadonlyArray<{
    readonly label: string;
    readonly stats: WinRateStats;
    readonly unit: "회" | "경기";
  }> = [
    { label: "점심 내전", stats: situationStats.lunch, unit: "회" },
    { label: "저녁 내전", stats: situationStats.dinner, unit: "회" },
    { label: "팀장 출전", stats: situationStats.leader, unit: "회" },
    { label: "일반 팀원", stats: situationStats.member, unit: "회" },
    { label: "팀 변경 경기", stats: situationStats.switchedTeam, unit: "경기" },
  ];

  const maxRoleGames = Math.max(1, ...roleStats.map((r) => r.totalGames));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* 좌측: 승률 & 상황별 전적 */}
      <Card render={<section />} className="px-4 py-4 sm:px-5 lg:col-span-5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-base font-bold text-white lg:text-lg">승률 & 상황별 전적</h3>
          <span className="text-xs text-gray-400 tabular-nums">내전 {matchStats.totalGames}회</span>
        </div>

        <div className="mt-4 grid grid-cols-2 divide-x divide-white/10 border-y border-white/6 py-3.5">
          <div className="pr-3">
            <p className="text-xs font-medium text-gray-400">내전 승률</p>
            <p className={`mt-1 text-2xl font-bold tabular-nums sm:text-3xl ${winRateColor(matchStats)}`}>
              {matchStats.totalGames > 0 ? formatWinRate(matchStats.winRate) : "-"}
            </p>
            <p className="mt-1 text-xs text-gray-400 tabular-nums">
              {formatRecord(matchStats)}
              {matchStreak.result === "WIN" && matchStreak.count >= 2 && (
                <span className="ml-1.5 font-semibold text-emerald-200">· {matchStreak.count}연승</span>
              )}
              {matchStreak.result === "LOSE" && matchStreak.count >= 2 && (
                <span className="ml-1.5 font-semibold text-rose-200">· {matchStreak.count}연패</span>
              )}
            </p>
          </div>
          <div className="pl-4">
            <p className="text-xs font-medium text-gray-400">경기 승률</p>
            <p className={`mt-1 text-2xl font-bold tabular-nums sm:text-3xl ${winRateColor(gameStats)}`}>
              {gameStats.totalGames > 0 ? formatWinRate(gameStats.winRate) : "-"}
            </p>
            <p className="mt-1 text-xs text-gray-400 tabular-nums">
              {formatRecord(gameStats)} · {gameStats.totalGames}경기
            </p>
          </div>
        </div>

        <Table className="mt-2">
          <TableHeader className="sr-only">
            <TableRow>
              <TableHead scope="col">구분</TableHead>
              <TableHead scope="col">전적</TableHead>
              <TableHead scope="col">승률</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {situationRows.map((row) => {
              const isLowSample = row.stats.totalGames > 0 && row.stats.totalGames < MIN_SITUATION_SAMPLE;
              return (
                <TableRow key={row.label} className="border-t border-white/6 first:border-t-0">
                  <TableCell className="py-2.5 text-left text-gray-300">
                    {row.label}
                    {isLowSample && <span className="ml-1.5 text-[11px] text-gray-500">표본 부족</span>}
                  </TableCell>
                  <TableCell className="py-2.5 text-right text-xs text-gray-400">
                    {row.stats.totalGames > 0
                      ? `${formatRecord(row.stats)} (${row.stats.totalGames}${row.unit})`
                      : "기록 없음"}
                  </TableCell>
                  <TableCell className={`w-16 py-2.5 text-right font-semibold ${winRateColor(row.stats, isLowSample)}`}>
                    {row.stats.totalGames > 0 ? formatWinRate(row.stats.winRate) : "-"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>

      {/* 우측: 포지션 분포 & 역할별 승률 */}
      <Card render={<section />} className="px-4 py-4 sm:px-5 lg:col-span-7">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-base font-bold text-white lg:text-lg">포지션 분포 & 역할별 승률</h3>
          <span className="text-xs text-gray-400 tabular-nums">총 {gameStats.totalGames}경기</span>
        </div>

        <Table className="mt-3">
          <TableHeader>
            <TableRow>
              <TableHead scope="col" className="pb-2">
                포지션
              </TableHead>
              <TableHead scope="col" className="pb-2 max-sm:hidden">
                비중
              </TableHead>
              <TableHead scope="col" className="pb-2 text-right">
                경기 수
              </TableHead>
              <TableHead scope="col" className="pb-2 text-right">
                승률
              </TableHead>
              <TableHead scope="col" className="pb-2 text-right max-sm:hidden">
                KDA
              </TableHead>
              <TableHead scope="col" className="pb-2 text-right">
                평균 OP
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {roleStats.map((role) => {
              const barWidth =
                role.totalGames > 0 ? Math.max(6, Math.round((role.totalGames / maxRoleGames) * 100)) : 0;
              const isPrimary = overview.primaryRole === role.role;
              const isLowSample = role.totalGames > 0 && role.totalGames < MIN_SITUATION_SAMPLE;

              return (
                <TableRow key={role.role} className="border-t border-white/6">
                  <TableCell className="py-2.5 pr-2 text-left">
                    <span className={`font-semibold ${role.totalGames > 0 ? "text-gray-100" : "text-gray-500"}`}>
                      {HeroRoleLabelMap[role.role]}
                    </span>
                    {isPrimary && (
                      <span className="ml-1.5 rounded-full border border-cyan-300/40 bg-cyan-300/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-100">
                        주력
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="w-36 py-2.5 pr-3 max-sm:hidden">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/8">
                        <div
                          className={`h-full rounded-full ${isPrimary ? "bg-cyan-400" : "bg-white/40"}`}
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                      <span className="w-10 text-right text-xs text-gray-400">{role.share}%</span>
                    </div>
                  </TableCell>
                  <TableCell className="py-2.5 text-right">
                    <div className={role.totalGames > 0 ? "font-medium text-gray-200" : "text-gray-500"}>
                      {role.totalGames}
                      <span className="ml-0.5 text-xs text-gray-400">경기</span>
                    </div>
                    <div className="text-[11px] text-gray-400 sm:hidden">{role.share}%</div>
                  </TableCell>
                  <TableCell className="py-2.5 text-right">
                    <div className={`font-semibold ${winRateColor(role, isLowSample)}`}>
                      {role.totalGames > 0 ? formatWinRate(role.winRate) : "-"}
                    </div>
                    {role.totalGames > 0 && (
                      <div className="text-[11px] text-gray-400 max-sm:hidden">{formatRecord(role)}</div>
                    )}
                  </TableCell>
                  <TableCell className="py-2.5 text-right text-gray-300 max-sm:hidden">
                    {role.totalGames > 0 ? (role.kda?.toFixed(2) ?? "-") : "-"}
                  </TableCell>
                  <TableCell className="py-2.5 text-right text-gray-200">
                    {role.totalGames > 0 ? (
                      <>
                        {role.averageOpRank.toFixed(1)}
                        <span className="ml-0.5 text-xs text-gray-400">위</span>
                      </>
                    ) : (
                      <span className="text-gray-500">-</span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        <p className="mt-3 border-t border-white/6 pt-2.5 text-xs text-gray-400">
          3경기 미만 구간은 표본 부족으로 승률 색상을 약하게 표시합니다.
        </p>
      </Card>
    </div>
  );
}

function formatRecord(stats: WinRateStats): string {
  const base = `${stats.wins}승 ${stats.losses}패`;
  return stats.draws > 0 ? `${base} ${stats.draws}무` : base;
}

function winRateColor(stats: WinRateStats, muted = false): string {
  if (stats.totalGames === 0) return "text-gray-500";
  if (muted) return "text-gray-300";
  return (stats.winRate ?? 0) >= 50 ? "text-emerald-200" : "text-rose-200";
}
