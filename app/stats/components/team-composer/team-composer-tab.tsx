"use client";

import type { TeamingPlayerProfileResponse } from "@/app/api/stats/types";
import { HeroRoleLabelMap, type MatchType } from "@/domain/hots/models";
import { isPlayerVisibleForStatsYear, isPlayerWithdrawn } from "@/domain/hots/utils/player-withdrawal";
import { round } from "es-toolkit";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatStatsYear, useStatsYear } from "../../hooks/useStatsYearFilter";
import { useTeamComposerData } from "../../hooks/useTeamComposerData";
import {
  buildMatchupHref,
  buildTeamRecommendations,
  calculateTeamSplitInsights,
  emptyWindowStats,
  formatRoleLabel,
  formatTeamCompositionShareText,
  getPlayerTrendWinRate,
  normalizeCandidateIds,
  ROLE_ORDER,
  ROLE_SHORT_LABEL,
  swapPlayersBetweenTeams,
  type TeamRecommendation,
  toPairKey,
} from "./team-composer-logic";

type SubTab = "composer" | "roles" | "teammates";

interface TeamComposerTabProps {
  readonly onSelectPlayer?: (playerId: string) => void;
}

const SUB_TABS: ReadonlyArray<{ id: SubTab; label: string }> = [
  { id: "composer", label: "팀 편성" },
  { id: "roles", label: "포지션 성향" },
  { id: "teammates", label: "동팀 경험 조회" },
];

type CustomSplitState = {
  readonly teamA: ReadonlyArray<string>;
  readonly teamB: ReadonlyArray<string>;
};

type SelectedSwapTarget = {
  readonly cardId: string;
  readonly side: "A" | "B";
  readonly playerId: string;
};

