"use client";

import type { PlayerOverviewResponse } from "@/app/api/stats/types";
import { HERO_CATALOG, MAP_CATALOG } from "@/domain/hots/constants";
import type { GameMap } from "@/domain/hots/models";
import Image from "next/image";
import { useMemo, useState } from "react";
import { formatStatsYear, useStatsYear } from "../../hooks/useStatsYearFilter";

type MapSort = "conservative" | "games" | "winRate";

interface Props {
  readonly overview: PlayerOverviewResponse;
  readonly selectedMap: "ALL" | GameMap;
  readonly onSelectMap: (map: GameMap) => void;
}

const MIN_MAP_SAMPLE = 3;

const SORT_OPTIONS: ReadonlyArray<{ readonly value: MapSort; readonly label: string }> = [
  { value: "conservative", label: "보수적 승률순" },
  { value: "games", label: "경기 수순" },
  { value: "winRate", label: "승률순" },
];

export function MapRecordSection({ overview, selectedMap, onSelectMap }: Props) {
  const { selectedYear } = useStatsYear();
  const [sortBy, setSortBy] = useState<MapSort>("conservative");

  const sortedMaps = useMemo(() => {
    return overview.mapStats.toSorted((a, b) => {
      if (sortBy === "games") {
        return b.totalGames - a.totalGames || b.conservativeWinRate - a.conservativeWinRate;
      }
      if (sortBy === "winRate") {
        return b.winRate - a.winRate || b.totalGames - a.totalGames;
      }
      return b.conservativeWinRate - a.conservativeWinRate || b.totalGames - a.totalGames;
    });
  }, [overview.mapStats, sortBy]);

  if (sortedMaps.length === 0) {
    return (
      <section className="rounded-[14px] border border-white/10 bg-white/3 px-4 py-4 sm:px-5">
        <h3 className="text-base font-bold text-white lg:text-lg">맵별 전적</h3>
        <p className="mt-3 text-sm text-gray-400">{formatStatsYear(selectedYear)} 맵별 전적이 없습니다.</p>
      </section>
    );
  }

  return (
    <section className="rounded-[14px] border border-white/10 bg-white/3 px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-white lg:text-lg">맵별 전적</h3>
          <p className="mt-0.5 text-xs text-gray-400">맵을 클릭하면 위 영웅 마스터리 표가 해당 맵으로 필터링됩니다.</p>
        </div>

        <div className="inline-flex rounded-lg bg-white/5 p-1" role="group" aria-label="맵 정렬 기준">
          {SORT_OPTIONS.map((option) => {
            const active = sortBy === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setSortBy(option.value)}
                aria-pressed={active}
                className={`min-h-9 rounded-md px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                  active
                    ? "border border-cyan-400/60 bg-cyan-500/20 text-white"
                    : "border border-transparent text-gray-400 hover:text-white"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-gray-400">
            <tr>
              <th scope="col" className="pb-2 text-left font-medium">
                맵
              </th>
              <th scope="col" className="pb-2 text-right font-medium">
                경기 수
              </th>
              <th scope="col" className="pb-2 text-right font-medium">
                승률
              </th>
              <th scope="col" className="pb-2 text-right font-medium max-sm:hidden">
                보수적 승률
              </th>
              <th scope="col" className="pb-2 text-right font-medium">
                대표 영웅
              </th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {sortedMaps.map((entry) => {
              const mapInfo = MAP_CATALOG[entry.map];
              const isSelected = selectedMap === entry.map;
              const isLowSample = entry.totalGames < MIN_MAP_SAMPLE;

              return (
                <tr
                  key={entry.map}
                  onClick={() => onSelectMap(entry.map)}
                  className={`cursor-pointer border-t border-white/6 transition-colors hover:bg-white/5 ${
                    isSelected ? "bg-cyan-500/10" : ""
                  }`}
                >
                  <td className="py-2.5 pr-2 text-left">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onSelectMap(entry.map);
                      }}
                      className={`rounded-sm text-left font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                        isSelected ? "text-cyan-200" : isLowSample ? "text-gray-300" : "text-white"
                      }`}
                    >
                      {mapInfo.nameKo}
                    </button>
                    {isLowSample && <span className="ml-2 text-[11px] text-gray-500">표본 부족</span>}
                  </td>
                  <td className="py-2.5 text-right text-gray-200">
                    {entry.totalGames}
                    <span className="ml-0.5 text-xs text-gray-400">경기</span>
                  </td>
                  <td className="py-2.5 text-right">
                    <div
                      className={`font-semibold ${
                        isLowSample ? "text-gray-300" : entry.winRate >= 50 ? "text-emerald-200" : "text-rose-200"
                      }`}
                    >
                      {entry.winRate}%
                    </div>
                    <div className="text-xs text-gray-400">
                      {entry.wins}승 {entry.losses}패{entry.draws > 0 ? ` ${entry.draws}무` : ""}
                    </div>
                  </td>
                  <td className="py-2.5 text-right text-gray-300 max-sm:hidden">
                    {entry.conservativeWinRate.toFixed(1)}%
                  </td>
                  <td className="py-2.5 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {entry.topHeroes.map((heroEntry) => {
                        const hero = HERO_CATALOG[heroEntry.hero];
                        return (
                          <div
                            key={heroEntry.hero}
                            title={`${hero.nameKo} · ${heroEntry.totalGames}경기 (${heroEntry.winRate}%)`}
                            className="h-7 w-7 shrink-0 overflow-hidden rounded-md border border-white/10"
                          >
                            <Image
                              src={hero.image}
                              alt={hero.nameKo}
                              width={28}
                              height={28}
                              className="h-7 w-7 object-cover"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-3 border-t border-white/6 pt-2.5 text-xs text-gray-400">
        보수적 승률은 경기 수가 적을수록 50%에 가깝게 보정해 한두 판 전적으로 순위가 튀지 않도록 합니다.
      </p>
    </section>
  );
}
