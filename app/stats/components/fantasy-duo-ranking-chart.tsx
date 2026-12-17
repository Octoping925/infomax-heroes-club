"use client";

import type { DuoOrderMode, DuoSortMode, FantasyDuoWinRateResponse, RecentResultChar } from "@/app/api/stats/types";
import { type LunchDinnerUnit, statsQueryKeys } from "@/config/query-keys";
import type { HeroRole } from "@/domain/hots/models";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useStatsYear } from "../hooks/useStatsYearFilter";
import { buildStatsUrl } from "../utils/build-stats-url";

interface FantasyDuoRankingChartProps {
  readonly onSelectPlayer?: (playerId: string) => void;
}

const MIN_COUNT_PRESETS: Record<LunchDinnerUnit, ReadonlyArray<number>> = {
  game: [5, 10, 20, 30],
  match: [2, 3, 5, 10],
};

const SORT_OPTIONS: ReadonlyArray<{ value: DuoSortMode; label: string }> = [
  { value: "conservative", label: "신뢰도 보정순" },
  { value: "synergy", label: "시너지 리프트순" },
  { value: "winRate", label: "순수 승률순" },
  { value: "games", label: "경기 수순" },
];

const ROLE_SHORT_LABEL: Record<HeroRole, string> = {
  TANKER: "탱",
  OFFLANER: "투",
  MAIN_DEALER: "메딜",
  SUB_DEALER: "서딜",
  HEALER: "힐",
};

const FETCH_LIMIT = 300;

/**
 * '환상의 듀오 & 지옥의 듀오' 랭킹
 */
