"use client";

import { formatWinRate } from "@/utils/format-win-rate";
import type { PlayerOverviewResponse, PlayerRelationSummaryItem } from "@/app/api/stats/types";
import type { TabType } from "../StatsPage";
import { HERO_CATALOG } from "@/domain/hots/constants";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface Props {
  readonly overview: PlayerOverviewResponse;
  readonly onNavigateTab?: (tab: TabType) => void;
  readonly onSelectPlayer?: (playerId: string) => void;
}

export function RelationshipAndDraftSection({ overview, onNavigateTab, onSelectPlayer }: Props) {
  const { bestTeammates, toughOpponents, targetBans, draftOrder } = overview.insights;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* 좌측: 동료 시너지 & 천적 요약 */}
      <Card render={<section />} className="px-4 py-4 sm:px-5 lg:col-span-6">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-base font-bold text-white lg:text-lg">동료 & 상성 요약</h3>
          <span className="text-xs text-gray-400">최소 3내전 이상</span>
        </div>

        <div className="mt-4 space-y-5">
          {/* 함께하면 강한 동료 */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-xs font-semibold text-gray-300">함께하면 강한 동료 TOP 3</h4>
              {onNavigateTab && (
                <Button
                  onClick={() => onNavigateTab("teammateFrequency")}
                  variant="link"
                  size="inline"
                  className="text-xs font-semibold"
                >
                  팀 동료 전체 보기 →
                </Button>
              )}
            </div>
            {bestTeammates.length === 0 ? (
              <p className="border-t border-white/6 py-3 text-xs text-gray-400">
                같은 팀으로 3회 이상 호흡을 맞춘 동료 기록이 아직 없습니다.
              </p>
            ) : (
              <RelationTable items={bestTeammates} mode="best" onSelectPlayer={onSelectPlayer} />
            )}
          </div>

          {/* 만나면 까다로운 천적 */}
          <div className="border-t border-white/6 pt-4">
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-xs font-semibold text-gray-300">만나면 까다로운 상대 TOP 3</h4>
              {onNavigateTab && (
                <Button
                  onClick={() => onNavigateTab("rivalry")}
                  variant="link"
                  size="inline"
                  className="text-xs font-semibold"
                >
                  라이벌리 보기 →
                </Button>
              )}
            </div>
            {toughOpponents.length === 0 ? (
              <p className="border-t border-white/6 py-3 text-xs text-gray-400">
                3회 이상 맞붙어 승률 50% 미만인 뚜렷한 천적이 아직 없습니다.
              </p>
            ) : (
              <RelationTable items={toughOpponents} mode="tough" onSelectPlayer={onSelectPlayer} />
            )}
          </div>
        </div>
      </Card>

      {/* 우측: 상대 저격 밴 & 드래프트 순서 */}
      <Card render={<section />} className="px-4 py-4 sm:px-5 lg:col-span-6">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-base font-bold text-white lg:text-lg">밴픽 인사이트</h3>
          <span className="text-xs text-gray-400">상대 팀 밴 기준</span>
        </div>

        <div className="mt-4 space-y-5">
          <div>
            <h4 className="mb-2 text-xs font-semibold text-gray-300">상대 저격 밴 TOP 3</h4>
            {targetBans.length === 0 ? (
              <p className="border-t border-white/6 py-3 text-xs text-gray-400">
                내 주력 영웅(2경기 이상)을 상대로 기록된 상대 밴 데이터가 아직 없습니다.
              </p>
            ) : (
              <Table>
                <TableHeader className="sr-only">
                  <TableRow>
                    <TableHead scope="col">영웅</TableHead>
                    <TableHead scope="col">내 성적</TableHead>
                    <TableHead scope="col">상대 밴 횟수</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {targetBans.map((item) => {
                    const hero = HERO_CATALOG[item.hero];
                    return (
                      <TableRow key={item.hero} className="border-t border-white/6">
                        <TableCell className="py-2.5 pr-2">
                          <div className="flex items-center gap-2.5">
                            <Image
                              src={hero.image}
                              alt=""
                              width={28}
                              height={28}
                              className="shrink-0 rounded-md border border-white/10"
                            />
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-white">{hero.nameKo}</div>
                              <div className="text-xs text-gray-400">
                                내 기록 {item.playerGames}경기 · {formatWinRate(item.playerWinRate)}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-2.5 text-right">
                          <div className="font-semibold text-cyan-200">{item.banCount}회 밴</div>
                          <div className="text-xs text-gray-400">출전 경기 중 {item.banRate}%</div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </div>

          <div className="border-t border-white/6 pt-4">
            <h4 className="mb-2 text-xs font-semibold text-gray-300">드래프트 순서별 승률</h4>
            {draftOrder ? (
              <Table>
                <TableHeader className="sr-only">
                  <TableRow>
                    <TableHead scope="col">구분</TableHead>
                    <TableHead scope="col">전적</TableHead>
                    <TableHead scope="col">승률</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow className="border-t border-white/6">
                    <TableCell className="py-2.5 text-left text-gray-200">초반 픽 (1차 픽)</TableCell>
                    <TableCell className="py-2.5 text-right text-xs text-gray-400">
                      {draftOrder.early.totalGames > 0
                        ? `${draftOrder.early.wins}승 ${draftOrder.early.losses}패 (${draftOrder.early.totalGames}경기)`
                        : "기록 없음"}
                    </TableCell>
                    <TableCell
                      className={`w-16 py-2.5 text-right font-semibold ${
                        draftOrder.early.totalGames === 0
                          ? "text-gray-500"
                          : (draftOrder.early.winRate ?? 0) >= 50
                            ? "text-emerald-200"
                            : "text-rose-200"
                      }`}
                    >
                      {draftOrder.early.totalGames > 0 ? formatWinRate(draftOrder.early.winRate) : "-"}
                    </TableCell>
                  </TableRow>
                  <TableRow className="border-t border-white/6">
                    <TableCell className="py-2.5 text-left text-gray-200">후반 픽 (2차 픽)</TableCell>
                    <TableCell className="py-2.5 text-right text-xs text-gray-400">
                      {draftOrder.late.totalGames > 0
                        ? `${draftOrder.late.wins}승 ${draftOrder.late.losses}패 (${draftOrder.late.totalGames}경기)`
                        : "기록 없음"}
                    </TableCell>
                    <TableCell
                      className={`w-16 py-2.5 text-right font-semibold ${
                        draftOrder.late.totalGames === 0
                          ? "text-gray-500"
                          : (draftOrder.late.winRate ?? 0) >= 50
                            ? "text-emerald-200"
                            : "text-rose-200"
                      }`}
                    >
                      {draftOrder.late.totalGames > 0 ? formatWinRate(draftOrder.late.winRate) : "-"}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            ) : (
              <p className="border-t border-white/6 py-3 text-xs text-gray-400">
                드래프트 순서가 기록된 리플레이 경기가 쌓이면 선픽·후픽 승률이 표시됩니다.
              </p>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

function RelationTable({
  items,
  mode,
  onSelectPlayer,
}: {
  readonly items: ReadonlyArray<PlayerRelationSummaryItem>;
  readonly mode: "best" | "tough";
  readonly onSelectPlayer?: (playerId: string) => void;
}) {
  return (
    <Table>
      <TableHeader className="sr-only">
        <TableRow>
          <TableHead scope="col">선수</TableHead>
          <TableHead scope="col">전적</TableHead>
          <TableHead scope="col">승률</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => (
          <TableRow
            key={item.playerId}
            onClick={() => onSelectPlayer?.(item.playerId)}
            className={`border-t border-white/6 ${onSelectPlayer ? "cursor-pointer hover:bg-white/5" : ""}`}
          >
            <TableCell className="py-2.5 pr-2 text-left">
              {onSelectPlayer ? (
                <Button
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelectPlayer(item.playerId);
                  }}
                  variant="text"
                  size="inline"
                  className="font-semibold text-white"
                >
                  {item.playerName}
                </Button>
              ) : (
                <span className="font-semibold text-white">{item.playerName}</span>
              )}
              <span className="ml-1.5 text-xs text-gray-400">{item.playerNickname}</span>
            </TableCell>
            <TableCell className="py-2.5 text-right text-xs text-gray-400">
              {item.wins}승 {item.losses}패{item.draws > 0 ? ` ${item.draws}무` : ""} ({item.totalMatches}회)
            </TableCell>
            <TableCell
              className={`w-16 py-2.5 text-right font-semibold ${
                mode === "best" && (item.winRate ?? 0) >= 50 ? "text-emerald-200" : "text-rose-200"
              }`}
            >
              {formatWinRate(item.winRate)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
