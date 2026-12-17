"use client";

import type { DuoOrderMode, DuoSortMode, HeroDuoWinRateResponse } from "@/app/api/stats/types";
import { statsQueryKeys } from "@/config/query-keys";
import { HERO_CATALOG, MAP_CATALOG } from "@/domain/hots/constants";
import { GameMap, type HeroRole } from "@/domain/hots/models";
import { useSuspenseQuery } from "@tanstack/react-query";
import Image from "next/image";
import { useMemo, useState } from "react";
import { useStatsYear } from "../hooks/useStatsYearFilter";
import { buildStatsUrl } from "../utils/build-stats-url";

interface HeroDuoRankingChartProps {
  readonly onSelectPlayer?: (playerId: string) => void;
}

type RoleComboFilter = "ALL" | "TANK_DEALER" | "TANK_HEALER" | "DEALER_HEALER" | "OFFLANER_HEALER" | "DEALER_DEALER";

const MIN_GAME_PRESETS = [3, 5, 10, 15] as const;

const SORT_OPTIONS: ReadonlyArray<{ value: DuoSortMode; label: string }> = [
  { value: "conservative", label: "신뢰도 보정순" },
  { value: "synergy", label: "시너지 리프트순" },
  { value: "winRate", label: "순수 승률순" },
  { value: "games", label: "경기 수순" },
];

const ROLE_COMBO_OPTIONS: ReadonlyArray<{ value: RoleComboFilter; label: string }> = [
  { value: "ALL", label: "전체 역할 조합" },
  { value: "TANK_DEALER", label: "탱커 + 딜러" },
  { value: "TANK_HEALER", label: "탱커 + 힐러" },
  { value: "DEALER_HEALER", label: "딜러 + 힐러" },
  { value: "OFFLANER_HEALER", label: "투사 + 힐러" },
  { value: "DEALER_DEALER", label: "딜러 + 딜러" },
];

const ROLE_SHORT_LABEL: Record<HeroRole, string> = {
  TANKER: "탱",
  OFFLANER: "투",
  MAIN_DEALER: "메딜",
  SUB_DEALER: "서딜",
  HEALER: "힐",
};

const FETCH_LIMIT = 300;
const MAP_ENTRIES = Object.values(GameMap)
  .map((map) => ({ map, label: MAP_CATALOG[map].nameKo }))
  .toSorted((a, b) => a.label.localeCompare(b.label, "ko"));

function isDealer(role: HeroRole): boolean {
  return role === "MAIN_DEALER" || role === "SUB_DEALER";
}

function matchesRoleCombo(roleA: HeroRole, roleB: HeroRole, filter: RoleComboFilter): boolean {
  if (filter === "ALL") return true;
  if (filter === "TANK_DEALER") return (roleA === "TANKER" && isDealer(roleB)) || (roleB === "TANKER" && isDealer(roleA));
  if (filter === "TANK_HEALER") return (roleA === "TANKER" && roleB === "HEALER") || (roleB === "TANKER" && roleA === "HEALER");
  if (filter === "DEALER_HEALER") return (isDealer(roleA) && roleB === "HEALER") || (isDealer(roleB) && roleA === "HEALER");
  if (filter === "OFFLANER_HEALER") return (roleA === "OFFLANER" && roleB === "HEALER") || (roleB === "OFFLANER" && roleA === "HEALER");
  if (filter === "DEALER_DEALER") return isDealer(roleA) && isDealer(roleB);
  return true;
}

/**
 * 영웅 조합 시너지(같은 팀) 랭킹
 */