export function TeamComposerTab({ onSelectPlayer }: TeamComposerTabProps) {
  const { data, error } = useTeamComposerData();
  const { selectedYear } = useStatsYear();
  const [subTab, setSubTab] = useState<SubTab>("composer");
  const [matchType, setMatchType] = useState<MatchType>("LUNCH");
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[] | null>(null);
  const [customSplitsByCard, setCustomSplitsByCard] = useState<Record<string, CustomSplitState>>({});
  const [swapTarget, setSwapTarget] = useState<SelectedSwapTarget | null>(null);
  const [copiedCardId, setCopiedCardId] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const yearVisiblePlayers = useMemo(
    () => data.players.filter((player) => isPlayerVisibleForStatsYear(player.withdrawnAt, selectedYear)),
    [data.players, selectedYear],
  );

  const activeTeamPlayers = useMemo(
    () => data.players.filter((player) => !isPlayerWithdrawn(player.withdrawnAt)),
    [data.players],
  );

  const yearPlayerById = useMemo(
    () => new Map(yearVisiblePlayers.map((player) => [player.playerId, player] as const)),
    [yearVisiblePlayers],
  );

  const activeTeamPlayerById = useMemo(
    () => new Map(activeTeamPlayers.map((player) => [player.playerId, player] as const)),
    [activeTeamPlayers],
  );

  const pairByKey = useMemo(
    () => new Map(data.pairs.map((pair) => [toPairKey(pair.playerAId, pair.playerBId), pair] as const)),
    [data.pairs],
  );

  const defaultCandidates = useMemo(() => {
    const defaults = data.defaultCandidateIds.filter((playerId) => activeTeamPlayerById.has(playerId));
    if (defaults.length >= 4) {
      return defaults;
    }
    return activeTeamPlayers
      .filter((player) => player.totalMatches > 0)
      .slice(0, 10)
      .map((player) => player.playerId);
  }, [activeTeamPlayerById, activeTeamPlayers, data.defaultCandidateIds]);

  const effectiveCandidateIds = useMemo(() => {
    if (selectedCandidateIds !== null) {
      return normalizeCandidateIds(selectedCandidateIds, activeTeamPlayerById);
    }
    return defaultCandidates;
  }, [activeTeamPlayerById, defaultCandidates, selectedCandidateIds]);

  const effectiveSelectedPlayerId = useMemo(() => {
    if (selectedPlayerId && yearPlayerById.has(selectedPlayerId)) {
      return selectedPlayerId;
    }
    return yearVisiblePlayers[0]?.playerId ?? null;
  }, [selectedPlayerId, yearPlayerById, yearVisiblePlayers]);

  const selectedPlayer = effectiveSelectedPlayerId ? (yearPlayerById.get(effectiveSelectedPlayerId) ?? null) : null;

  const teammateRows = useMemo(() => {
    if (!selectedPlayer) return [];

    return yearVisiblePlayers
      .filter((player) => player.playerId !== selectedPlayer.playerId)
      .map((other) => {
        const pair = pairByKey.get(toPairKey(selectedPlayer.playerId, other.playerId));
        return {
          other,
          allTime: pair?.allTime ?? emptyWindowStats(),
          recent6: pair?.recent6 ?? emptyWindowStats(),
        };
      })
      .toSorted((a, b) => {
        if (a.recent6.sameTeamRate !== b.recent6.sameTeamRate) {
          return b.recent6.sameTeamRate - a.recent6.sameTeamRate;
        }
        if (a.allTime.sameTeamRate !== b.allTime.sameTeamRate) {
          return b.allTime.sameTeamRate - a.allTime.sameTeamRate;
        }
        return a.other.playerNickname.localeCompare(b.other.playerNickname);
      });
  }, [pairByKey, selectedPlayer, yearVisiblePlayers]);

  const recommendations = useMemo(
    () => buildTeamRecommendations(effectiveCandidateIds, matchType, activeTeamPlayerById, pairByKey),
    [activeTeamPlayerById, effectiveCandidateIds, matchType, pairByKey],
  );

  const resetCustomSplits = () => {
    setCustomSplitsByCard({});
    setSwapTarget(null);
  };

  const handleToggleCandidate = (playerId: string) => {
    setSelectedCandidateIds((current) => {
      const base = current === null ? effectiveCandidateIds : normalizeCandidateIds(current, activeTeamPlayerById);
      if (base.includes(playerId)) {
        return base.filter((id) => id !== playerId);
      }
      return [...base, playerId];
    });
    resetCustomSplits();
  };

  const handlePlayerSwapClick = (recommendation: TeamRecommendation, side: "A" | "B", playerId: string) => {
    if (!swapTarget || swapTarget.cardId !== recommendation.id) {
      setSwapTarget({ cardId: recommendation.id, side, playerId });
      return;
    }

    if (swapTarget.side === side) {
      if (swapTarget.playerId === playerId) {
        setSwapTarget(null);
      } else {
        setSwapTarget({ cardId: recommendation.id, side, playerId });
      }
      return;
    }

    const activeSplit = customSplitsByCard[recommendation.id] ?? {
      teamA: recommendation.teamA,
      teamB: recommendation.teamB,
    };
    const playerIdA = side === "A" ? playerId : swapTarget.playerId;
    const playerIdB = side === "B" ? playerId : swapTarget.playerId;
    const swapped = swapPlayersBetweenTeams(activeSplit.teamA, activeSplit.teamB, playerIdA, playerIdB);

    setCustomSplitsByCard((prev) => ({
      ...prev,
      [recommendation.id]: swapped,
    }));
    setSwapTarget(null);
  };

  const handleCopyShareText = async (cardId: string, teamA: ReadonlyArray<string>, teamB: ReadonlyArray<string>) => {
    const insights = calculateTeamSplitInsights(teamA, teamB, matchType, activeTeamPlayerById, pairByKey);
    const text = formatTeamCompositionShareText({
      matchType,
      teamA,
      teamB,
      probability: insights.probability,
      playerById: activeTeamPlayerById,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCardId(cardId);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedCardId(null), 2000);
    } catch {
      // 클립보드 권한 거부 시 조용히 무시한다.
    }
  };

  const isOddSelection = effectiveCandidateIds.length % 2 !== 0;
  const isTooFewSelection = effectiveCandidateIds.length < 4;

  if (error) {
    return (
      <div className="flex justify-center py-12">
        <p className="text-rose-300">❌ {error.message}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 서브 탭 내비게이션 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-white/10 bg-white/3 p-1" role="tablist" aria-label="팀 편성 보기">
          {SUB_TABS.map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(tab.id)}
                className={`min-h-10 rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                  active ? "bg-cyan-500 text-black" : "text-gray-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <p className="text-xs text-gray-400">
          {formatStatsYear(selectedYear)} 기준 · 최근 {data.recentMatchCount}회 동팀 경험 & 매치업 예상 승률 연동
        </p>
      </div>

      {/* 1. 팀 편성 메인 패널 (Value First) */}
      {subTab === "composer" && (
        <div className="space-y-6">
          <section className="rounded-[14px] border border-white/10 bg-white/3 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white">1. 오늘 참석자 선택</h3>
                <p className="mt-0.5 text-xs text-gray-400">
                  참석자를 고르면 예상 승률·포지션·동팀 신선도를 반영한 3가지 편성을 바로 제안합니다.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-white/10 bg-black/30 p-0.5" role="group" aria-label="내전 유형">
                  {(["LUNCH", "DINNER"] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      aria-pressed={matchType === type}
                      onClick={() => {
                        setMatchType(type);
                        setSwapTarget(null);
                      }}
                      className={`min-h-9 rounded-md px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                        matchType === type ? "bg-cyan-500 text-black" : "text-gray-300 hover:text-white"
                      }`}
                    >
                      {type === "LUNCH" ? "점심 내전" : "저녁 내전"}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCandidateIds(defaultCandidates);
                    resetCustomSplits();
                  }}
                  className="min-h-9 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-medium text-gray-200 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                >
                  직전 내전 불러오기
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCandidateIds([]);
                    resetCustomSplits();
                  }}
                  className="min-h-9 rounded-lg border border-white/10 px-3 text-xs font-medium text-gray-400 transition hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                >
                  전체 해제
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {activeTeamPlayers
                .filter((player) => player.totalMatches > 0)
                .map((player) => {
                  const active = effectiveCandidateIds.includes(player.playerId);
                  return (
                    <button
                      type="button"
                      key={player.playerId}
                      aria-pressed={active}
                      onClick={() => handleToggleCandidate(player.playerId)}
                      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                        active
                          ? "border-cyan-400 bg-cyan-500/20 text-white"
                          : "border-white/15 bg-white/5 text-gray-300 hover:bg-white/10"
                      }`}
                    >
                      <span>{player.playerNickname}</span>
                      {player.primaryRole && (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            active ? "bg-cyan-400/25 text-cyan-100" : "bg-white/10 text-gray-400"
                          }`}
                        >
                          {ROLE_SHORT_LABEL[player.primaryRole]}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs">
              <span className="font-semibold tabular-nums text-gray-200">
                선택 인원 <span className="text-cyan-300">{effectiveCandidateIds.length}명</span>
                {effectiveCandidateIds.length >= 4 && effectiveCandidateIds.length % 2 === 0 && (
                  <span className="ml-2 text-gray-400">
                    ({effectiveCandidateIds.length / 2} vs {effectiveCandidateIds.length / 2})
                  </span>
                )}
              </span>
              {isTooFewSelection ? (
                <span className="text-amber-300">최소 4명 이상 선택해야 팀을 편성할 수 있어요.</span>
              ) : isOddSelection ? (
                <span className="text-amber-300">팀을 2개로 나누기 위해 짝수 인원으로 맞춰주세요.</span>
              ) : (
                <span className="text-gray-400">추천 카드 안에서 A팀·B팀 선수를 차례로 클릭하면 바로 맞바꿀 수 있어요.</span>
              )}
            </div>
          </section>

          {recommendations.length > 0 && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base font-bold text-white">2. 추천 팀 조합</h3>
                <p className="text-xs text-gray-400">예상 승률은 /matchup 매치업 프리뷰와 동일한 공식으로 계산됩니다.</p>
              </div>

              <div className="grid gap-4 xl:grid-cols-3">
                {recommendations.map((rec, index) => {
                  const customSplit = customSplitsByCard[rec.id];
                  const activeTeamA = customSplit?.teamA ?? rec.teamA;
                  const activeTeamB = customSplit?.teamB ?? rec.teamB;
                  const isModified = Boolean(customSplit);
                  const insights = isModified
                    ? calculateTeamSplitInsights(activeTeamA, activeTeamB, matchType, activeTeamPlayerById, pairByKey)
                    : rec.insights;
                  const gap = Math.abs(insights.probability.teamA - 50);

                  return (
                    <article
                      key={rec.id}
                      className={`flex flex-col rounded-[14px] border p-4 space-y-4 ${
                        index === 0 ? "border-cyan-400/50 bg-cyan-500/6" : "border-white/10 bg-white/3"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-bold text-white">{rec.strategyLabel}</h4>
                            {isModified && (
                              <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                                수동 조정됨
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-gray-400">{rec.strategySummary}</p>
                        </div>
                        {isModified && (
                          <button
                            type="button"
                            onClick={() => {
                              setCustomSplitsByCard((prev) => {
                                const next = { ...prev };
                                delete next[rec.id];
                                return next;
                              });
                              setSwapTarget(null);
                            }}
                            className="shrink-0 rounded-md border border-white/15 px-2 py-1 text-[11px] text-gray-300 hover:bg-white/10 hover:text-white"
                          >
                            되돌리기
                          </button>
                        )}
                      </div>

                      {/* 예상 승률 게이지 */}
                      <div className="space-y-1.5 rounded-xl border border-white/10 bg-black/25 p-3">
                        <div className="flex items-center justify-between text-xs tabular-nums">
                          <span className="font-bold text-cyan-300">A팀 {insights.probability.teamA.toFixed(1)}%</span>
                          <span
                            className={`text-[11px] font-semibold ${
                              gap <= 3 ? "text-emerald-300" : gap <= 7 ? "text-amber-300" : "text-rose-300"
                            }`}
                          >
                            {gap <= 3 ? "초박빙" : gap <= 7 ? "무난한 균형" : "격차 주의"}
                          </span>
                          <span className="font-bold text-purple-300">B팀 {insights.probability.teamB.toFixed(1)}%</span>
                        </div>
                        <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full bg-cyan-400 transition-all"
                            style={{ width: `${insights.probability.teamA}%` }}
                          />
                          <div
                            className="h-full bg-purple-400 transition-all"
                            style={{ width: `${insights.probability.teamB}%` }}
                          />
                        </div>
                      </div>

                      {/* 핵심 요약 배지 */}
                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 font-medium ${
                            insights.recentDuplicatePairs.length === 0
                              ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
                              : "border-white/15 bg-white/5 text-gray-200"
                          }`}
                          title={insights.recentDuplicatePairs
                            .map((d) => `${d.team}팀 ${d.playerANickname}×${d.playerBNickname}(${d.recentSameTeamMatches}회)`)
                            .join(", ")}
                        >
                          {insights.recentDuplicatePairs.length === 0
                            ? "최근 동팀 중복 없음"
                            : `최근 동팀 중복 ${insights.recentDuplicatePairs.length}쌍`}
                        </span>

                        {insights.missingRolesA.length === 0 && insights.missingRolesB.length === 0 ? (
                          <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 font-medium text-emerald-200">
                            양 팀 5포지션 완비
                          </span>
                        ) : (
                          <>
                            {insights.missingRolesA.includes("HEALER") && (
                              <span className="rounded-full border border-rose-400/30 bg-rose-500/10 px-2.5 py-0.5 font-medium text-rose-200">
                                A팀 주힐러 부족
                              </span>
                            )}
                            {insights.missingRolesB.includes("HEALER") && (
                              <span className="rounded-full border border-rose-400/30 bg-rose-500/10 px-2.5 py-0.5 font-medium text-rose-200">
                                B팀 주힐러 부족
                              </span>
                            )}
                            {insights.missingRolesA.includes("TANKER") && (
                              <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 font-medium text-amber-200">
                                A팀 주탱커 부족
                              </span>
                            )}
                            {insights.missingRolesB.includes("TANKER") && (
                              <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 font-medium text-amber-200">
                                B팀 주탱커 부족
                              </span>
                            )}
                          </>
                        )}

                        {insights.rivalryCount > 0 && (
                          <span className="rounded-full border border-orange-400/30 bg-orange-500/10 px-2.5 py-0.5 font-medium text-orange-200">
                            🔥 라이벌 구도 {insights.rivalryCount}건
                          </span>
                        )}
                        {insights.hotDuos[0] && (
                          <span className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-0.5 font-medium text-cyan-200">
                            🤝 {insights.hotDuos[0].team} {insights.hotDuos[0].playerANickname}×
                            {insights.hotDuos[0].playerBNickname} ({insights.hotDuos[0].winRate}%)
                          </span>
                        )}
                      </div>

                      {/* 팀 로스터 (클릭 스왑 지원) */}
                      <div className="grid grid-cols-2 gap-2.5">
                        {(
                          [
                            { side: "A" as const, title: "Team A", ids: activeTeamA, accent: "text-cyan-300" },
                            { side: "B" as const, title: "Team B", ids: activeTeamB, accent: "text-purple-300" },
                          ] as const
                        ).map((team) => (
                          <div key={team.side} className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                            <p className={`mb-2 text-xs font-bold ${team.accent}`}>{team.title}</p>
                            <ul className="space-y-1.5">
                              {team.ids.map((playerId) => {
                                const player = activeTeamPlayerById.get(playerId);
                                const isSwapSelected =
                                  swapTarget?.cardId === rec.id &&
                                  swapTarget.side === team.side &&
                                  swapTarget.playerId === playerId;
                                const isSwapCandidate =
                                  swapTarget?.cardId === rec.id && swapTarget.side !== team.side;

                                return (
                                  <li key={playerId}>
                                    <button
                                      type="button"
                                      onClick={() => handlePlayerSwapClick(rec, team.side, playerId)}
                                      className={`flex w-full items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                                        isSwapSelected
                                          ? "border-cyan-300 bg-cyan-400/20 text-white"
                                          : isSwapCandidate
                                            ? "border-dashed border-white/30 bg-white/8 text-white hover:border-cyan-300/70"
                                            : "border-transparent bg-white/4 text-gray-100 hover:bg-white/10"
                                      }`}
                                    >
                                      <span className="truncate font-semibold">
                                        {player?.playerNickname ?? "알 수 없음"}
                                      </span>
                                      <span className="shrink-0 text-[10px] tabular-nums text-gray-400">
                                        {player?.primaryRole ? ROLE_SHORT_LABEL[player.primaryRole] : "-"} ·{" "}
                                        {player ? `${round(getPlayerTrendWinRate(player), 0)}%` : "-"}
                                      </span>
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        ))}
                      </div>

                      {/* 요인 상세 접기 */}
                      <details className="text-xs text-gray-400">
                        <summary className="cursor-pointer select-none hover:text-gray-200">
                          예상 승률 요인 & 포지션 상세
                        </summary>
                        <div className="mt-2 space-y-2 rounded-lg border border-white/10 bg-black/20 p-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            {insights.probability.factors.map((factor) => (
                              <span
                                key={factor.label}
                                className="rounded bg-white/5 px-2 py-0.5 text-[11px] tabular-nums text-gray-300"
                              >
                                {factor.label}{" "}
                                <span
                                  className={
                                    factor.teamAEdge > 0
                                      ? "text-cyan-300"
                                      : factor.teamAEdge < 0
                                        ? "text-purple-300"
                                        : "text-gray-400"
                                  }
                                >
                                  {factor.teamAEdge > 0 ? `+${factor.teamAEdge}` : factor.teamAEdge}
                                </span>
                              </span>
                            ))}
                          </div>
                          <div className="grid grid-cols-5 gap-1 pt-1 text-center text-[10px] tabular-nums">
                            {ROLE_ORDER.map((role) => (
                              <div key={role} className="rounded bg-white/4 py-1">
                                <div className="text-gray-400">{ROLE_SHORT_LABEL[role]}</div>
                                <div className="font-semibold text-gray-200">
                                  <span className="text-cyan-300">{insights.roleCountsA.get(role) ?? 0}</span>:
                                  <span className="text-purple-300">{insights.roleCountsB.get(role) ?? 0}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </details>

                      {/* 하단 액션 */}
                      <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleCopyShareText(rec.id, activeTeamA, activeTeamB)}
                          className="inline-flex min-h-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-gray-100 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                        >
                          {copiedCardId === rec.id ? "복사 완료 ✓" : "팀 구성 복사"}
                        </button>
                        <Link
                          href={buildMatchupHref(activeTeamA, activeTeamB, matchType, activeTeamPlayerById)}
                          className="inline-flex min-h-10 items-center justify-center rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-500/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                        >
                          매치업 프리뷰 →
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* 2. 포지션 성향 서브 탭 */}
      {subTab === "roles" && (
        <section className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {yearVisiblePlayers
              .filter((player) => player.totalMatches > 0)
              .map((player) => (
                <RoleProfileCard key={player.playerId} player={player} onSelectPlayer={onSelectPlayer} />
              ))}
          </div>
        </section>
      )}

      {/* 3. 동팀 경험 조회 서브 탭 */}
      {subTab === "teammates" && (
        <section className="rounded-[14px] border border-white/10 bg-white/3 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white">동팀 경험 조회</h3>
              <p className="mt-0.5 text-xs text-gray-400">
                선수를 선택해 다른 멤버들과 역대·최근 {data.recentMatchCount}회 같은 팀 비율을 확인합니다.
              </p>
            </div>
            <select
              aria-label="동팀 경험 조회 선수"
              value={effectiveSelectedPlayerId ?? ""}
              onChange={(event) => setSelectedPlayerId(event.target.value)}
              className="min-h-11 rounded-lg border border-white/15 bg-[#0a0a12] px-3 py-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              {yearVisiblePlayers.map((player) => (
                <option key={player.playerId} value={player.playerId}>
                  {player.playerNickname} ({player.playerName})
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="min-w-[680px] w-full text-sm">
              <thead className="bg-white/5 text-xs text-gray-400">
                <tr>
                  <th className="px-3.5 py-2.5 text-left font-medium">상대</th>
                  <th className="px-3.5 py-2.5 text-left font-medium">주포지션</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">역대 같이 팀</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">역대 비율</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">최근 {data.recentMatchCount}회</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">최근 비율</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 tabular-nums">
                {teammateRows.map((row) => (
                  <tr key={row.other.playerId} className="transition-colors hover:bg-white/5">
                    <td className="px-3.5 py-2.5 font-semibold text-white">
                      {onSelectPlayer ? (
                        <button
                          type="button"
                          onClick={() => onSelectPlayer(row.other.playerId)}
                          className="text-left hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                        >
                          {row.other.playerNickname}
                        </button>
                      ) : (
                        row.other.playerNickname
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-gray-300">{formatRoleLabel(row.other.primaryRole)}</td>
                    <td className="px-3.5 py-2.5 text-right text-gray-200">
                      {row.allTime.sameTeamMatches}/{row.allTime.encounterMatches}
                    </td>
                    <td className="px-3.5 py-2.5 text-right text-cyan-200">{row.allTime.sameTeamRate.toFixed(1)}%</td>
                    <td className="px-3.5 py-2.5 text-right text-gray-200">
                      {row.recent6.sameTeamMatches}/{row.recent6.encounterMatches}
                    </td>
                    <td className="px-3.5 py-2.5 text-right text-amber-200">{row.recent6.sameTeamRate.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function RoleProfileCard({
  player,
  onSelectPlayer,
}: {
  readonly player: TeamingPlayerProfileResponse;
  readonly onSelectPlayer?: (playerId: string) => void;
}) {
  return (
    <article className="rounded-[14px] border border-white/10 bg-white/3 p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          {onSelectPlayer ? (
            <button
              type="button"
              onClick={() => onSelectPlayer(player.playerId)}
              className="text-left text-base font-bold text-white hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              {player.playerNickname}
            </button>
          ) : (
            <p className="text-base font-bold text-white">{player.playerNickname}</p>
          )}
          <p className="text-xs text-gray-400">
            주포지션 {formatRoleLabel(player.primaryRole)} · 유연성 {player.flexibility}
          </p>
        </div>
        <div className="text-right text-xs tabular-nums">
          <p className="font-semibold text-cyan-200">최근 {player.recentWinRate.toFixed(1)}%</p>
          <p className="text-gray-400">통산 {player.allTimeWinRate.toFixed(1)}%</p>
        </div>
      </div>
      <div className="space-y-1.5">
        {player.roleStats.map((roleStat) => (
          <div key={`${player.playerId}-${roleStat.role}`} className="text-xs text-gray-200">
            <div className="flex items-center justify-between tabular-nums">
              <span>{HeroRoleLabelMap[roleStat.role]}</span>
              <span className="text-gray-300">
                {roleStat.games}회 ({roleStat.rate.toFixed(1)}%)
              </span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-cyan-400/80"
                style={{ width: `${Math.min(roleStat.rate, 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </article>
  );
}
