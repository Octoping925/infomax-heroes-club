import type { ReactNode } from "react";
import Image from "next/image";
import type { Hero } from "@/domain/hots/models";
import { HeroRoleLabelMap } from "@/domain/hots/models";
import { HERO_CATALOG } from "@/domain/hots/constants";
import { HoneyIcon } from "./tier";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export interface HeroTierTableRow {
  readonly hero: Hero;
  readonly rank: number;
  readonly tier: ReactNode;
  readonly win: ReactNode;
  readonly pick: ReactNode;
  readonly ban: ReactNode;
  readonly score: ReactNode;
  /** 승률 아래에 표본으로 붙는 경기 수 */
  readonly games?: ReactNode;
  readonly isHoneyPick?: boolean;
  readonly winRate?: number;
}

/**
 * 영웅 티어 표. 내전 통계 탭의 동호회 메타 패널과 같은 문법(이름 아래 포지션, 승률 아래 표본)을 쓴다.
 */
function HeroCell({ onClick, children }: { readonly onClick?: () => void; readonly children: ReactNode }) {
  if (!onClick) return <div className="flex items-center gap-2 sm:gap-2.5">{children}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex items-center gap-2 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 sm:gap-2.5"
    >
      {children}
    </button>
  );
}

export function HeroTierTable({
  rows,
  onHeroClick,
}: {
  readonly rows: ReadonlyArray<HeroTierTableRow>;
  readonly onHeroClick?: (hero: Hero) => void;
}) {
  return (
    <Card className="px-2 py-3 sm:px-4">
      <Table className="lg:text-base">
        <TableHeader className="lg:text-sm">
          <TableRow>
            <TableHead className="w-8 px-1 py-2 text-right sm:px-2">#</TableHead>
            <TableHead className="w-12 px-1 py-2 text-center">티어</TableHead>
            <TableHead className="px-1 py-2 sm:px-2">영웅</TableHead>
            <TableHead className="px-1 py-2 sm:px-2 text-right">승률</TableHead>
            <TableHead className="px-1 py-2 sm:px-2 text-right">픽률</TableHead>
            <TableHead className="px-1 py-2 sm:px-2 text-right">밴률</TableHead>
            <TableHead className="px-1 py-2 sm:px-2 text-right max-sm:hidden">티어 점수</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const hero = HERO_CATALOG[row.hero];

            return (
              <TableRow key={row.hero} className="border-t border-white/6">
                <TableCell className="px-1 py-2 text-right text-gray-400 sm:px-2">{row.rank}</TableCell>
                <TableCell className="px-1 py-2">
                  <div className="flex justify-center whitespace-nowrap text-xs text-gray-400">{row.tier}</div>
                </TableCell>
                <TableCell className="px-1 py-2 sm:px-2">
                  <HeroCell onClick={onHeroClick && (() => onHeroClick(row.hero))}>
                    <div className="relative shrink-0">
                      <Image
                        src={hero.image}
                        alt=""
                        width={36}
                        height={36}
                        className="h-8 w-8 rounded-md border border-white/20 object-cover lg:h-9 lg:w-9"
                      />
                      {row.isHoneyPick && (
                        <span aria-hidden="true">
                          <HoneyIcon />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-white underline-offset-4 group-hover:underline">
                        {hero.nameKo}
                        {row.isHoneyPick && <span className="sr-only"> (꿀픽)</span>}
                      </div>
                      <div className="text-xs text-gray-400 lg:text-sm">{HeroRoleLabelMap[hero.role]}</div>
                    </div>
                  </HeroCell>
                </TableCell>
                <TableCell className="whitespace-nowrap px-1 py-2 text-right sm:px-2">
                  <div
                    className={`font-semibold ${row.winRate === undefined ? "text-white" : row.winRate >= 50 ? "text-emerald-200" : "text-rose-200"}`}
                  >
                    {row.win}
                  </div>
                  {row.games !== undefined && <div className="text-xs text-gray-400 lg:text-sm">{row.games}경기</div>}
                </TableCell>
                <TableCell className="px-1 py-2 sm:px-2 text-right text-gray-200">{row.pick}</TableCell>
                <TableCell className="px-1 py-2 sm:px-2 text-right text-gray-200">{row.ban}</TableCell>
                <TableCell className="px-1 py-2 sm:px-2 text-right text-gray-200 max-sm:hidden">{row.score}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}