export function FantasyDuoRankingChart({ onSelectPlayer }: FantasyDuoRankingChartProps) {
  const { selectedYear } = useStatsYear();
  const year = selectedYear ?? undefined;
  const [order, setOrder] = useState<DuoOrderMode>("best");
  const [unit, setUnit] = useState<LunchDinnerUnit>("game");
  const [sort, setSort] = useState<DuoSortMode>("conservative");
  const [minCountByUnit, setMinCountByUnit] = useState<Record<LunchDinnerUnit, number>>({
    match: 3,
    game: 5,
  });
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>("");
  const minCount = minCountByUnit[unit];

  const { data, error } = useSuspenseQuery<FantasyDuoWinRateResponse[]>({
    queryKey: statsQueryKeys.stats.players.fantasyDuo({
      unit,
      minCount,
      limit: FETCH_LIMIT,
      year,
      sort,
      order,
    }),
    queryFn: async () => {
      const response = await fetch(
        buildStatsUrl("/api/stats/players/fantasy-duo", {
          unit,
          minCount,
          limit: FETCH_LIMIT,
          year,
          sort,
          order,
        }),
      );
      if (!response.ok) {
        throw new Error("데이터를 불러오는데 실패했습니다.");
      }
      return (await response.json()) as FantasyDuoWinRateResponse[];
    },
  });

  const playerOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of data) {
      map.set(item.playerA.playerId, item.playerA.playerNickname);
      map.set(item.playerB.playerId, item.playerB.playerNickname);
    }
    return Array.from(map.entries())
      .map(([id, nickname]) => ({ id, nickname }))
      .toSorted((a, b) => a.nickname.localeCompare(b.nickname));
  }, [data]);

  const effectiveSelectedPlayerId = playerOptions.some((p) => p.id === selectedPlayerId) ? selectedPlayerId : "";

  const filteredRows = useMemo(() => {
    if (!effectiveSelectedPlayerId) return data;
    return data.filter(
      (item) =>
        item.playerA.playerId === effectiveSelectedPlayerId || item.playerB.playerId === effectiveSelectedPlayerId,
    );
  }, [data, effectiveSelectedPlayerId]);

  const topThree = filteredRows.slice(0, 3);
  const visibleRows = filteredRows.slice(0, 100);

  if (error) {
    return (
      <div className="flex justify-center py-12">
        <p className="text-rose-300">❌ {error.message}</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* 컨트롤 바 */}
      <section className="rounded-[14px] border border-white/10 bg-white/3 p-3.5 sm:p-4 space-y-3.5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          {/* 환상 / 지옥 토글 */}
          <div
            className="grid w-full grid-cols-2 rounded-xl border border-white/10 bg-black/30 p-1 sm:inline-flex sm:w-auto"
            role="group"
            aria-label="듀오 유형"
          >
            <button
              type="button"
              aria-pressed={order === "best"}
              onClick={() => setOrder("best")}
              className={`min-h-10 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:px-4 ${
                order === "best" ? "bg-cyan-500 text-black" : "text-gray-300 hover:text-white"
              }`}
            >
              환상의 듀오
            </button>
            <button
              type="button"
              aria-pressed={order === "worst"}
              onClick={() => setOrder("worst")}
              className={`min-h-10 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:px-4 ${
                order === "worst" ? "bg-rose-500 text-white" : "text-gray-300 hover:text-white"
              }`}
            >
              지옥의 듀오
            </button>
          </div>

          {/* 경기 / 내전 단위 */}
          <div
            className="grid w-full grid-cols-2 rounded-lg border border-white/10 bg-black/30 p-0.5 sm:inline-flex sm:w-auto"
            role="group"
            aria-label="집계 단위"
          >
            {(
              [
                { value: "game", label: "경기 기준" },
                { value: "match", label: "내전 기준" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={unit === opt.value}
                onClick={() => setUnit(opt.value)}
                className={`min-h-9 rounded-md px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                  unit === opt.value ? "bg-white/15 text-white" : "text-gray-400 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-white/10 pt-3 sm:flex-row sm:flex-wrap sm:items-center">
          {/* 최소 표본 프리셋 */}
          <div className="space-y-1.5 sm:flex sm:items-center sm:gap-1.5 sm:space-y-0">
            <span className="block text-xs font-medium text-gray-400 sm:mr-1">
              최소 {unit === "match" ? "내전" : "경기"}
            </span>
            <div className="grid grid-cols-4 gap-1.5 sm:flex">
              {MIN_COUNT_PRESETS[unit].map((preset) => {
                const active = minCount === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMinCountByUnit((prev) => ({ ...prev, [unit]: preset }))}
                    className={`min-h-9 rounded-lg border px-2 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:px-2.5 ${
                      active
                        ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                        : "border-white/10 bg-white/4 text-gray-300 hover:bg-white/10"
                    }`}
                  >
                    {preset}
                    {unit === "match" ? "회+" : "판+"}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:ml-auto sm:flex sm:items-center">
            <select
              aria-label="정렬 기준"
              value={sort}
              onChange={(event) => setSort(event.target.value as DuoSortMode)}
              className="min-h-10 w-full rounded-lg border border-white/15 bg-[#0a0a12] px-2.5 text-xs font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:w-auto sm:px-3"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <select
              aria-label="특정 선수 듀오 필터"
              value={effectiveSelectedPlayerId}
              onChange={(event) => setSelectedPlayerId(event.target.value)}
              className="min-h-10 w-full rounded-lg border border-white/15 bg-[#0a0a12] px-2.5 text-xs font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:w-auto sm:max-w-44 sm:px-3"
            >
              <option value="">전체 선수 ({playerOptions.length})</option>
              {playerOptions.map((player) => (
                <option key={player.id} value={player.id}>
                  {player.nickname}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-gray-400">
          <span className="text-gray-200">시너지 리프트</span>는 두 선수 개별 평균 승률 대비 같은 팀일 때 승률 변화폭(
          <span className="tabular-nums">+%p</span>)입니다.
        </p>
      </section>

      {filteredRows.length === 0 ? (
        <div className="rounded-[14px] border border-white/10 bg-white/3 py-12 text-center text-sm text-gray-400">
          조건에 맞는 듀오 데이터가 없습니다. 최소 경기 기준을 낮춰보세요.
        </div>
      ) : (
        <>
          {/* Top 3 포디움 카드 */}
          <section className="grid gap-3 md:grid-cols-3" aria-label="상위 3개 듀오">
            {topThree.map((item, idx) => {
              const railColor =
                order === "worst"
                  ? idx === 0
                    ? "bg-rose-500"
                    : idx === 1
                      ? "bg-rose-400/70"
                      : "bg-rose-300/40"
                  : idx === 0
                    ? "bg-amber-400"
                    : idx === 1
                      ? "bg-cyan-400"
                      : "bg-indigo-400";

              return (
                <article
                  key={`${item.playerA.playerId}-${item.playerB.playerId}`}
                  className="flex overflow-hidden rounded-[14px] border border-white/10 bg-white/3"
                >
                  <div className={`w-1.5 shrink-0 ${railColor}`} aria-hidden="true" />
                  <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-gray-400">#{idx + 1}</span>
                      <SynergyLiftBadge value={item.synergyLift} />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-white">
                      <PlayerLinkButton
                        playerId={item.playerA.playerId}
                        nickname={item.playerA.playerNickname}
                        role={item.playerA.primaryRole}
                        onSelectPlayer={onSelectPlayer}
                      />
                      <span className="text-gray-500">×</span>
                      <PlayerLinkButton
                        playerId={item.playerB.playerId}
                        nickname={item.playerB.playerNickname}
                        role={item.playerB.primaryRole}
                        onSelectPlayer={onSelectPlayer}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between tabular-nums">
                        <span
                          className={`text-xl font-bold ${
                            item.winRate >= 50 ? "text-emerald-300" : "text-rose-300"
                          }`}
                        >
                          {item.winRate}%
                        </span>
                        <span className="text-xs text-gray-300">
                          {item.wins}승 {item.losses}패{item.draws > 0 ? ` ${item.draws}무` : ""} ({item.totalGames}
                          {unit === "match" ? "회" : "판"})
                        </span>
                      </div>
                      <WinRateBar winRate={item.winRate} />
                    </div>

                    <div className="mt-auto flex items-center justify-between border-t border-white/8 pt-2 text-[11px] text-gray-400">
                      <span className="tabular-nums">기대 승률 {item.expectedWinRate}%</span>
                      <RecentDots sequence={item.recent5} />
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          {/* 모바일 전용 카드 리스트 (가로 스크롤 제거) */}
          <section className="overflow-hidden rounded-[14px] border border-white/10 bg-white/3 md:hidden" aria-label="전체 듀오 순위">
            <div className="border-b border-white/10 bg-white/4 px-3.5 py-2.5 text-xs font-semibold text-gray-300">
              전체 순위 ({visibleRows.length}쌍)
            </div>
            <ul className="divide-y divide-white/8">
              {visibleRows.map((item, index) => (
                <li key={`${item.playerA.playerId}:${item.playerB.playerId}`} className="space-y-2 px-3.5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-baseline gap-2">
                      <span className="w-6 shrink-0 text-xs font-semibold tabular-nums text-gray-400">
                        #{index + 1}
                      </span>
                      <div className="flex flex-wrap items-center gap-1 text-sm font-semibold text-white">
                        <PlayerLinkButton
                          playerId={item.playerA.playerId}
                          nickname={item.playerA.playerNickname}
                          role={item.playerA.primaryRole}
                          onSelectPlayer={onSelectPlayer}
                        />
                        <span className="text-gray-500">×</span>
                        <PlayerLinkButton
                          playerId={item.playerB.playerId}
                          nickname={item.playerB.playerNickname}
                          role={item.playerB.primaryRole}
                          onSelectPlayer={onSelectPlayer}
                        />
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-base font-bold tabular-nums ${
                        item.winRate >= 50 ? "text-emerald-300" : "text-rose-300"
                      }`}
                    >
                      {item.winRate}%
                    </span>
                  </div>

                  <WinRateBar winRate={item.winRate} />

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums text-gray-300">
                    <span>
                      {item.wins}승 {item.losses}패{item.draws > 0 ? ` ${item.draws}무` : ""}{" "}
                      <span className="text-gray-400">({item.totalGames})</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <SynergyLiftBadge value={item.synergyLift} />
                      <RecentDots sequence={item.recent5} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* 데스크톱 순위표 */}
          <section className="hidden overflow-x-auto rounded-[14px] border border-white/10 bg-white/3 md:block">
            <table className="w-full text-sm">
              <thead className="border-b border-white/10 bg-white/4 text-xs text-gray-400">
                <tr>
                  <th className="w-12 px-3 py-3 text-right font-medium">#</th>
                  <th className="px-3 py-3 text-left font-medium">듀오</th>
                  <th className="w-40 px-3 py-3 text-left font-medium">승률</th>
                  <th className="w-28 px-3 py-3 text-right font-medium">시너지</th>
                  <th className="w-32 px-3 py-3 text-right font-medium">전적</th>
                  <th className="w-28 px-3 py-3 text-right font-medium">최근 5</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 tabular-nums">
                {visibleRows.map((item, index) => (
                  <tr
                    key={`${item.playerA.playerId}:${item.playerB.playerId}`}
                    className="transition-colors hover:bg-white/5"
                  >
                    <td className="px-3 py-3 text-right text-gray-400">{index + 1}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-1.5 font-semibold text-white">
                        <PlayerLinkButton
                          playerId={item.playerA.playerId}
                          nickname={item.playerA.playerNickname}
                          role={item.playerA.primaryRole}
                          onSelectPlayer={onSelectPlayer}
                        />
                        <span className="text-gray-500">×</span>
                        <PlayerLinkButton
                          playerId={item.playerB.playerId}
                          nickname={item.playerB.playerNickname}
                          role={item.playerB.primaryRole}
                          onSelectPlayer={onSelectPlayer}
                        />
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-12 font-semibold ${
                            item.winRate >= 50 ? "text-emerald-300" : "text-rose-300"
                          }`}
                        >
                          {item.winRate}%
                        </span>
                        <div className="flex-1">
                          <WinRateBar winRate={item.winRate} />
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <SynergyLiftBadge value={item.synergyLift} />
                    </td>
                    <td className="px-3 py-3 text-right text-gray-200">
                      {item.wins}승 {item.losses}패{item.draws > 0 ? ` ${item.draws}무` : ""}
                      <span className="ml-1 text-xs text-gray-400">({item.totalGames})</span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end">
                        <RecentDots sequence={item.recent5} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}

function PlayerLinkButton({
  playerId,
  nickname,
  role,
  onSelectPlayer,
}: {
  readonly playerId: string;
  readonly nickname: string;
  readonly role: HeroRole | null;
  readonly onSelectPlayer?: (playerId: string) => void;
}) {
  return (
    <span className="inline-flex items-center gap-1">
      {onSelectPlayer ? (
        <button
          type="button"
          onClick={() => onSelectPlayer(playerId)}
          className="hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
        >
          {nickname}
        </button>
      ) : (
        <span>{nickname}</span>
      )}
      {role && (
        <span className="rounded bg-white/8 px-1.5 py-0.5 text-[10px] font-medium text-gray-300">
          {ROLE_SHORT_LABEL[role]}
        </span>
      )}
    </span>
  );
}

function SynergyLiftBadge({ value }: { readonly value: number }) {
  const isPositive = value > 0;
  const isNegative = value < 0;
  const label = `${isPositive ? "+" : ""}${value.toFixed(1)}%p`;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
        isPositive
          ? "border-cyan-400/35 bg-cyan-500/15 text-cyan-200"
          : isNegative
            ? "border-rose-400/35 bg-rose-500/15 text-rose-200"
            : "border-white/15 bg-white/5 text-gray-300"
      }`}
    >
      {label}
    </span>
  );
}

function WinRateBar({ winRate }: { readonly winRate: number }) {
  const clamped = Math.max(0, Math.min(100, winRate));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <div
        className={`h-full rounded-full ${clamped >= 50 ? "bg-emerald-400/80" : "bg-rose-400/80"}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

function RecentDots({ sequence }: { readonly sequence: ReadonlyArray<RecentResultChar> }) {
  if (sequence.length === 0) return <span className="text-xs text-gray-500">-</span>;
  return (
    <div role="img" className="inline-flex items-center gap-1" aria-label={`최근 결과 ${sequence.join(" ")}`}>
      {sequence.map((result, idx) => (
        <span
          key={`${idx}-${result}`}
          title={result === "W" ? "승" : result === "L" ? "패" : "무"}
          className={`h-2.5 w-2.5 rounded-full ${
            result === "W" ? "bg-emerald-400" : result === "L" ? "bg-rose-400" : "bg-gray-500"
          }`}
        />
      ))}
    </div>
  );
}
