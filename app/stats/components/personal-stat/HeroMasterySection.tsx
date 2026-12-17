"use client";

import type { PlayerHeroMasteryItem, PlayerOverviewResponse } from "@/app/api/stats/types";
import { HERO_CATALOG, MAP_CATALOG } from "@/domain/hots/constants";
import { GameMap, Hero, HeroRole, HeroRoleLabelMap, HOTS_TALENT_TIERS } from "@/domain/hots/models";
import { commarize } from "@/utils/commarize";
import Image from "next/image";
import { Fragment, useMemo, useRef, useState } from "react";
import { usePlayerHeroTalents } from "../../hooks/usePlayerHeroTalents";
import HeroStatHighlights from "./HeroStatHighlights";

export type HeroMapFilter = "ALL" | GameMap;

type RoleFilter = "ALL" | HeroRole;
type HeroSort = "games" | "conservative" | "winRate" | "opRank";

interface Props {
  readonly overview: PlayerOverviewResponse;
  readonly selectedMap: HeroMapFilter;
  readonly onSelectMap: (map: HeroMapFilter) => void;
}

const DEFAULT_VISIBLE_ROWS = 12;
const MIN_FILTER_GAMES = 3;

const ROLE_OPTIONS: ReadonlyArray<{ readonly value: RoleFilter; readonly label: string }> = [
  { value: "ALL", label: "전체" },
  { value: HeroRole.TANKER, label: HeroRoleLabelMap.TANKER },
  { value: HeroRole.OFFLANER, label: HeroRoleLabelMap.OFFLANER },
  { value: HeroRole.MAIN_DEALER, label: HeroRoleLabelMap.MAIN_DEALER },
  { value: HeroRole.SUB_DEALER, label: HeroRoleLabelMap.SUB_DEALER },
  { value: HeroRole.HEALER, label: HeroRoleLabelMap.HEALER },
];

