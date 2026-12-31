"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { HeroTierLabel } from "@/app/api/stats/types";
import { HeroRole, HeroRoleLabelMap } from "@/domain/hots/models";
import { useHeroPopularity } from "../../hooks/useHeroPopularity";
import { HERO_CATALOG } from "@/domain/hots/constants";
import { formatNumber } from "@/utils/format";
import { Tier1, Tier2, Tier3, Tier4, Tier5, OpTier, HoneyIcon } from "@/components/tier";
import { Card } from "@/components/ui/card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Toggle } from "@/components/ui/toggle";

/**
 * 동호회 메타 패널. 순위표 옆 좁은 칸에 맞춘 압축 영웅 티어 목록.
 */
export function HeroTierList() {
  const { data } = useHeroPopularity();
  const [minPickCount, setMinPickCount] = useState(5);
  const [positionFilter, setPositionFilter] = useState<"ALL" | HeroRole>("ALL");
  const tierRows = useMemo(() => {
    return data
      .filter((row) => row.pickCount >= minPickCount)
      .filter((row) => positionFilter === "ALL" || HERO_CATALOG[row.hero].role === positionFilter);
  }, [data, minPickCount, positionFilter]);

  return (
    <Card render={<section />} className="px-3 py-3 sm:px-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <h3 className="text-base lg:text-lg font-bold text-white">동호회 메타</h3>
        <label className="flex items-center gap-2 text-xs lg:text-sm text-gray-400">
          최소 픽
          <NativeSelect
            value={minPickCount}
            onChange={(event) => setMinPickCount(Number(event.target.value))}
            size="sm"
          >
            {[1, 3, 5, 10].map((count) => (
              <NativeSelectOption key={count} value={count}>
                {count}회 이상
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
      </div>

      <div className="scrollbar-hide mb-2 flex gap-1 overflow-x-auto px-1">
        {POSITION_FILTER_TABS.map((tab) => {
          const active = tab.value === positionFilter;

          return (
            <Toggle
              key={tab.value}
              pressed={active}
              onPressedChange={() => setPositionFilter(tab.value)}
              variant="chip"
              size="xs"
              className="min-h-0 lg:text-sm"
            >
              {tab.label}
            </Toggle>
          );
        })}
      </div>

      {tierRows.length === 0 ? (
        <p className="px-1 py-10 text-center text-sm lg:text-base text-gray-400">
          조건에 맞는 영웅이 없습니다. 최소 픽 횟수를 낮추거나 포지션을 바꿔 보세요.
        </p>
      ) : (
        <Table className="lg:text-base">
          <TableHeader className="lg:text-sm">
            <TableRow>
              <TableHead className="w-9 px-1 py-2 text-center">티어</TableHead>
              <TableHead className="px-2 py-2">영웅</TableHead>
              <TableHead className="px-2 py-2 text-right">승률</TableHead>
              <TableHead className="px-2 py-2 text-right">픽률</TableHead>
              <TableHead className="px-2 py-2 text-right">밴률</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tierRows.map((row) => {
              const hero = HERO_CATALOG[row.hero];

              return (
                <TableRow key={row.hero} className="border-t border-white/6">
                  <TableCell className="px-1 py-2">
                    <div className="flex justify-center">
                      <TierIcon tier={row.tier} />
                    </div>
                  </TableCell>
                  <TableCell className="px-2 py-2">
                    <div className="flex items-center gap-2.5">
                      <div className="relative shrink-0">
                        <Image
                          src={hero.image}
                          alt=""
                          width={32}
                          height={32}
                          className="h-8 w-8 rounded-md border border-white/20 object-cover"
                        />
                        {row.isHoneyPick && (
                          <span aria-hidden="true">
                            <HoneyIcon />
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-white">
                          {hero.nameKo}
                          {row.isHoneyPick && <span className="sr-only"> (꿀픽)</span>}
                        </div>
                        <div className="text-xs lg:text-sm text-gray-400">{HeroRoleLabelMap[hero.role]}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-2 py-2 text-right">
                    <div
                      className={`font-semibold ${(row.pickWinRate ?? 0) >= 50 ? "text-emerald-200" : "text-rose-200"}`}
                    >
                      {row.pickWinRate === null ? "-" : `${formatNumber(row.pickWinRate)}%`}
                    </div>
                    <div className="text-xs lg:text-sm text-gray-400">
                      {row.wins}승 {row.losses}패
                    </div>
                  </TableCell>
                  <TableCell className="px-2 py-2 text-right text-gray-200">{Math.floor(row.pickRate)}%</TableCell>
                  <TableCell className="px-2 py-2 text-right text-gray-200">
                    {row.banCount > 0 ? `${Math.floor(row.banRate)}%` : "-"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <p className="mt-3 border-t border-white/6 px-1 pt-3 text-xs lg:text-sm text-gray-400">
        🐝 꿀픽: 승률 60% 이상인데 밴은 잘 안 당하는 영웅
      </p>
    </Card>
  );
}

function TierIcon({ tier }: { readonly tier: HeroTierLabel }) {
  if (tier === "OP") return <OpTier />;
  if (tier === "1티어") return <Tier1 />;
  if (tier === "2티어") return <Tier2 />;
  if (tier === "3티어") return <Tier3 />;
  if (tier === "4티어") return <Tier4 />;

  return <Tier5 />;
}

const POSITION_FILTER_TABS: ReadonlyArray<{ value: "ALL" | HeroRole; label: string }> = [
  { value: "ALL", label: "전체" },
  { value: "TANKER", label: "탱커" },
  { value: "OFFLANER", label: "투사" },
  { value: "MAIN_DEALER", label: "메인딜러" },
  { value: "SUB_DEALER", label: "서브딜러" },
  { value: "HEALER", label: "힐러" },
];
