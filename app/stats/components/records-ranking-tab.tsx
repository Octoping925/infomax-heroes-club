"use client";

import type { ClubRecordsResponse, GameDurationRecordEntry, SingleGameRecordCategory } from "@/app/api/stats/types";
import { statsQueryKeys } from "@/config/query-keys";
import { HERO_CATALOG, MAP_CATALOG } from "@/domain/hots/constants";
import { commarize } from "@/utils/commarize";
import { useSuspenseQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import Image from "next/image";
import Link from "next/link";
import { useStatsYear } from "../hooks/useStatsYearFilter";
import { buildStatsUrl } from "../utils/build-stats-url";

interface RecordsRankingTabProps {
  readonly onSelectPlayer?: (playerId: string) => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}분 ${String(secs).padStart(2, "0")}초`;
}

function formatRecordValue(category: SingleGameRecordCategory, value: number): string {
  if (category.format === "number") return commarize(value);
  if (category.format === "seconds") return `${value}초`;
  return `${value}${category.unit}`;
}

export function RecordsRankingTab({ onSelectPlayer }: RecordsRankingTabProps) {
  const { selectedYear } = useStatsYear();
  const year = selectedYear ?? undefined;

  const { data, error } = useSuspenseQuery<ClubRecordsResponse>({
    queryKey: statsQueryKeys.stats.rankings.records(year),
    queryFn: async () => {
      const response = await fetch(buildStatsUrl("/api/stats/rankings/records", { year }));
      if (!response.ok) {
        throw new Error("명예의 전당 데이터를 불러오는데 실패했습니다.");
      }
      return (await response.json()) as ClubRecordsResponse;
    },
  });

  if (error) {
    return (
      <div className="flex justify-center py-12">
        <p className="text-rose-300">❌ {error.message}</p>
      </div>
    );
  }

  const isEmpty =
    data.singleGameRecords.length === 0 &&
    data.longestGames.length === 0 &&
    data.matchWinStreaks.length === 0 &&
    data.mvpLeaders.length === 0;

  if (isEmpty) {
    return (
      <div className="rounded-[14px] border border-white/10 bg-white/3 py-12 text-center text-sm text-gray-400">
        기록된 명예의 전당 데이터가 없습니다.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* 1. 단일 경기 레코드 */}
      {data.singleGameRecords.length > 0 && (
        <section className="space-y-3">
          <div>
            <h3 className="text-base font-bold text-white">단일 경기 역대 최고 기록</h3>
            <p className="mt-0.5 text-xs text-gray-400">한 판에서 터진 동호회 최고 수치 Top 3입니다.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {data.singleGameRecords.map((category) => {
              const top = category.entries[0];
              const runners = category.entries.slice(1);
              if (!top) return null;
              const topHero = HERO_CATALOG[top.hero];

              return (
                <article
                  key={category.id}
                  className="flex overflow-hidden rounded-[14px] border border-white/10 bg-white/3"
                >
                  <div className="w-1.5 shrink-0 bg-amber-400" aria-hidden="true" />
                  <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-white">{category.title}</h4>
                        <p className="text-[11px] text-gray-400">{category.description}</p>
                      </div>
                      <span className="shrink-0 text-xl font-bold tabular-nums text-amber-300">
                        {formatRecordValue(category, top.value)}
                      </span>
                    </div>

                    {/* 1위 상세 */}
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/25 p-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Image
                          src={topHero.image}
                          alt={topHero.nameKo}
                          width={38}
                          height={38}
                          className="h-9.5 w-9.5 shrink-0 rounded-full border border-amber-400/40 object-cover"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <PlayerNameButton
                              playerId={top.playerId}
                              nickname={top.playerNickname}
                              onSelectPlayer={onSelectPlayer}
                            />
                            <span className="text-xs text-gray-400">{topHero.nameKo}</span>
                          </div>
                          <p className="text-[11px] tabular-nums text-gray-400">
                            {MAP_CATALOG[top.map].nameKo} · {dayjs(top.playedAt).format("YY.MM.DD")}
                            {top.subText ? ` · ${top.subText}` : ""}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            top.result === "WIN"
                              ? "bg-emerald-500/15 text-emerald-300"
                              : top.result === "LOSE"
                                ? "bg-rose-500/15 text-rose-300"
                                : "bg-white/10 text-gray-300"
                          }`}
                        >
                          {top.result === "WIN" ? "승리" : top.result === "LOSE" ? "패배" : "무승부"}
                        </span>
                        {top.hasFeedback && (
                          <Link
                            href={`/match-history/${top.matchId}/feedback`}
                            className="text-[11px] text-cyan-300 hover:underline"
                          >
                            경기 보기 →
                          </Link>
                        )}
                      </div>
                    </div>

                    {/* 2·3위 */}
                    {runners.length > 0 && (
                      <ul className="space-y-1.5 border-t border-white/8 pt-2.5 text-xs">
                        {runners.map((entry, idx) => {
                          const heroEntry = HERO_CATALOG[entry.hero];
                          return (
                            <li
                              key={`${entry.matchId}-${entry.gameNumber}-${entry.playerId}`}
                              className="flex items-center justify-between gap-2 text-gray-300"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="w-5 text-right font-semibold tabular-nums text-gray-500">
                                  #{idx + 2}
                                </span>
                                <Image
                                  src={heroEntry.image}
                                  alt={heroEntry.nameKo}
                                  width={20}
                                  height={20}
                                  className="h-5 w-5 shrink-0 rounded-full object-cover"
                                />
                                <PlayerNameButton
                                  playerId={entry.playerId}
                                  nickname={entry.playerNickname}
                                  onSelectPlayer={onSelectPlayer}
                                  size="xs"
                                />
                                <span className="truncate text-[11px] text-gray-500">
                                  {heroEntry.nameKo} · {dayjs(entry.playedAt).format("YY.MM.DD")}
                                </span>
                              </div>
                              <span className="shrink-0 font-semibold tabular-nums text-gray-100">
                                {formatRecordValue(category, entry.value)}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. 연승 & MVP 리더 */}
      <section className="grid gap-4 lg:grid-cols-3">
        <StreakCard
          title="최다 내전 연승"
          subtitle="연속 내전 승리 기록"
          items={data.matchWinStreaks}
          unit="연승"
          onSelectPlayer={onSelectPlayer}
        />
        <StreakCard
          title="최다 경기 연승"
          subtitle="연속 개별 경기 승리 기록"
          items={data.gameWinStreaks}
          unit="연승"
          onSelectPlayer={onSelectPlayer}
        />

        <article className="rounded-[14px] border border-white/10 bg-white/3 p-4 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-white">최다 MVP 수상</h3>
            <p className="text-[11px] text-gray-400">승리 경기 팀 내 OP 1위 누적 횟수</p>
          </div>
          {data.mvpLeaders.length === 0 ? (
            <p className="py-4 text-xs text-gray-500">기록이 없습니다.</p>
          ) : (
            <ul className="divide-y divide-white/8 text-xs tabular-nums">
              {data.mvpLeaders.map((leader, idx) => (
                <li key={leader.playerId} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-5 text-right font-bold text-gray-500">#{idx + 1}</span>
                    <PlayerNameButton
                      playerId={leader.playerId}
                      nickname={leader.playerNickname}
                      onSelectPlayer={onSelectPlayer}
                      size="xs"
                    />
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-cyan-300">{leader.mvpCount}회</span>
                    <span className="ml-1.5 text-[11px] text-gray-400">
                      ({leader.mvpRate}% · ACE {leader.aceCount})
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>

      {/* 3. 최장 / 최단 경기 */}
      {(data.longestGames.length > 0 || data.shortestGames.length > 0) && (
        <section className="grid gap-4 md:grid-cols-2">
          <DurationRecordCard title="역대 최장 혈투" subtitle="가장 오래 치열했던 경기" items={data.longestGames} accent="text-purple-300" />
          <DurationRecordCard title="역대 최단 속전속결" subtitle="가장 빠르게 끝난 경기" items={data.shortestGames} accent="text-emerald-300" />
        </section>
      )}
    </div>
  );
}

function PlayerNameButton({
  playerId,
  nickname,
  onSelectPlayer,
  size = "sm",
}: {
  readonly playerId: string;
  readonly nickname: string;
  readonly onSelectPlayer?: (playerId: string) => void;
  readonly size?: "sm" | "xs";
}) {
  const cls = size === "sm" ? "text-sm font-bold text-white" : "text-xs font-semibold text-white";
  if (!onSelectPlayer) return <span className={cls}>{nickname}</span>;
  return (
    <button
      type="button"
      onClick={() => onSelectPlayer(playerId)}
      className={`${cls} hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300`}
    >
      {nickname}
    </button>
  );
}

function StreakCard({
  title,
  subtitle,
  items,
  unit,
  onSelectPlayer,
}: {
  readonly title: string;
  readonly subtitle: string;
  readonly items: ClubRecordsResponse["matchWinStreaks"];
  readonly unit: string;
  readonly onSelectPlayer?: (playerId: string) => void;
}) {
  return (
    <article className="rounded-[14px] border border-white/10 bg-white/3 p-4 space-y-3">
      <div>
        <h3 className="text-sm font-bold text-white">{title}</h3>
        <p className="text-[11px] text-gray-400">{subtitle}</p>
      </div>
      {items.length === 0 ? (
        <p className="py-4 text-xs text-gray-500">2연승 이상 기록이 없습니다.</p>
      ) : (
        <ul className="divide-y divide-white/8 text-xs tabular-nums">
          {items.map((item, idx) => (
            <li key={`${item.playerId}-${item.startedAt}`} className="flex items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-gray-500">#{idx + 1}</span>
                  <PlayerNameButton
                    playerId={item.playerId}
                    nickname={item.playerNickname}
                    onSelectPlayer={onSelectPlayer}
                    size="xs"
                  />
                  {item.isOngoing && (
                    <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                      진행 중
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-gray-500">
                  {dayjs(item.startedAt).format("YY.MM.DD")} ~ {dayjs(item.endedAt).format("YY.MM.DD")}
                </p>
              </div>
              <span className="shrink-0 text-sm font-bold text-amber-300">
                {item.count}
                {unit}
              </span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function DurationRecordCard({
  title,
  subtitle,
  items,
  accent,
}: {
  readonly title: string;
  readonly subtitle: string;
  readonly items: ReadonlyArray<GameDurationRecordEntry>;
  readonly accent: string;
}) {
  return (
    <article className="rounded-[14px] border border-white/10 bg-white/3 p-4 space-y-3">
      <div>
        <h3 className="text-sm font-bold text-white">{title}</h3>
        <p className="text-[11px] text-gray-400">{subtitle}</p>
      </div>
      <ul className="divide-y divide-white/8 text-xs">
        {items.map((item, idx) => (
          <li key={`${item.matchId}-${item.gameNumber}`} className="flex items-start justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="font-semibold text-white">
                <span className="mr-1.5 text-gray-500">#{idx + 1}</span>
                {MAP_CATALOG[item.map].nameKo}{" "}
                <span className="font-normal text-gray-400">
                  · {dayjs(item.playedAt).format("YY.MM.DD")} ({item.gameNumber}경기)
                </span>
              </p>
              {item.winnerNicknames.length > 0 && (
                <p className="mt-0.5 truncate text-[11px] text-gray-400">승리: {item.winnerNicknames.join(", ")}</p>
              )}
            </div>
            <div className="shrink-0 text-right tabular-nums">
              <p className={`text-sm font-bold ${accent}`}>{formatDuration(item.gameLength)}</p>
              {item.hasFeedback && (
                <Link href={`/match-history/${item.matchId}/feedback`} className="text-[11px] text-cyan-300 hover:underline">
                  경기 보기 →
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
    </article>
  );
}