export function HeroMasterySection({ overview, selectedMap, onSelectMap }: Props) {
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("ALL");
  const [minGamesOnly, setMinGamesOnly] = useState(false);
  const [sortBy, setSortBy] = useState<HeroSort>("games");
  const [showAll, setShowAll] = useState(false);
  const [expandedHero, setExpandedHero] = useState<Hero | null>(null);
  const [focusedHero, setFocusedHero] = useState<Hero | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  const mapOptions = useMemo(
    () =>
      overview.heroStatsByMap.toSorted((a, b) =>
        MAP_CATALOG[a.map].nameKo.localeCompare(MAP_CATALOG[b.map].nameKo, "ko"),
      ),
    [overview.heroStatsByMap],
  );

  const baseHeroStats = useMemo<ReadonlyArray<PlayerHeroMasteryItem>>(() => {
    if (selectedMap === "ALL") return overview.heroStats;
    return mapOptions.find((entry) => entry.map === selectedMap)?.heroStats ?? [];
  }, [selectedMap, overview.heroStats, mapOptions]);

  const filteredAndSorted = useMemo(() => {
    const filtered = baseHeroStats.filter((item) => {
      if (roleFilter !== "ALL" && item.primaryRole !== roleFilter) return false;
      if (minGamesOnly && item.totalGames < MIN_FILTER_GAMES) return false;
      return true;
    });

    return filtered.toSorted((a, b) => {
      if (sortBy === "conservative") {
        return b.conservativeWinRate - a.conservativeWinRate || b.totalGames - a.totalGames;
      }
      if (sortBy === "winRate") {
        return b.winRate - a.winRate || b.totalGames - a.totalGames;
      }
      if (sortBy === "opRank") {
        return a.averageOpRank - b.averageOpRank || b.totalGames - a.totalGames;
      }
      return b.totalGames - a.totalGames || b.conservativeWinRate - a.conservativeWinRate;
    });
  }, [baseHeroStats, roleFilter, minGamesOnly, sortBy]);

  const maxHeroGames = Math.max(1, ...filteredAndSorted.map((h) => h.totalGames));
  const visibleRows = showAll ? filteredAndSorted : filteredAndSorted.slice(0, DEFAULT_VISIBLE_ROWS);

  function handleViewHighlightRecord(hero: Hero) {
    setRoleFilter("ALL");
    setMinGamesOnly(false);
    setShowAll(true);
    setFocusedHero(hero);
    setExpandedHero(hero);
    requestAnimationFrame(() => {
      const row = tableRef.current?.querySelector<HTMLTableRowElement>(`[data-hero-row="${hero}"]`);
      row?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  return (
    <section id="personal-hero-mastery" className="space-y-4">
      <HeroStatHighlights stats={baseHeroStats} onViewRecord={handleViewHighlightRecord} />

      <div ref={tableRef} className="rounded-[14px] border border-white/10 bg-white/3 px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white lg:text-lg">영웅 마스터리</h3>
            <p className="mt-0.5 text-xs text-gray-400">
              행을 클릭하면 자주 쓴 특성 빌드와 맵별 성적을 확인할 수 있습니다.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="영웅 통계 맵 필터"
              value={selectedMap}
              onChange={(event) => {
                onSelectMap(event.target.value as HeroMapFilter);
                setExpandedHero(null);
                setFocusedHero(null);
              }}
              className="min-h-11 rounded-md border border-white/15 bg-[#0a0a12] px-3 py-1.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
            >
              <option value="ALL">전체 맵</option>
              {mapOptions.map((option) => (
                <option key={option.map} value={option.map}>
                  {MAP_CATALOG[option.map].nameKo}
                </option>
              ))}
            </select>

            <select
              aria-label="영웅 정렬 기준"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as HeroSort)}
              className="min-h-11 rounded-md border border-white/15 bg-[#0a0a12] px-3 py-1.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
            >
              <option value="games">경기 수순</option>
              <option value="conservative">보수적 승률순</option>
              <option value="winRate">승률순</option>
              <option value="opRank">평균 OP 순위순</option>
            </select>
          </div>
        </div>

        {/* 포지션 칩 + 최소 판수 토글 */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5 overflow-x-auto scrollbar-hide" role="group" aria-label="포지션 필터">
            {ROLE_OPTIONS.map((option) => {
              const active = roleFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setRoleFilter(option.value)}
                  aria-pressed={active}
                  className={`min-h-9 shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                    active
                      ? "border-cyan-300/80 bg-cyan-300/15 text-cyan-100"
                      : "border-white/15 text-gray-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setMinGamesOnly((prev) => !prev)}
            aria-pressed={minGamesOnly}
            className={`min-h-9 shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
              minGamesOnly
                ? "border-cyan-300/80 bg-cyan-300/15 text-cyan-100"
                : "border-white/15 text-gray-300 hover:bg-white/10 hover:text-white"
            }`}
          >
            {MIN_FILTER_GAMES}경기 이상만
          </button>
        </div>

        {filteredAndSorted.length === 0 ? (
          <p className="py-10 text-center text-sm text-gray-400">조건에 맞는 영웅 기록이 없습니다.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-gray-400">
                <tr>
                  <th scope="col" className="pb-2 text-left font-medium">
                    영웅
                  </th>
                  <th scope="col" className="pb-2 text-right font-medium">
                    경기 수
                  </th>
                  <th scope="col" className="pb-2 text-right font-medium">
                    승률
                  </th>
                  <th scope="col" className="pb-2 text-right font-medium max-sm:hidden">
                    K/D/T
                  </th>
                  <th scope="col" className="pb-2 text-right font-medium">
                    평균 OP
                  </th>
                  <th scope="col" className="pb-2 text-right font-medium max-md:hidden">
                    핵심 수치
                  </th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {visibleRows.map((stat) => {
                  const heroInfo = HERO_CATALOG[stat.hero];
                  const isExpanded = expandedHero === stat.hero;
                  const isFocused = focusedHero === stat.hero;
                  const isLowSample = stat.totalGames < MIN_FILTER_GAMES;
                  const barWidth = Math.max(8, Math.round((stat.totalGames / maxHeroGames) * 100));
                  const keyMetric = getHeroRoleKeyMetric(stat);

                  return (
                    <Fragment key={stat.hero}>
                      <tr
                        data-hero-row={stat.hero}
                        onClick={() => setExpandedHero(isExpanded ? null : stat.hero)}
                        className={`cursor-pointer border-t border-white/6 transition-colors hover:bg-white/5 ${
                          isFocused ? "bg-cyan-500/10" : ""
                        }`}
                      >
                        <td className="py-2.5 pr-2">
                          <div className="flex items-center gap-2.5">
                            <Image
                              src={heroInfo.image}
                              alt=""
                              width={32}
                              height={32}
                              className="shrink-0 rounded-md border border-white/10"
                            />
                            <div className="min-w-0">
                              <button
                                type="button"
                                aria-expanded={isExpanded}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setExpandedHero(isExpanded ? null : stat.hero);
                                }}
                                className="flex items-center gap-1.5 rounded-sm text-left font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                              >
                                <span className="truncate">{heroInfo.nameKo}</span>
                                <span className="text-[10px] text-gray-500" aria-hidden="true">
                                  {isExpanded ? "▲" : "▼"}
                                </span>
                              </button>
                              <div className="text-xs text-gray-400">
                                {HeroRoleLabelMap[stat.primaryRole]}
                                {isLowSample && <span className="ml-1.5 text-[11px] text-gray-500">· 표본 부족</span>}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex flex-col items-end gap-1">
                            <span className="font-semibold text-gray-100">
                              {stat.totalGames}
                              <span className="ml-0.5 text-xs font-normal text-gray-400">경기</span>
                            </span>
                            <div className="h-1 w-14 overflow-hidden rounded-full bg-white/8 max-sm:hidden">
                              <div className="h-full rounded-full bg-cyan-400/70" style={{ width: `${barWidth}%` }} />
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 text-right">
                          <div
                            className={`font-semibold ${
                              isLowSample ? "text-gray-300" : stat.winRate >= 50 ? "text-emerald-200" : "text-rose-200"
                            }`}
                          >
                            {stat.winRate}%
                          </div>
                          <div className="text-xs text-gray-400">
                            {stat.wins}승 {stat.losses}패{stat.draws > 0 ? ` ${stat.draws}무` : ""}
                          </div>
                        </td>
                        <td className="py-2.5 text-right max-sm:hidden">
                          <div className="text-gray-200">
                            {stat.averageKills}/{stat.averageDeaths}/{stat.averageTakedowns}
                          </div>
                          <div className="text-xs text-gray-400">KDA {stat.kda.toFixed(2)}</div>
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="font-semibold text-gray-100">
                            {stat.averageOpRank.toFixed(1)}
                            <span className="ml-0.5 text-xs font-normal text-gray-400">위</span>
                          </div>
                          {(stat.mvpCount > 0 || stat.aceCount > 0) && (
                            <div className="text-[11px] text-gray-400">
                              {stat.mvpCount > 0 ? `MVP ${stat.mvpCount}` : ""}
                              {stat.mvpCount > 0 && stat.aceCount > 0 ? " · " : ""}
                              {stat.aceCount > 0 ? `ACE ${stat.aceCount}` : ""}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 text-right max-md:hidden">
                          <div className="font-medium text-gray-200">{keyMetric.value}</div>
                          <div className="text-xs text-gray-400">{keyMetric.label}</div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="border-t border-white/6 bg-white/[0.02]">
                          <td colSpan={6} className="px-2 py-4 sm:px-4">
                            <HeroExpandedDetail
                              nickname={overview.playerNickname}
                              stat={stat}
                              heroStatsByMap={overview.heroStatsByMap}
                              selectedMap={selectedMap}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {filteredAndSorted.length > DEFAULT_VISIBLE_ROWS && (
          <div className="mt-3 border-t border-white/6 pt-3 text-center">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="min-h-11 rounded-lg px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              {showAll
                ? `상위 ${DEFAULT_VISIBLE_ROWS}개만 보기`
                : `나머지 ${filteredAndSorted.length - DEFAULT_VISIBLE_ROWS}개 영웅 더보기 (총 ${filteredAndSorted.length}개)`}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function HeroExpandedDetail({
  nickname,
  stat,
  heroStatsByMap,
  selectedMap,
}: {
  readonly nickname: string;
  readonly stat: PlayerHeroMasteryItem;
  readonly heroStatsByMap: PlayerOverviewResponse["heroStatsByMap"];
  readonly selectedMap: HeroMapFilter;
}) {
  const { data: talentData, isLoading, error } = usePlayerHeroTalents(nickname, stat.hero, true);

  const mapBreakdown = useMemo(() => {
    if (selectedMap !== "ALL") return [];
    return heroStatsByMap
      .map((entry) => {
        const match = entry.heroStats.find((h) => h.hero === stat.hero);
        return match ? { map: entry.map, stat: match } : null;
      })
      .filter((item): item is { map: GameMap; stat: PlayerHeroMasteryItem } => item !== null)
      .toSorted((a, b) => b.stat.totalGames - a.stat.totalGames || b.stat.winRate - a.stat.winRate)
      .slice(0, 6);
  }, [heroStatsByMap, selectedMap, stat.hero]);

  const keyMetric = getHeroRoleKeyMetric(stat);

  return (
    <div className="space-y-4 text-xs">
      {/* 모바일 보조 지표 + 보수적 승률 */}
      <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-gray-300 tabular-nums">
        <span>
          보수적 승률 <strong className="text-white">{stat.conservativeWinRate.toFixed(1)}%</strong>
        </span>
        <span className="sm:hidden">
          K/D/T{" "}
          <strong className="text-white">
            {stat.averageKills}/{stat.averageDeaths}/{stat.averageTakedowns}
          </strong>{" "}
          (KDA {stat.kda.toFixed(2)})
        </span>
        <span className="md:hidden">
          {keyMetric.label} <strong className="text-white">{keyMetric.value}</strong>
        </span>
        <span>
          평균 영웅딜 <strong className="text-white">{commarize(stat.averageHeroDamage)}</strong>
        </span>
        <span>
          평균 경험치 <strong className="text-white">{commarize(stat.averageExperienceContribution)}</strong>
        </span>
      </div>

      {/* 자주 쓴 특성 빌드 */}
      <div className="space-y-2 border-t border-white/6 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-semibold text-gray-200">자주 쓴 특성 빌드</h4>
          {talentData && talentData.totalTalentGames > 0 && (
            <span className="text-gray-400 tabular-nums">
              특성 기록 {talentData.totalTalentGames}경기
              {talentData.globalMetaPatch ? ` · 글로벌 메타 ${talentData.globalMetaPatch} 비교` : ""}
            </span>
          )}
        </div>

        {isLoading && <p className="text-gray-400">특성 빌드를 불러오는 중...</p>}
        {error && <p className="text-rose-200">특성 빌드를 불러오지 못했습니다.</p>}
        {talentData && talentData.builds.length === 0 && (
          <p className="text-gray-400">이 영웅에 기록된 특성 빌드가 없습니다.</p>
        )}
        {talentData && talentData.builds.length > 0 && (
          <div className="divide-y divide-white/6">
            {talentData.builds.map((build) => {
              const talentByTier = new Map(build.talents.map((t) => [t.tier, t] as const));
              return (
                <div key={build.signature} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {HOTS_TALENT_TIERS.map((tier) => {
                      const talent = talentByTier.get(tier);
                      const label = talent?.talentKey ?? talent?.rawCode ?? `${tier}레벨 미기록`;
                      return (
                        <div
                          key={tier}
                          title={`${tier}레벨: ${label}`}
                          className="h-7 w-7 shrink-0 overflow-hidden rounded border border-white/10 bg-white/5"
                        >
                          {talent?.imagePath ? (
                            <Image
                              src={talent.imagePath}
                              alt={label}
                              width={28}
                              height={28}
                              className="h-7 w-7 object-cover"
                            />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-[10px] font-semibold text-gray-500">
                              {tier}
                            </span>
                          )}
                        </div>
                      );
                    })}
                    {build.matchesGlobalMeta && (
                      <span className="ml-1 shrink-0 whitespace-nowrap rounded-full border border-cyan-300/40 bg-cyan-300/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-100">
                        글로벌 메타 일치
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="text-gray-400">
                      {build.totalGames}경기 ({build.wins}승 {build.losses}패)
                    </span>
                    <span className={`font-semibold ${build.winRate >= 50 ? "text-emerald-200" : "text-rose-200"}`}>
                      {build.winRate}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 맵별 성적 요약 */}
      {mapBreakdown.length > 0 && (
        <div className="space-y-2 border-t border-white/6 pt-3">
          <h4 className="font-semibold text-gray-200">주요 맵 성적</h4>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 tabular-nums">
            {mapBreakdown.map(({ map, stat: mStat }) => (
              <span key={map} className="text-gray-300">
                {MAP_CATALOG[map].nameKo}{" "}
                <strong className={mStat.winRate >= 50 ? "text-emerald-200" : "text-rose-200"}>{mStat.winRate}%</strong>{" "}
                <span className="text-gray-400">({mStat.totalGames}경기)</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function getHeroRoleKeyMetric(stat: PlayerHeroMasteryItem): { readonly label: string; readonly value: string } {
  switch (stat.primaryRole) {
    case HeroRole.HEALER:
      return { label: "평균 치유량", value: commarize(stat.averageHealingDone) };
    case HeroRole.TANKER:
      return { label: "평균 받은 피해", value: commarize(stat.averageDamageTaken) };
    case HeroRole.OFFLANER:
      return { label: "평균 경험치", value: commarize(stat.averageExperienceContribution) };
    default:
      return { label: "평균 영웅딜", value: commarize(stat.averageHeroDamage) };
  }
}