export function HeroDuoRankingChart({ onSelectPlayer }: HeroDuoRankingChartProps) {
  const { selectedYear } = useStatsYear();
  const year = selectedYear ?? undefined;
  const [order, setOrder] = useState<DuoOrderMode>("best");
  const [sort, setSort] = useState<DuoSortMode>("conservative");
  const [minCount, setMinCount] = useState<number>(3);
  const [selectedMap, setSelectedMap] = useState<string>("");
  const [roleCombo, setRoleCombo] = useState<RoleComboFilter>("ALL");
  const [heroQuery, setHeroQuery] = useState<string>("");

  const { data, error } = useSuspenseQuery<HeroDuoWinRateResponse[]>({
    queryKey: statsQueryKeys.stats.heroes.fantasyDuo({
      minCount,
      limit: FETCH_LIMIT,
      year,
      map: selectedMap || undefined,
      sort,
      order,
    }),
    queryFn: async () => {
      const response = await fetch(
        buildStatsUrl("/api/stats/heroes/fantasy-duo", {
          minCount,
          limit: FETCH_LIMIT,
          year,
          map: selectedMap || undefined,
          sort,
          order,
        }),
      );
      if (!response.ok) {
        throw new Error("데이터를 불러오는데 실패했습니다.");
      }
      return (await response.json()) as HeroDuoWinRateResponse[];
    },
  });

  const normalizedQuery = heroQuery.trim().toLowerCase();

  const filteredRows = useMemo(() => {
    return data.filter((item) => {
      const entryA = HERO_CATALOG[item.heroA];
      const entryB = HERO_CATALOG[item.heroB];
      if (!matchesRoleCombo(entryA.role, entryB.role, roleCombo)) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        entryA.nameKo.toLowerCase().includes(normalizedQuery) ||
        entryB.nameKo.toLowerCase().includes(normalizedQuery) ||
        item.heroA.toLowerCase().includes(normalizedQuery) ||
        item.heroB.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [data, normalizedQuery, roleCombo]);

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
          <div
            className="grid w-full grid-cols-2 rounded-xl border border-white/10 bg-black/30 p-1 sm:inline-flex sm:w-auto"
            role="group"
            aria-label="영웅 조합 유형"
          >
            <button
              type="button"
              aria-pressed={order === "best"}
              onClick={() => setOrder("best")}
              className={`min-h-10 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:px-4 ${
                order === "best" ? "bg-cyan-500 text-black" : "text-gray-300 hover:text-white"
              }`}
            >
              강한 영웅 조합
            </button>
            <button
              type="button"
              aria-pressed={order === "worst"}
              onClick={() => setOrder("worst")}
              className={`min-h-10 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:px-4 ${
                order === "worst" ? "bg-rose-500 text-white" : "text-gray-300 hover:text-white"
              }`}
            >
              피해야 할 조합
            </button>
          </div>

          <div className="space-y-1.5 sm:flex sm:items-center sm:gap-1.5 sm:space-y-0">
            <span className="block text-xs font-medium text-gray-400 sm:mr-1">최소 경기</span>
            <div className="grid grid-cols-4 gap-1.5 sm:flex">
              {MIN_GAME_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={minCount === preset}
                  onClick={() => setMinCount(preset)}
                  className={`min-h-9 rounded-lg border px-2 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:px-2.5 ${
                    minCount === preset
                      ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                      : "border-white/10 bg-white/4 text-gray-300 hover:bg-white/10"
                  }`}
                >
                  {preset}판+
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid gap-2 border-t border-white/10 pt-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="search"
            value={heroQuery}
            onChange={(event) => setHeroQuery(event.target.value)}
            placeholder="영웅 검색 (예: 아나, 디아블로)"
            aria-label="영웅 검색"
            className="min-h-10 w-full rounded-lg border border-white/15 bg-[#0a0a12] px-3 text-xs text-white placeholder:text-gray-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          />

          <select
            aria-label="맵 필터"
            value={selectedMap}
            onChange={(event) => setSelectedMap(event.target.value)}
            className="min-h-10 w-full rounded-lg border border-white/15 bg-[#0a0a12] px-3 text-xs font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            <option value="">전체 맵</option>
            {MAP_ENTRIES.map((entry) => (
              <option key={entry.map} value={entry.map}>
                {entry.label}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2 sm:contents">
            <select
              aria-label="역할군 조합 필터"
              value={roleCombo}
              onChange={(event) => setRoleCombo(event.target.value as RoleComboFilter)}
              className="min-h-10 w-full rounded-lg border border-white/15 bg-[#0a0a12] px-2.5 text-xs font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:px-3"
            >
              {ROLE_COMBO_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <select
              aria-label="정렬 기준"
              value={sort}
              onChange={(event) => setSort(event.target.value as DuoSortMode)}
              className="min-h-10 w-full rounded-lg border border-white/15 bg-[#0a0a12] px-2.5 text-xs font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:px-3"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-gray-400">
          두 영웅의 개별 기본 승률 평균 대비 함께 나왔을 때의 <span className="text-gray-200">시너지 리프트</span>와
          동호회 대표 시전자 조합을 함께 보여줍니다.
        </p>
      </section>

      {filteredRows.length === 0 ? (
        <div className="rounded-[14px] border border-white/10 bg-white/3 py-12 text-center text-sm text-gray-400">
          조건에 맞는 영웅 조합 데이터가 없습니다. 필터 조건을 완화해 보세요.
        </div>
      ) : (
        <>
          {/* Top 3 포디움 카드 */}
          <section className="grid gap-3 md:grid-cols-3" aria-label="상위 3개 영웅 조합">
            {topThree.map((item, idx) => {
              const entryA = HERO_CATALOG[item.heroA];
              const entryB = HERO_CATALOG[item.heroB];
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
                  key={`${item.heroA}:${item.heroB}`}
                  className="flex overflow-hidden rounded-[14px] border border-white/10 bg-white/3"
                >
                  <div className={`w-1.5 shrink-0 ${railColor}`} aria-hidden="true" />
                  <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-gray-400">
                        #{idx + 1} · {ROLE_SHORT_LABEL[entryA.role]}+{ROLE_SHORT_LABEL[entryB.role]}
                      </span>
                      <SynergyLiftBadge value={item.synergyLift} />
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="flex shrink-0 items-center -space-x-2">
                        <Image
                          src={entryA.image}
                          alt={entryA.nameKo}
                          width={36}
                          height={36}
                          className="h-9 w-9 rounded-full border-2 border-[#0a0a12] object-cover"
                        />
                        <Image
                          src={entryB.image}
                          alt={entryB.nameKo}
                          width={36}
                          height={36}
                          className="h-9 w-9 rounded-full border-2 border-[#0a0a12] object-cover"
                        />
                      </div>
                      <p className="min-w-0 truncate text-sm font-bold text-white">
                        {entryA.nameKo} <span className="text-gray-500">×</span> {entryB.nameKo}
                      </p>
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
                          {item.wins}승 {item.losses}패{item.draws > 0 ? ` ${item.draws}무` : ""} ({item.totalGames}판)
                        </span>
                      </div>
                      <WinRateBar winRate={item.winRate} />
                    </div>

                    <div className="mt-auto border-t border-white/8 pt-2 text-[11px] text-gray-400">
                      {item.signaturePair ? (
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span>대표 시전자</span>
                          <span className="text-gray-200">
                            <SignaturePlayerLink
                              playerId={item.signaturePair.playerAId}
                              nickname={item.signaturePair.playerANickname}
                              onSelectPlayer={onSelectPlayer}
                            />
                            {" × "}
                            <SignaturePlayerLink
                              playerId={item.signaturePair.playerBId}
                              nickname={item.signaturePair.playerBNickname}
                              onSelectPlayer={onSelectPlayer}
                            />{" "}
                            <span className="tabular-nums text-gray-400">
                              ({item.signaturePair.wins}승 {item.signaturePair.losses}패)
                            </span>
                          </span>
                        </div>
                      ) : (
                        <span className="tabular-nums">개별 평균 기대 승률 {item.expectedWinRate}%</span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          {/* 모바일 전용 카드 리스트 */}
          <section className="overflow-hidden rounded-[14px] border border-white/10 bg-white/3 md:hidden" aria-label="전체 영웅 조합 순위">
            <div className="border-b border-white/10 bg-white/4 px-3.5 py-2.5 text-xs font-semibold text-gray-300">
              전체 순위 ({visibleRows.length}개 조합)
            </div>
            <ul className="divide-y divide-white/8">
              {visibleRows.map((item, index) => {
                const entryA = HERO_CATALOG[item.heroA];
                const entryB = HERO_CATALOG[item.heroB];

                return (
                  <li key={`${item.heroA}:${item.heroB}`} className="space-y-2 px-3.5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="w-6 shrink-0 text-xs font-semibold tabular-nums text-gray-400">
                          #{index + 1}
                        </span>
                        <div className="flex shrink-0 items-center -space-x-1.5">
                          <Image
                            src={entryA.image}
                            alt={entryA.nameKo}
                            width={26}
                            height={26}
                            className="h-6.5 w-6.5 rounded-full border border-white/20 object-cover"
                          />
                          <Image
                            src={entryB.image}
                            alt={entryB.nameKo}
                            width={26}
                            height={26}
                            className="h-6.5 w-6.5 rounded-full border border-white/20 object-cover"
                          />
                        </div>
                        <span className="min-w-0 truncate text-sm font-semibold text-white">
                          {entryA.nameKo} <span className="text-gray-500">×</span> {entryB.nameKo}
                        </span>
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
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-white/8 px-1.5 py-0.5 text-[10px] font-medium text-gray-300">
                          {ROLE_SHORT_LABEL[entryA.role]}+{ROLE_SHORT_LABEL[entryB.role]}
                        </span>
                        <span>
                          {item.wins}승 {item.losses}패 <span className="text-gray-400">({item.totalGames}판)</span>
                        </span>
                      </div>
                      <SynergyLiftBadge value={item.synergyLift} />
                    </div>

                    {item.signaturePair && (
                      <p className="text-[11px] text-gray-400">
                        대표{" "}
                        <span className="text-gray-200">
                          <SignaturePlayerLink
                            playerId={item.signaturePair.playerAId}
                            nickname={item.signaturePair.playerANickname}
                            onSelectPlayer={onSelectPlayer}
                          />
                          ×
                          <SignaturePlayerLink
                            playerId={item.signaturePair.playerBId}
                            nickname={item.signaturePair.playerBNickname}
                            onSelectPlayer={onSelectPlayer}
                          />
                        </span>{" "}
                        ({item.signaturePair.wins}승 {item.signaturePair.losses}패)
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          {/* 데스크톱 순위표 */}
          <section className="hidden overflow-x-auto rounded-[14px] border border-white/10 bg-white/3 md:block">
            <table className="w-full text-sm">
              <thead className="border-b border-white/10 bg-white/4 text-xs text-gray-400">
                <tr>
                  <th className="w-12 px-3 py-3 text-right font-medium">#</th>
                  <th className="px-3 py-3 text-left font-medium">영웅 조합</th>
                  <th className="w-24 px-3 py-3 text-left font-medium">역할</th>
                  <th className="w-40 px-3 py-3 text-left font-medium">승률</th>
                  <th className="w-28 px-3 py-3 text-right font-medium">시너지</th>
                  <th className="w-28 px-3 py-3 text-right font-medium">전적</th>
                  <th className="w-48 px-3 py-3 text-right font-medium">대표 시전자</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 tabular-nums">
                {visibleRows.map((item, index) => {
                  const entryA = HERO_CATALOG[item.heroA];
                  const entryB = HERO_CATALOG[item.heroB];

                  return (
                    <tr key={`${item.heroA}:${item.heroB}`} className="transition-colors hover:bg-white/5">
                      <td className="px-3 py-3 text-right text-gray-400">{index + 1}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex shrink-0 items-center -space-x-1.5">
                            <Image
                              src={entryA.image}
                              alt={entryA.nameKo}
                              width={28}
                              height={28}
                              className="h-7 w-7 rounded-full border border-white/20 object-cover"
                            />
                            <Image
                              src={entryB.image}
                              alt={entryB.nameKo}
                              width={28}
                              height={28}
                              className="h-7 w-7 rounded-full border border-white/20 object-cover"
                            />
                          </div>
                          <span className="font-semibold text-white">
                            {entryA.nameKo} <span className="text-gray-500">×</span> {entryB.nameKo}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span className="rounded bg-white/8 px-2 py-0.5 text-[11px] font-medium text-gray-300">
                          {ROLE_SHORT_LABEL[entryA.role]}+{ROLE_SHORT_LABEL[entryB.role]}
                        </span>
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
                        {item.wins}승 {item.losses}패
                        <span className="ml-1 text-xs text-gray-400">({item.totalGames})</span>
                      </td>
                      <td className="px-3 py-3 text-right text-xs text-gray-300">
                        {item.signaturePair ? (
                          <span>
                            <SignaturePlayerLink
                              playerId={item.signaturePair.playerAId}
                              nickname={item.signaturePair.playerANickname}
                              onSelectPlayer={onSelectPlayer}
                            />
                            {"×"}
                            <SignaturePlayerLink
                              playerId={item.signaturePair.playerBId}
                              nickname={item.signaturePair.playerBNickname}
                              onSelectPlayer={onSelectPlayer}
                            />{" "}
                            <span className="text-gray-400">
                              ({item.signaturePair.wins}승{item.signaturePair.losses}패)
                            </span>
                          </span>
                        ) : (
                          <span className="text-gray-500">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}

function SignaturePlayerLink({
  playerId,
  nickname,
  onSelectPlayer,
}: {
  readonly playerId: string;
  readonly nickname: string;
  readonly onSelectPlayer?: (playerId: string) => void;
}) {
  if (!onSelectPlayer) return <span>{nickname}</span>;
  return (
    <button
      type="button"
      onClick={() => onSelectPlayer(playerId)}
      className="hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
    >
      {nickname}
    </button>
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
