"use client";

import type { PlayerOverviewResponse } from "@/app/api/stats/types";
import { resolveScrimTierByScore } from "@/app/stats/utils/scrim-tier";
import { HeroRoleLabelMap } from "@/domain/hots/models";
import { formatStatsYear, useStatsYear } from "../../hooks/useStatsYearFilter";
import { useEffect, useRef, useState } from "react";

interface Props {
  readonly overview: PlayerOverviewResponse;
  readonly onOpenStatCard: () => void;
}

export function ProfileHeroHeader({ overview, onOpenStatCard }: Props) {
  const { selectedYear } = useStatsYear();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const tier = resolveScrimTierByScore(overview.standing.score);
  const hasRecords = overview.matchStats.totalGames > 0 || overview.gameStats.totalGames > 0;
  const recentTen = overview.recentGames.slice(0, 10);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopyLink() {
    if (globalThis.window === undefined) return;
    try {
      await navigator.clipboard.writeText(globalThis.window.location.href);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // 클립보드 권한 거부 시 조용히 무시한다.
    }
  }

  return (
    <section
      aria-label="플레이어 프로필"
      className="relative overflow-hidden rounded-[14px] border border-white/10 bg-white/3"
    >
      <div className="flex">
        {/* 시그니처 6px 랭크 레일 */}
        <div className={`w-1.5 shrink-0 ${hasRecords ? tier.railClassName : "bg-white/15"}`} aria-hidden="true" />

        <div className="flex min-w-0 flex-1 flex-col gap-4 px-4 py-4 sm:px-5 sm:py-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">{overview.playerName}</h2>
                <span className="text-sm font-medium text-gray-400">{overview.playerNickname}</span>
                {hasRecords && (
                  <span
                    className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tier.className}`}
                  >
                    {tier.label}
                  </span>
                )}
                {overview.primaryRole && (
                  <span className="inline-flex items-center whitespace-nowrap rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-xs font-semibold text-gray-200">
                    주 포지션 · {HeroRoleLabelMap[overview.primaryRole]}
                  </span>
                )}
              </div>

              {hasRecords ? (
                <p className="text-xs text-gray-400 tabular-nums sm:text-sm">
                  {formatStatsYear(selectedYear)} 내전 순위{" "}
                  <span className="font-semibold text-gray-100">
                    {overview.standing.rank !== null
                      ? `${overview.standing.totalRankedPlayers}명 중 ${overview.standing.rank}위`
                      : "-"}
                  </span>
                  <span className="mx-1.5 text-gray-600">·</span>
                  종합 점수 <span className="font-semibold text-gray-100">{overview.standing.score.toFixed(1)}점</span>
                  {overview.standing.nextTierLabel && overview.standing.pointsToNextTier !== null && (
                    <>
                      <span className="mx-1.5 text-gray-600">·</span>
                      <span>
                        {overview.standing.nextTierLabel}까지{" "}
                        <span className="font-medium text-gray-200">
                          {overview.standing.pointsToNextTier.toFixed(1)}점
                        </span>
                      </span>
                    </>
                  )}
                </p>
              ) : (
                <p className="text-sm text-gray-400">{formatStatsYear(selectedYear)} 기록된 내전 데이터가 없습니다.</p>
              )}

              {overview.styleTags.length > 0 && (
                <ul className="flex flex-wrap gap-1.5 pt-0.5" aria-label="플레이 성향 태그">
                  {overview.styleTags.map((tag) => (
                    <li
                      key={tag.key}
                      title={tag.description}
                      className="inline-flex items-center rounded-full border border-cyan-300/30 bg-cyan-300/10 px-2.5 py-0.5 text-xs font-semibold text-cyan-100"
                    >
                      {tag.label}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="min-h-11 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-sm font-medium text-gray-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
              >
                {copied ? "링크 복사됨" : "링크 복사"}
              </button>
              <button
                type="button"
                onClick={onOpenStatCard}
                disabled={!hasRecords}
                className={`min-h-11 rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                  hasRecords
                    ? "bg-cyan-500 text-black hover:bg-cyan-400"
                    : "cursor-not-allowed bg-white/10 text-gray-500"
                }`}
              >
                전적 카드 생성
              </button>
            </div>
          </div>

          {recentTen.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/6 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="shrink-0 whitespace-nowrap text-xs font-medium text-gray-400">
                  최근 {recentTen.length}경기
                </span>
                <ul className="flex items-center gap-1" aria-label="최근 경기 결과">
                  {recentTen.map((game) => {
                    const label = game.result === "WIN" ? "승" : game.result === "LOSE" ? "패" : "무";
                    const colorClass =
                      game.result === "WIN"
                        ? "bg-emerald-200/20 text-emerald-200 border-emerald-200/30"
                        : game.result === "LOSE"
                          ? "bg-rose-200/15 text-rose-200 border-rose-200/25"
                          : "bg-white/10 text-gray-300 border-white/15";
                    return (
                      <li
                        key={game.gameId}
                        title={`${game.hero} · ${label} (OP ${game.opRank}위)`}
                        className={`inline-flex h-6 w-6 items-center justify-center rounded border text-[11px] font-semibold ${colorClass}`}
                      >
                        {label}
                      </li>
                    );
                  })}
                </ul>
              </div>
              <p className="text-xs text-gray-400 tabular-nums">
                최근 {recentTen.length}경기{" "}
                <span className="font-semibold text-gray-200">
                  {recentTen.filter((g) => g.result === "WIN").length}승{" "}
                  {recentTen.filter((g) => g.result === "LOSE").length}패
                </span>
                {overview.matchStreak.result === "WIN" && overview.matchStreak.count >= 2 && (
                  <span className="ml-2 font-semibold text-emerald-200">
                    · 내전 {overview.matchStreak.count}연승 중
                  </span>
                )}
                {overview.matchStreak.result === "LOSE" && overview.matchStreak.count >= 2 && (
                  <span className="ml-2 font-semibold text-rose-200">· 내전 {overview.matchStreak.count}연패 중</span>
                )}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
