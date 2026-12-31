import type {
  PlayerClubComparison,
  PlayerHeroMasteryByMap,
  PlayerHeroMasteryItem,
  PlayerHeroTalentBuildItem,
  PlayerHeroTalentsResponse,
  PlayerMapRecordItem,
  PlayerOverviewResponse,
  PlayerPerformanceMetrics,
  PlayerRecentGameItem,
  PlayerRelationSummaryItem,
  PlayerRoleSummary,
  PlayerStandingInfo,
  PlayerStyleTag,
  PlayerTargetBanItem,
} from "@/app/api/stats/types";
import type { WinRateStats } from "@/domain/hots/service/record-stats";
import { buildPlayedAtYearFilter } from "@/app/api/stats/utils/query";
import {
  buildWinRateStatsFromCounts,
  calculateKda,
  compareRateAsc,
  compareRateDesc,
  createResultCounts,
  createResultStreak,
  NEUTRAL_WIN_RATE,
  type ResultCounts,
  type ResultStreak,
  updateCountsByResult,
  updateStreakByResult,
} from "@/domain/hots/service/record-stats";
import {
  calculateCompositeConservativeScore,
  calculateConservativeWinRateScore,
} from "@/app/stats/utils/conservative-win-rate";
import { resolveNextScrimTier } from "@/app/stats/utils/scrim-tier";
import { HeroMap } from "@/domain/hots/constants";
import { GameMap, GameResult, Hero, HeroRole, MatchType } from "@/domain/hots/models";
import { createHeroTalentBuildStore } from "@/domain/hots/repositories/hero-talent-build-snapshot";
import type { HeroTalentBuildRecord } from "@/domain/hots/service/hero-meta/hero-talent-builds";
import { calculateGameResult } from "@/domain/hots/service/match/common";
import { calculatePlayerRankings } from "@/domain/hots/service/match/score";
import { resolveTalentKey, resolveTalentPicks } from "@/domain/hots/service/talent-resolver";
import type { PrismaClient } from "@/generated/prisma/client";
import { round } from "es-toolkit";

const ROLE_ORDER: ReadonlyArray<HeroRole> = ["TANKER", "OFFLANER", "MAIN_DEALER", "SUB_DEALER", "HEALER"];
const RECENT_GAMES_LIMIT = 30;
const MIN_RELATION_MATCHES = 3;
const MIN_CLUB_PERCENTILE_GAMES = 3;
const MIN_ROLE_PERCENTILE_GAMES = 2;

export interface OverviewPlayerRecord {
  readonly id: string;
  readonly name: string;
  readonly nickname: string;
  readonly withdrawnAt: Date | null;
}

export interface OverviewMatchRecord {
  readonly id: string;
  readonly type: MatchType;
  readonly playedAt: Date;
  readonly createdAt: Date;
  readonly winnerTeamNumber: number | null;
  readonly summary: string | null;
  readonly teams: ReadonlyArray<{
    readonly id: string;
    readonly teamNumber: number;
    readonly leaderId: string;
    readonly members: ReadonlyArray<{
      readonly playerId: string;
    }>;
  }>;
}

export interface OverviewGameMemberRecord {
  readonly id: string;
  readonly playerId: string;
  readonly hero: Hero;
  readonly position: HeroRole;
  readonly kills: number;
  readonly deaths: number;
  readonly takedowns: number;
  readonly heroDamage: number;
  readonly siegeDamage: number;
  readonly damageTaken: number;
  readonly healingDone: number;
  readonly experienceContribution: number;
  readonly timeSpentDead: number;
  readonly timeCCdEnemyHeroes: number;
  readonly dpm: number;
  readonly mercCampCaptures: number;
  readonly watchTowerCaptures: number;
  readonly regenGlobes: number;
  readonly draftOrder: number | null;
}

export interface OverviewGameRecord {
  readonly id: string;
  readonly matchId: string;
  readonly gameNumber: number;
  readonly gameLength: number;
  readonly map: GameMap;
  readonly feedback: string | null;
  readonly draftFeedback: string | null;
  readonly match: {
    readonly type: MatchType;
    readonly playedAt: Date;
    readonly summary: string | null;
  };
  readonly teams: ReadonlyArray<{
    readonly teamNumber: number;
    readonly sourceMatchTeamId: string;
    readonly result: GameResult;
    readonly bans: ReadonlyArray<{
      readonly hero: Hero;
    }>;
    readonly members: ReadonlyArray<OverviewGameMemberRecord>;
  }>;
}

export interface PersonalOverviewDataset {
  readonly targetPlayer: OverviewPlayerRecord;
  readonly players: ReadonlyArray<OverviewPlayerRecord>;
  readonly matches: ReadonlyArray<OverviewMatchRecord>;
  readonly games: ReadonlyArray<OverviewGameRecord>;
}

type PerformanceAccumulator = {
  totalGames: number;
  timedGames: number;
  totalMinutes: number;
  kpSamples: number;
  kpSum: number;
  kills: number;
  deaths: number;
  takedowns: number;
  opRankSum: number;
  mvpCount: number;
  aceCount: number;
  deadTimeRatioSum: number;
  heroDamage: number;
  siegeDamage: number;
  healingDone: number;
  damageTaken: number;
  experienceContribution: number;
  timeCCdEnemyHeroes: number;
  mercCampCaptures: number;
  regenGlobes: number;
  timedHeroDamage: number;
  timedSiegeDamage: number;
  timedHealingDone: number;
  timedDamageTaken: number;
  timedExperience: number;
  timedCC: number;
};

type HeroAccumulator = {
  readonly hero: Hero;
  counts: ResultCounts;
  roleCounts: Map<HeroRole, number>;
  kills: number;
  deaths: number;
  takedowns: number;
  opRankSum: number;
  heroDamage: number;
  healingDone: number;
  damageTaken: number;
  experienceContribution: number;
  mvpCount: number;
  aceCount: number;
};

type RoleAccumulator = {
  counts: ResultCounts;
  kills: number;
  deaths: number;
  takedowns: number;
  opRankSum: number;
};

type StandingAccumulator = {
  matchCounts: ResultCounts;
  gameCounts: ResultCounts;
};

export async function fetchPlayerOverview(
  prisma: PrismaClient,
  nickname: string,
  year?: number,
): Promise<PlayerOverviewResponse | null> {
  const targetPlayer = await prisma.player.findUnique({
    where: { nickname },
    select: {
      id: true,
      name: true,
      nickname: true,
      withdrawnAt: true,
    },
  });

  if (!targetPlayer) {
    return null;
  }

  const playedAt = buildPlayedAtYearFilter(year);

  const [players, matches, games] = await Promise.all([
    prisma.player.findMany({
      select: {
        id: true,
        name: true,
        nickname: true,
        withdrawnAt: true,
      },
    }),
    prisma.match.findMany({
      where: playedAt ? { playedAt } : undefined,
      orderBy: [{ playedAt: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        type: true,
        playedAt: true,
        createdAt: true,
        winnerTeamNumber: true,
        summary: true,
        teams: {
          select: {
            id: true,
            teamNumber: true,
            leaderId: true,
            members: {
              select: {
                playerId: true,
              },
            },
          },
        },
      },
    }),
    prisma.game.findMany({
      where: playedAt ? { match: { playedAt } } : undefined,
      orderBy: [{ match: { playedAt: "asc" } }, { gameNumber: "asc" }],
      select: {
        id: true,
        matchId: true,
        gameNumber: true,
        gameLength: true,
        map: true,
        feedback: true,
        draftFeedback: true,
        match: {
          select: {
            type: true,
            playedAt: true,
            summary: true,
          },
        },
        teams: {
          select: {
            teamNumber: true,
            sourceMatchTeamId: true,
            result: true,
            bans: {
              select: {
                hero: true,
              },
            },
            members: {
              select: {
                id: true,
                playerId: true,
                hero: true,
                position: true,
                kills: true,
                deaths: true,
                takedowns: true,
                heroDamage: true,
                siegeDamage: true,
                damageTaken: true,
                healingDone: true,
                experienceContribution: true,
                timeSpentDead: true,
                timeCCdEnemyHeroes: true,
                dpm: true,
                mercCampCaptures: true,
                watchTowerCaptures: true,
                regenGlobes: true,
                draftOrder: true,
              },
            },
          },
        },
      },
    }),
  ]);

  return buildPlayerOverview({
    targetPlayer,
    players,
    matches: matches as unknown as OverviewMatchRecord[],
    games: games as unknown as OverviewGameRecord[],
  });
}

export function buildPlayerOverview(dataset: PersonalOverviewDataset): PlayerOverviewResponse {
  const { targetPlayer, players, matches, games } = dataset;
  const targetId = targetPlayer.id;
  const playerMap = new Map(players.map((p) => [p.id, p]));

  // 1. Match-level aggregations (standings, streak, lunch/dinner, leader/member, relations)
  const standingsByPlayer = new Map<string, StandingAccumulator>();
  const getStandingAcc = (playerId: string): StandingAccumulator => {
    const existing = standingsByPlayer.get(playerId);
    if (existing) return existing;
    const created: StandingAccumulator = {
      matchCounts: createResultCounts(),
      gameCounts: createResultCounts(),
    };
    standingsByPlayer.set(playerId, created);
    return created;
  };

  const targetMatchCounts = createResultCounts();
  const targetMatchStreak: ResultStreak = createResultStreak();
  const lunchCounts = createResultCounts();
  const dinnerCounts = createResultCounts();
  const leaderCounts = createResultCounts();
  const memberCounts = createResultCounts();
  const originalTeamByMatch = new Map<string, string>();
  const teammateCounts = new Map<string, ResultCounts>();
  const opponentCounts = new Map<string, ResultCounts>();

  const orderedMatches = matches.toSorted(
    (a, b) => a.playedAt.getTime() - b.playedAt.getTime() || a.createdAt.getTime() - b.createdAt.getTime(),
  );

  for (const match of orderedMatches) {
    let targetTeam: OverviewMatchRecord["teams"][number] | null = null;

    for (const team of match.teams) {
      const result = calculateGameResult(team.teamNumber, match.winnerTeamNumber);
      for (const member of team.members) {
        if (!playerMap.has(member.playerId)) continue;
        updateCountsByResult(getStandingAcc(member.playerId).matchCounts, result);
        if (member.playerId === targetId) {
          targetTeam = team;
        }
      }
    }

    if (!targetTeam) continue;

    const targetResult = calculateGameResult(targetTeam.teamNumber, match.winnerTeamNumber);
    updateCountsByResult(targetMatchCounts, targetResult);
    updateStreakByResult(targetMatchStreak, targetResult);
    originalTeamByMatch.set(match.id, targetTeam.id);

    if (match.type === MatchType.LUNCH) {
      updateCountsByResult(lunchCounts, targetResult);
    } else {
      updateCountsByResult(dinnerCounts, targetResult);
    }

    if (targetTeam.leaderId === targetId) {
      updateCountsByResult(leaderCounts, targetResult);
    } else {
      updateCountsByResult(memberCounts, targetResult);
    }

    for (const team of match.teams) {
      const isSameTeam = team.teamNumber === targetTeam.teamNumber;
      for (const member of team.members) {
        if (member.playerId === targetId || !playerMap.has(member.playerId)) continue;
        const map = isSameTeam ? teammateCounts : opponentCounts;
        const counts = map.get(member.playerId) ?? createResultCounts();
        updateCountsByResult(counts, targetResult);
        map.set(member.playerId, counts);
      }
    }
  }

  // 2. Game-level aggregations across all players (for OP rank, club averages, percentiles)
  const overallPerfByPlayer = new Map<string, PerformanceAccumulator>();
  const rolePerfByPlayer = new Map<HeroRole, Map<string, PerformanceAccumulator>>();
  for (const role of ROLE_ORDER) {
    rolePerfByPlayer.set(role, new Map());
  }

  const targetGameCounts = createResultCounts();
  const switchedTeamCounts = createResultCounts();
  const originalTeamCounts = createResultCounts();
  const roleAccMap = new Map<HeroRole, RoleAccumulator>(
    ROLE_ORDER.map((role) => [role, { counts: createResultCounts(), kills: 0, deaths: 0, takedowns: 0, opRankSum: 0 }]),
  );
  const heroAccMap = new Map<Hero, HeroAccumulator>();
  const heroByMapAcc = new Map<GameMap, Map<Hero, HeroAccumulator>>();
  const mapCounts = new Map<GameMap, ResultCounts>();
  const recentGameCandidates: PlayerRecentGameItem[] = [];

  // Target ban tracking (for all players so we can also evaluate TARGET_BANNED tag fairly)
  const opponentBansWhenPlaying = new Map<string, Map<Hero, number>>();
  const clubBanCountByHero = new Map<Hero, number>();
  const heroPlaysByPlayer = new Map<string, Map<Hero, number>>();
  const gamesPlayedByPlayer = new Map<string, number>();

  // Draft order tracking
  const earlyDraftCounts = createResultCounts();
  const lateDraftCounts = createResultCounts();

  for (const game of games) {
    const allMembers = game.teams.flatMap((team) => team.members);
    if (allMembers.length === 0) continue;

    const rankedPlayers = calculatePlayerRankings(
      allMembers.map((m) => ({
        id: m.id,
        position: m.position,
        heroDamage: m.heroDamage,
        siegeDamage: m.siegeDamage,
        healingDone: m.healingDone,
        experienceContribution: m.experienceContribution,
        damageTaken: m.damageTaken,
        timeCCdEnemyHeroes: m.timeCCdEnemyHeroes,
        takedowns: m.takedowns,
        kills: m.kills,
        deaths: m.deaths,
        timeSpentDead: m.timeSpentDead,
        mercCampCaptures: m.mercCampCaptures,
        watchTowerCaptures: m.watchTowerCaptures,
      })),
    );
    const rankByMemberId = new Map(rankedPlayers.map((p) => [p.id, p.rank]));

    const draftPickOrders = allMembers
      .map((m) => m.draftOrder)
      .filter((order): order is number => order !== null)
      .toSorted((a, b) => a - b);

    for (const team of game.teams) {
      for (const ban of team.bans) {
        clubBanCountByHero.set(ban.hero, (clubBanCountByHero.get(ban.hero) ?? 0) + 1);
      }
      const teamTotalKills = team.members.reduce((sum, m) => sum + m.kills, 0);
      const teamMinRank =
        team.members.length > 0 ? Math.min(...team.members.map((m) => rankByMemberId.get(m.id) ?? 10)) : 10;
      const opponentTeams = game.teams.filter((other) => other.teamNumber !== team.teamNumber);
      const opponentBans = opponentTeams.flatMap((other) => other.bans.map((b) => b.hero));

      for (const member of team.members) {
        if (!playerMap.has(member.playerId)) continue;

        const opRank = rankByMemberId.get(member.id) ?? allMembers.length;
        const isBestOnTeam = opRank === teamMinRank;
        const isMvp = isBestOnTeam && team.result === GameResult.WIN;
        const isAce = isBestOnTeam && team.result === GameResult.LOSE;

        updateCountsByResult(getStandingAcc(member.playerId).gameCounts, team.result);
        gamesPlayedByPlayer.set(member.playerId, (gamesPlayedByPlayer.get(member.playerId) ?? 0) + 1);

        const heroPlays = heroPlaysByPlayer.get(member.playerId) ?? new Map<Hero, number>();
        heroPlays.set(member.hero, (heroPlays.get(member.hero) ?? 0) + 1);
        heroPlaysByPlayer.set(member.playerId, heroPlays);

        if (opponentBans.length > 0) {
          const banMap = opponentBansWhenPlaying.get(member.playerId) ?? new Map<Hero, number>();
          for (const bannedHero of opponentBans) {
            banMap.set(bannedHero, (banMap.get(bannedHero) ?? 0) + 1);
          }
          opponentBansWhenPlaying.set(member.playerId, banMap);
        }

        const overallPerf = getOrCreatePerf(overallPerfByPlayer, member.playerId);
        accumulatePerf(overallPerf, member, game.gameLength, teamTotalKills, opRank, isMvp, isAce);

        const roleMap = rolePerfByPlayer.get(member.position)!;
        const rolePerf = getOrCreatePerf(roleMap, member.playerId);
        accumulatePerf(rolePerf, member, game.gameLength, teamTotalKills, opRank, isMvp, isAce);

        if (member.playerId !== targetId) continue;

        // Target player specific aggregations
        updateCountsByResult(targetGameCounts, team.result);

        const originalMatchTeamId = originalTeamByMatch.get(game.matchId);
        if (originalMatchTeamId) {
          if (originalMatchTeamId === team.sourceMatchTeamId) {
            updateCountsByResult(originalTeamCounts, team.result);
          } else {
            updateCountsByResult(switchedTeamCounts, team.result);
          }
        }

        const roleAcc = roleAccMap.get(member.position)!;
        updateCountsByResult(roleAcc.counts, team.result);
        roleAcc.kills += member.kills;
        roleAcc.deaths += member.deaths;
        roleAcc.takedowns += member.takedowns;
        roleAcc.opRankSum += opRank;

        accumulateHero(heroAccMap, member, team.result, opRank, isMvp, isAce);

        const mapHeroAcc = heroByMapAcc.get(game.map) ?? new Map<Hero, HeroAccumulator>();
        accumulateHero(mapHeroAcc, member, team.result, opRank, isMvp, isAce);
        heroByMapAcc.set(game.map, mapHeroAcc);

        const currentMapCounts = mapCounts.get(game.map) ?? createResultCounts();
        updateCountsByResult(currentMapCounts, team.result);
        mapCounts.set(game.map, currentMapCounts);

        if (member.draftOrder !== null && draftPickOrders.length >= 6) {
          const pickIndex = draftPickOrders.indexOf(member.draftOrder);
          const halfPoint = Math.ceil(draftPickOrders.length / 2);
          if (pickIndex >= 0 && pickIndex < halfPoint) {
            updateCountsByResult(earlyDraftCounts, team.result);
          } else if (pickIndex >= halfPoint) {
            updateCountsByResult(lateDraftCounts, team.result);
          }
        }

        const opRankScore =
          allMembers.length > 1 ? round(((allMembers.length - opRank) / (allMembers.length - 1)) * 90 + 10, 1) : 100;

        recentGameCandidates.push({
          gameId: game.id,
          matchId: game.matchId,
          playedAt: game.match.playedAt.toISOString(),
          matchType: game.match.type,
          gameNumber: game.gameNumber,
          map: game.map,
          hero: member.hero,
          position: member.position,
          result: team.result,
          kills: member.kills,
          deaths: member.deaths,
          takedowns: member.takedowns,
          heroDamage: member.heroDamage,
          healingDone: member.healingDone,
          damageTaken: member.damageTaken,
          dpm: member.dpm,
          opRank,
          opRankScore,
          isMvp,
          isAce,
          hasFeedback: Boolean(game.feedback || game.draftFeedback || game.match.summary),
        });
      }
    }
  }

  // 3. Build standings
  const rankedStandings = Array.from(standingsByPlayer.entries())
    .map(([playerId, acc]) => {
      const mStats = buildRoundedWinRateStats(acc.matchCounts);
      const gStats = buildRoundedWinRateStats(acc.gameCounts);
      return {
        playerId,
        total: mStats.totalGames + gStats.totalGames,
        score: calculateCompositeConservativeScore(mStats, gStats),
      };
    })
    .filter((entry) => entry.total > 0)
    .toSorted((a, b) => b.score - a.score || a.playerId.localeCompare(b.playerId));

  const targetMatchStats = buildRoundedWinRateStats(targetMatchCounts);
  const targetGameStats = buildRoundedWinRateStats(targetGameCounts);
  const targetScore = round(calculateCompositeConservativeScore(targetMatchStats, targetGameStats), 1);
  const targetRankIndex = rankedStandings.findIndex((entry) => entry.playerId === targetId);
  const nextTier = resolveNextScrimTier(targetScore);

  const standing: PlayerStandingInfo = {
    score: targetScore,
    rank: targetRankIndex >= 0 ? targetRankIndex + 1 : null,
    totalRankedPlayers: rankedStandings.length,
    nextTierLabel: nextTier?.label ?? null,
    pointsToNextTier: nextTier?.pointsNeeded ?? null,
  };

  // 4. Role summaries
  const totalTargetGames = targetGameStats.totalGames;
  const roleStats: PlayerRoleSummary[] = ROLE_ORDER.map((role) => {
    const acc = roleAccMap.get(role)!;
    const stats = buildRoundedWinRateStats(acc.counts);
    return {
      role,
      ...stats,
      share: totalTargetGames > 0 ? round((stats.totalGames / totalTargetGames) * 100, 1) : 0,
      averageOpRank: stats.totalGames > 0 ? round(acc.opRankSum / stats.totalGames, 1) : 0,
      kda: calculateKda({ games: stats.totalGames, takedowns: acc.takedowns, deaths: acc.deaths }),
    };
  });

  const sortedRolesByGames = roleStats.toSorted((a, b) => b.totalGames - a.totalGames);
  const primaryRole = sortedRolesByGames[0] && sortedRolesByGames[0].totalGames > 0 ? sortedRolesByGames[0].role : null;

  // 5. Performance & club comparison (overall + per-role)
  const targetOverallPerf = finalizePerf(overallPerfByPlayer.get(targetId) ?? createPerfAccumulator());
  const clubComparison = buildClubComparison(targetId, overallPerfByPlayer, MIN_CLUB_PERCENTILE_GAMES);

  const performanceByRole: Partial<Record<HeroRole, PlayerPerformanceMetrics>> = {};
  const clubComparisonByRole: Partial<Record<HeroRole, PlayerClubComparison>> = {};
  for (const role of ROLE_ORDER) {
    const roleMap = rolePerfByPlayer.get(role)!;
    const playerRoleAcc = roleMap.get(targetId);
    if (playerRoleAcc && playerRoleAcc.totalGames > 0) {
      performanceByRole[role] = finalizePerf(playerRoleAcc);
      clubComparisonByRole[role] = buildClubComparison(targetId, roleMap, MIN_ROLE_PERCENTILE_GAMES);
    }
  }

  // 6. Hero mastery & hero-by-map
  const heroStats = finalizeHeroMasteryList(heroAccMap);
  const heroStatsByMap: PlayerHeroMasteryByMap[] = Array.from(heroByMapAcc.entries(), ([map, accMap]) => ({
    map,
    heroStats: finalizeHeroMasteryList(accMap),
  })).toSorted((a, b) => a.map.localeCompare(b.map));

  // 7. Map records with top 2 representative heroes
  const mapStats: PlayerMapRecordItem[] = Array.from(mapCounts.entries(), ([map, counts]) => {
    const stats = buildRoundedWinRateStats(counts);
    const mapHeroes = finalizeHeroMasteryList(heroByMapAcc.get(map) ?? new Map());
    return {
      map,
      ...stats,
      conservativeWinRate: round(calculateConservativeWinRateScore(stats), 1),
      topHeroes: mapHeroes.slice(0, 2).map((h) => ({
        hero: h.hero,
        totalGames: h.totalGames,
        winRate: h.winRate,
      })),
    };
  }).toSorted((a, b) => compareRateDesc(a.conservativeWinRate, b.conservativeWinRate) || b.totalGames - a.totalGames);

  // 8. Recent games (newest first, capped at 30)
  const recentGames = recentGameCandidates
    .toSorted((a, b) => new Date(b.playedAt).getTime() - new Date(a.playedAt).getTime() || b.gameNumber - a.gameNumber)
    .slice(0, RECENT_GAMES_LIMIT);

  // 9. Insights: relations, target bans, draft order
  const bestTeammates = buildRelationList(teammateCounts, playerMap, "best").slice(0, 3);
  const toughOpponents = buildRelationList(opponentCounts, playerMap, "tough").slice(0, 3);
  const targetBans = buildTargetBans(
    targetId,
    heroStats,
    opponentBansWhenPlaying,
    clubBanCountByHero,
    totalTargetGames,
    games.length,
  );

  const earlyDraftStats = buildRoundedWinRateStats(earlyDraftCounts);
  const lateDraftStats = buildRoundedWinRateStats(lateDraftCounts);
  const draftOrder =
    earlyDraftStats.totalGames + lateDraftStats.totalGames > 0
      ? { early: earlyDraftStats, late: lateDraftStats }
      : null;

  const situationStats = {
    lunch: buildRoundedWinRateStats(lunchCounts),
    dinner: buildRoundedWinRateStats(dinnerCounts),
    leader: buildRoundedWinRateStats(leaderCounts),
    member: buildRoundedWinRateStats(memberCounts),
    switchedTeam: buildRoundedWinRateStats(switchedTeamCounts),
    originalTeam: buildRoundedWinRateStats(originalTeamCounts),
  };

  // 10. Auto style tags (max 3 positive/friendly tags)
  const styleTags = deriveStyleTags({
    targetId,
    totalGames: totalTargetGames,
    overallPerf: targetOverallPerf,
    clubComparison,
    roleStats,
    heroStats,
    situationStats,
    matchWinRate: targetMatchStats.winRate,
    opponentBansWhenPlaying,
    heroPlaysByPlayer,
    gamesPlayedByPlayer,
    overallPerfByPlayer,
  });

  return {
    playerId: targetPlayer.id,
    playerName: targetPlayer.name,
    playerNickname: targetPlayer.nickname,
    withdrawnAt: targetPlayer.withdrawnAt ? targetPlayer.withdrawnAt.toISOString() : null,
    standing,
    primaryRole,
    styleTags,
    matchStats: targetMatchStats,
    gameStats: targetGameStats,
    matchStreak: targetMatchStreak,
    situationStats,
    roleStats,
    performance: targetOverallPerf,
    clubComparison,
    performanceByRole,
    clubComparisonByRole,
    heroStats,
    heroStatsByMap,
    mapStats,
    recentGames,
    insights: {
      bestTeammates,
      toughOpponents,
      targetBans,
      draftOrder,
    },
  };
}

// ============================================
// Hero Talent Builds (On-demand per player+hero)
// ============================================

export interface PlayerHeroTalentGameInput {
  readonly result: GameResult;
  readonly playedAt: Date;
  readonly talents: ReadonlyArray<{
    readonly tier: number;
    readonly rawCode: string;
    readonly talentKey: string | null;
  }>;
}

export async function fetchPlayerHeroTalents(
  prisma: PrismaClient,
  nickname: string,
  hero: Hero,
  year?: number,
): Promise<PlayerHeroTalentsResponse | null> {
  const player = await prisma.player.findUnique({
    where: { nickname },
    select: { id: true, nickname: true },
  });

  if (!player) {
    return null;
  }

  const playedAt = buildPlayedAtYearFilter(year);

  const [rows, metaResult] = await Promise.all([
    prisma.gameTeamMember.findMany({
      where: {
        playerId: player.id,
        hero,
        ...(playedAt ? { gameTeam: { game: { match: { playedAt } } } } : {}),
      },
      select: {
        gameTeam: {
          select: {
            result: true,
            game: {
              select: {
                match: {
                  select: {
                    playedAt: true,
                  },
                },
              },
            },
          },
        },
        talents: {
          select: {
            tier: true,
            rawCode: true,
            talentKey: true,
          },
          orderBy: { tier: "asc" },
        },
      },
    }),
    createHeroTalentBuildStore(prisma)
      .getHeroBuilds("all", hero)
      .catch(() => null),
  ]);

  const games: PlayerHeroTalentGameInput[] = rows.map((row) => ({
    result: row.gameTeam.result as GameResult,
    playedAt: row.gameTeam.game.match.playedAt,
    talents: row.talents,
  }));

  return buildPlayerHeroTalents({
    playerId: player.id,
    playerNickname: player.nickname,
    hero,
    games,
    globalMetaBuilds: metaResult?.heroBuilds?.builds ?? [],
    globalMetaPatch: metaResult?.heroBuilds?.patch ?? null,
  });
}

export function buildPlayerHeroTalents(input: {
  readonly playerId: string;
  readonly playerNickname: string;
  readonly hero: Hero;
  readonly games: ReadonlyArray<PlayerHeroTalentGameInput>;
  readonly globalMetaBuilds?: ReadonlyArray<HeroTalentBuildRecord>;
  readonly globalMetaPatch?: string | null;
}): PlayerHeroTalentsResponse {
  const { playerId, playerNickname, hero, games, globalMetaBuilds = [], globalMetaPatch = null } = input;

  const metaSignatures = globalMetaBuilds.map((build) => {
    const map = new Map<number, string>();
    for (const slot of build.talents) {
      const key = resolveTalentKey(hero, slot.talentName) ?? resolveTalentKey(hero, slot.title) ?? slot.talentName;
      map.set(slot.tier, normalizeToken(key));
    }
    return map;
  });

  type BuildAcc = {
    signature: string;
    talents: ReturnType<typeof resolveTalentPicks>;
    counts: ResultCounts;
    lastPlayedAt: Date;
  };

  const buildMap = new Map<string, BuildAcc>();
  let totalTalentGames = 0;

  for (const game of games) {
    if (game.talents.length === 0) continue;

    const resolved = resolveTalentPicks(hero, [...game.talents]);
    if (resolved.length === 0) continue;

    totalTalentGames += 1;
    const signature = resolved.map((t) => `${t.tier}:${normalizeToken(t.talentKey ?? t.rawCode)}`).join("|");

    const existing = buildMap.get(signature);
    if (existing) {
      updateCountsByResult(existing.counts, game.result);
      if (game.playedAt > existing.lastPlayedAt) {
        existing.lastPlayedAt = game.playedAt;
      }
    } else {
      const counts = createResultCounts();
      updateCountsByResult(counts, game.result);
      buildMap.set(signature, {
        signature,
        talents: resolved,
        counts,
        lastPlayedAt: game.playedAt,
      });
    }
  }

  const builds: PlayerHeroTalentBuildItem[] = Array.from(buildMap.values(), (acc) => {
    const stats = buildRoundedWinRateStats(acc.counts);
    const matchesGlobalMeta =
      acc.talents.length >= 4 &&
      metaSignatures.some((metaMap) => {
        let compared = 0;
        let matched = 0;
        for (const talent of acc.talents) {
          const metaToken = metaMap.get(talent.tier);
          if (!metaToken) continue;
          compared += 1;
          const playerToken = normalizeToken(talent.talentKey ?? talent.rawCode);
          if (playerToken === metaToken) {
            matched += 1;
          }
        }
        return compared >= 4 && matched === compared;
      });

    return {
      signature: acc.signature,
      talents: acc.talents,
      ...stats,
      matchesGlobalMeta,
      lastPlayedAt: acc.lastPlayedAt.toISOString(),
    };
  })
    .toSorted(
      (a, b) =>
        b.totalGames - a.totalGames ||
        compareRateDesc(a.winRate, b.winRate) ||
        new Date(b.lastPlayedAt).getTime() - new Date(a.lastPlayedAt).getTime(),
    )
    .slice(0, 5);

  return {
    playerId,
    playerNickname,
    hero,
    totalTalentGames,
    builds,
    globalMetaPatch,
  };
}

// ============================================
// Internal Helpers
// ============================================

function createPerfAccumulator(): PerformanceAccumulator {
  return {
    totalGames: 0,
    timedGames: 0,
    totalMinutes: 0,
    kpSamples: 0,
    kpSum: 0,
    kills: 0,
    deaths: 0,
    takedowns: 0,
    opRankSum: 0,
    mvpCount: 0,
    aceCount: 0,
    deadTimeRatioSum: 0,
    heroDamage: 0,
    siegeDamage: 0,
    healingDone: 0,
    damageTaken: 0,
    experienceContribution: 0,
    timeCCdEnemyHeroes: 0,
    mercCampCaptures: 0,
    regenGlobes: 0,
    timedHeroDamage: 0,
    timedSiegeDamage: 0,
    timedHealingDone: 0,
    timedDamageTaken: 0,
    timedExperience: 0,
    timedCC: 0,
  };
}

function getOrCreatePerf(map: Map<string, PerformanceAccumulator>, playerId: string): PerformanceAccumulator {
  const existing = map.get(playerId);
  if (existing) return existing;
  const created = createPerfAccumulator();
  map.set(playerId, created);
  return created;
}

function accumulatePerf(
  acc: PerformanceAccumulator,
  member: OverviewGameMemberRecord,
  gameLengthSeconds: number,
  teamTotalKills: number,
  opRank: number,
  isMvp: boolean,
  isAce: boolean,
) {
  acc.totalGames += 1;
  acc.kills += member.kills;
  acc.deaths += member.deaths;
  acc.takedowns += member.takedowns;
  acc.opRankSum += opRank;
  if (isMvp) acc.mvpCount += 1;
  if (isAce) acc.aceCount += 1;

  if (teamTotalKills > 0) {
    acc.kpSamples += 1;
    acc.kpSum += Math.min(1, member.takedowns / teamTotalKills) * 100;
  }

  acc.heroDamage += member.heroDamage;
  acc.siegeDamage += member.siegeDamage;
  acc.healingDone += member.healingDone;
  acc.damageTaken += member.damageTaken;
  acc.experienceContribution += member.experienceContribution;
  acc.timeCCdEnemyHeroes += member.timeCCdEnemyHeroes;
  acc.mercCampCaptures += member.mercCampCaptures;
  acc.regenGlobes += member.regenGlobes;

  if (gameLengthSeconds > 0) {
    acc.timedGames += 1;
    acc.totalMinutes += gameLengthSeconds / 60;
    acc.deadTimeRatioSum += Math.min(1, member.timeSpentDead / gameLengthSeconds) * 100;
    acc.timedHeroDamage += member.heroDamage;
    acc.timedSiegeDamage += member.siegeDamage;
    acc.timedHealingDone += member.healingDone;
    acc.timedDamageTaken += member.damageTaken;
    acc.timedExperience += member.experienceContribution;
    acc.timedCC += member.timeCCdEnemyHeroes;
  }
}

function finalizePerf(acc: PerformanceAccumulator): PlayerPerformanceMetrics {
  const g = acc.totalGames;
  const mins = acc.totalMinutes;
  const hasTimed = acc.timedGames > 0 && mins > 0;

  return {
    totalGames: g,
    timedGames: acc.timedGames,
    averageKills: g > 0 ? round(acc.kills / g, 1) : 0,
    averageDeaths: g > 0 ? round(acc.deaths / g, 1) : 0,
    averageTakedowns: g > 0 ? round(acc.takedowns / g, 1) : 0,
    kda: calculateKda({ games: g, takedowns: acc.takedowns, deaths: acc.deaths }),
    killParticipation: acc.kpSamples > 0 ? round(acc.kpSum / acc.kpSamples, 1) : null,
    averageOpRank: g > 0 ? round(acc.opRankSum / g, 1) : 0,
    mvpCount: acc.mvpCount,
    aceCount: acc.aceCount,
    mvpRate: g > 0 ? round((acc.mvpCount / g) * 100, 1) : 0,
    aceRate: g > 0 ? round((acc.aceCount / g) * 100, 1) : 0,
    deadTimeRatio: acc.timedGames > 0 ? round(acc.deadTimeRatioSum / acc.timedGames, 1) : null,
    averageHeroDamage: g > 0 ? Math.round(acc.heroDamage / g) : 0,
    averageSiegeDamage: g > 0 ? Math.round(acc.siegeDamage / g) : 0,
    averageHealingDone: g > 0 ? Math.round(acc.healingDone / g) : 0,
    averageDamageTaken: g > 0 ? Math.round(acc.damageTaken / g) : 0,
    averageExperienceContribution: g > 0 ? Math.round(acc.experienceContribution / g) : 0,
    averageTimeCCd: g > 0 ? round(acc.timeCCdEnemyHeroes / g, 1) : 0,
    averageMercCamps: g > 0 ? round(acc.mercCampCaptures / g, 1) : 0,
    averageRegenGlobes: g > 0 ? round(acc.regenGlobes / g, 1) : 0,
    heroDamagePerMin: hasTimed ? Math.round(acc.timedHeroDamage / mins) : null,
    siegeDamagePerMin: hasTimed ? Math.round(acc.timedSiegeDamage / mins) : null,
    healingDonePerMin: hasTimed ? Math.round(acc.timedHealingDone / mins) : null,
    damageTakenPerMin: hasTimed ? Math.round(acc.timedDamageTaken / mins) : null,
    experiencePerMin: hasTimed ? Math.round(acc.timedExperience / mins) : null,
    ccPerMin: hasTimed ? round(acc.timedCC / mins, 1) : null,
  };
}

function buildClubComparison(
  targetId: string,
  perfByPlayer: Map<string, PerformanceAccumulator>,
  minGames: number,
): PlayerClubComparison {
  const clubSum = createPerfAccumulator();
  for (const acc of perfByPlayer.values()) {
    clubSum.totalGames += acc.totalGames;
    clubSum.timedGames += acc.timedGames;
    clubSum.totalMinutes += acc.totalMinutes;
    clubSum.kpSamples += acc.kpSamples;
    clubSum.kpSum += acc.kpSum;
    clubSum.kills += acc.kills;
    clubSum.deaths += acc.deaths;
    clubSum.takedowns += acc.takedowns;
    clubSum.opRankSum += acc.opRankSum;
    clubSum.mvpCount += acc.mvpCount;
    clubSum.aceCount += acc.aceCount;
    clubSum.deadTimeRatioSum += acc.deadTimeRatioSum;
    clubSum.heroDamage += acc.heroDamage;
    clubSum.siegeDamage += acc.siegeDamage;
    clubSum.healingDone += acc.healingDone;
    clubSum.damageTaken += acc.damageTaken;
    clubSum.experienceContribution += acc.experienceContribution;
    clubSum.timeCCdEnemyHeroes += acc.timeCCdEnemyHeroes;
    clubSum.mercCampCaptures += acc.mercCampCaptures;
    clubSum.regenGlobes += acc.regenGlobes;
    clubSum.timedHeroDamage += acc.timedHeroDamage;
    clubSum.timedSiegeDamage += acc.timedSiegeDamage;
    clubSum.timedHealingDone += acc.timedHealingDone;
    clubSum.timedDamageTaken += acc.timedDamageTaken;
    clubSum.timedExperience += acc.timedExperience;
    clubSum.timedCC += acc.timedCC;
  }

  const eligibleEntries = Array.from(perfByPlayer.entries())
    .filter(([, acc]) => acc.totalGames >= minGames)
    .map(([playerId, acc]) => ({ playerId, metrics: finalizePerf(acc) }));

  const cohort =
    eligibleEntries.length >= 2
      ? eligibleEntries
      : Array.from(perfByPlayer.entries())
          .filter(([, acc]) => acc.totalGames > 0)
          .map(([playerId, acc]) => ({ playerId, metrics: finalizePerf(acc) }));

  const targetMetrics = cohort.find((item) => item.playerId === targetId)?.metrics;

  return {
    clubAverage: finalizePerf(clubSum),
    percentiles: {
      averageOpRank: computePercentile(
        targetMetrics?.averageOpRank ?? null,
        cohort.map((c) => c.metrics.averageOpRank),
        "lower",
      ),
      killParticipation: computePercentile(
        targetMetrics?.killParticipation ?? null,
        cohort.map((c) => c.metrics.killParticipation),
        "higher",
      ),
      deadTimeRatio: computePercentile(
        targetMetrics?.deadTimeRatio ?? null,
        cohort.map((c) => c.metrics.deadTimeRatio),
        "lower",
      ),
      heroDamagePerMin: computePercentile(
        targetMetrics?.heroDamagePerMin ?? null,
        cohort.map((c) => c.metrics.heroDamagePerMin),
        "higher",
      ),
      siegeDamagePerMin: computePercentile(
        targetMetrics?.siegeDamagePerMin ?? null,
        cohort.map((c) => c.metrics.siegeDamagePerMin),
        "higher",
      ),
      healingDonePerMin: computePercentile(
        targetMetrics?.healingDonePerMin ?? null,
        cohort.map((c) => c.metrics.healingDonePerMin),
        "higher",
      ),
      damageTakenPerMin: computePercentile(
        targetMetrics?.damageTakenPerMin ?? null,
        cohort.map((c) => c.metrics.damageTakenPerMin),
        "higher",
      ),
      experiencePerMin: computePercentile(
        targetMetrics?.experiencePerMin ?? null,
        cohort.map((c) => c.metrics.experiencePerMin),
        "higher",
      ),
      ccPerMin: computePercentile(
        targetMetrics?.ccPerMin ?? null,
        cohort.map((c) => c.metrics.ccPerMin),
        "higher",
      ),
    },
  };
}

/**
 * 높을수록 우수한 백분위(0~100). `direction === "lower"`면 값이 작을수록 높은 백분위를 반환한다.
 */
function computePercentile(
  targetValue: number | null,
  cohortValues: ReadonlyArray<number | null>,
  direction: "higher" | "lower",
): number | null {
  if (targetValue === null) return null;
  const valid = cohortValues.filter((v): v is number => v !== null);
  if (valid.length < 2) return null;

  let betterThan = 0;
  let equalCount = 0;
  for (const value of valid) {
    if (value === targetValue) {
      equalCount += 1;
    } else if (direction === "higher" ? targetValue > value : targetValue < value) {
      betterThan += 1;
    }
  }

  return Math.round(((betterThan + (equalCount - 1) * 0.5) / (valid.length - 1)) * 100);
}

function accumulateHero(
  map: Map<Hero, HeroAccumulator>,
  member: OverviewGameMemberRecord,
  result: GameResult,
  opRank: number,
  isMvp: boolean,
  isAce: boolean,
) {
  let acc = map.get(member.hero);
  if (!acc) {
    acc = {
      hero: member.hero,
      counts: createResultCounts(),
      roleCounts: new Map(),
      kills: 0,
      deaths: 0,
      takedowns: 0,
      opRankSum: 0,
      heroDamage: 0,
      healingDone: 0,
      damageTaken: 0,
      experienceContribution: 0,
      mvpCount: 0,
      aceCount: 0,
    };
    map.set(member.hero, acc);
  }

  updateCountsByResult(acc.counts, result);
  acc.roleCounts.set(member.position, (acc.roleCounts.get(member.position) ?? 0) + 1);
  acc.kills += member.kills;
  acc.deaths += member.deaths;
  acc.takedowns += member.takedowns;
  acc.opRankSum += opRank;
  acc.heroDamage += member.heroDamage;
  acc.healingDone += member.healingDone;
  acc.damageTaken += member.damageTaken;
  acc.experienceContribution += member.experienceContribution;
  if (isMvp) acc.mvpCount += 1;
  if (isAce) acc.aceCount += 1;
}

function finalizeHeroMasteryList(map: Map<Hero, HeroAccumulator>): PlayerHeroMasteryItem[] {
  return Array.from(map.values(), (acc) => {
    const stats = buildRoundedWinRateStats(acc.counts);
    const g = stats.totalGames;
    const primaryRole = Array.from(acc.roleCounts.entries()).toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? HeroRole.TANKER;

    return {
      hero: acc.hero,
      ...stats,
      conservativeWinRate: round(calculateConservativeWinRateScore(stats), 1),
      primaryRole,
      averageKills: g > 0 ? round(acc.kills / g, 1) : 0,
      averageDeaths: g > 0 ? round(acc.deaths / g, 1) : 0,
      averageTakedowns: g > 0 ? round(acc.takedowns / g, 1) : 0,
      kda: calculateKda({ games: g, takedowns: acc.takedowns, deaths: acc.deaths }),
      averageOpRank: g > 0 ? round(acc.opRankSum / g, 1) : 0,
      averageHeroDamage: g > 0 ? Math.round(acc.heroDamage / g) : 0,
      averageHealingDone: g > 0 ? Math.round(acc.healingDone / g) : 0,
      averageDamageTaken: g > 0 ? Math.round(acc.damageTaken / g) : 0,
      averageExperienceContribution: g > 0 ? Math.round(acc.experienceContribution / g) : 0,
      mvpCount: acc.mvpCount,
      aceCount: acc.aceCount,
    };
  }).toSorted(
    (a, b) =>
      b.totalGames - a.totalGames ||
      compareRateDesc(a.winRate, b.winRate) ||
      (HeroMap[a.hero] ?? a.hero).localeCompare(HeroMap[b.hero] ?? b.hero, "ko"),
  );
}

function buildRelationList(
  countsByPlayer: Map<string, ResultCounts>,
  playerMap: Map<string, OverviewPlayerRecord>,
  mode: "best" | "tough",
): PlayerRelationSummaryItem[] {
  const items: PlayerRelationSummaryItem[] = [];

  for (const [playerId, counts] of countsByPlayer.entries()) {
    const player = playerMap.get(playerId);
    if (!player) continue;
    const stats = buildRoundedWinRateStats(counts);
    if (stats.totalGames < MIN_RELATION_MATCHES) continue;
    if (mode === "tough" && stats.winRate !== null && stats.winRate >= 50) continue;

    items.push({
      playerId: player.id,
      playerName: player.name,
      playerNickname: player.nickname,
      totalMatches: stats.totalGames,
      wins: stats.wins,
      losses: stats.losses,
      draws: stats.draws,
      winRate: stats.winRate,
    });
  }

  return items.toSorted((a, b) => {
    if (mode === "best") {
      return (
        compareRateDesc(a.winRate, b.winRate) ||
        b.totalMatches - a.totalMatches ||
        a.playerName.localeCompare(b.playerName, "ko")
      );
    }
    return (
      compareRateAsc(a.winRate, b.winRate) ||
      b.totalMatches - a.totalMatches ||
      a.playerName.localeCompare(b.playerName, "ko")
    );
  });
}

function buildTargetBans(
  targetId: string,
  heroStats: ReadonlyArray<PlayerHeroMasteryItem>,
  opponentBansWhenPlaying: Map<string, Map<Hero, number>>,
  clubBanCountByHero: Map<Hero, number>,
  totalTargetGames: number,
  totalClubGames: number,
): PlayerTargetBanItem[] {
  const banMap = opponentBansWhenPlaying.get(targetId);
  if (!banMap || totalTargetGames === 0) return [];

  const heroStatMap = new Map(heroStats.map((h) => [h.hero, h]));
  const hasThreeGameHeroes = heroStats.some((h) => h.totalGames >= 3 && (banMap.get(h.hero) ?? 0) > 0);
  const minPlayerGames = hasThreeGameHeroes ? 3 : 2;
  const scored: Array<{ readonly score: number; readonly item: PlayerTargetBanItem }> = [];

  for (const [hero, banCount] of banMap.entries()) {
    const playerHero = heroStatMap.get(hero);
    if (!playerHero || playerHero.totalGames < minPlayerGames) continue;

    const banRate = round((banCount / totalTargetGames) * 100, 1);
    const clubBanRate = totalClubGames > 0 ? ((clubBanCountByHero.get(hero) ?? 0) / totalClubGames) * 50 : 0;
    const lift = Math.max(0, banRate - clubBanRate);
    const score = (banRate + lift * 1.5) * Math.log2(playerHero.totalGames + 1);

    scored.push({
      score,
      item: {
        hero,
        banCount,
        banRate,
        playerGames: playerHero.totalGames,
        playerWinRate: playerHero.winRate,
      },
    });
  }

  return scored
    .toSorted(
      (a, b) =>
        b.score - a.score ||
        b.item.banCount - a.item.banCount ||
        (HeroMap[a.item.hero] ?? a.item.hero).localeCompare(HeroMap[b.item.hero] ?? b.item.hero, "ko"),
    )
    .slice(0, 3)
    .map((entry) => entry.item);
}

function deriveStyleTags(input: {
  readonly targetId: string;
  readonly totalGames: number;
  readonly overallPerf: PlayerPerformanceMetrics;
  readonly clubComparison: PlayerClubComparison;
  readonly roleStats: ReadonlyArray<PlayerRoleSummary>;
  readonly heroStats: ReadonlyArray<PlayerHeroMasteryItem>;
  readonly situationStats: PlayerOverviewResponse["situationStats"];
  readonly matchWinRate: number | null;
  readonly opponentBansWhenPlaying: Map<string, Map<Hero, number>>;
  readonly heroPlaysByPlayer: Map<string, Map<Hero, number>>;
  readonly gamesPlayedByPlayer: Map<string, number>;
  readonly overallPerfByPlayer: Map<string, PerformanceAccumulator>;
}): PlayerStyleTag[] {
  const {
    targetId,
    totalGames,
    overallPerf,
    clubComparison,
    roleStats,
    heroStats,
    situationStats,
    matchWinRate,
    opponentBansWhenPlaying,
    heroPlaysByPlayer,
    gamesPlayedByPlayer,
    overallPerfByPlayer,
  } = input;

  if (totalGames < 5) return [];

  const candidates: Array<{ readonly priority: number; readonly tag: PlayerStyleTag }> = [];

  // 1. 저격밴 1순위: 상위 3개 주력 픽의 상대 피밴율 합이 동호회 상위 20%
  const targetBanRates = Array.from(gamesPlayedByPlayer.entries())
    .filter(([, games]) => games >= 5)
    .map(([playerId, games]) => {
      const plays = heroPlaysByPlayer.get(playerId) ?? new Map<Hero, number>();
      const topHeroes = Array.from(plays.entries())
        .filter(([, count]) => count >= 2)
        .toSorted((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([hero]) => hero);
      const bans = opponentBansWhenPlaying.get(playerId) ?? new Map<Hero, number>();
      const totalBans = topHeroes.reduce((sum, hero) => sum + (bans.get(hero) ?? 0), 0);
      return { playerId, rate: totalBans / games, totalBans };
    });

  const targetBanEntry = targetBanRates.find((entry) => entry.playerId === targetId);
  if (targetBanEntry && targetBanEntry.totalBans >= 3) {
    const pct = computePercentile(
      targetBanEntry.rate,
      targetBanRates.map((e) => e.rate),
      "higher",
    );
    if (pct !== null && pct >= 80) {
      candidates.push({
        priority: 95,
        tag: {
          key: "TARGET_BANNED",
          label: "저격밴 단골",
          description: "주력 영웅이 상대 팀 밴 목록에 자주 오릅니다.",
        },
      });
    }
  }

  // 2. 한타 생존왕: 데스 시간 비율 동호회 하위 20% (percentile >= 80)
  if (
    overallPerf.timedGames >= 5 &&
    clubComparison.percentiles.deadTimeRatio !== null &&
    clubComparison.percentiles.deadTimeRatio >= 80
  ) {
    candidates.push({
      priority: 85,
      tag: {
        key: "SURVIVOR",
        label: "한타 생존왕",
        description: `평균 데스 시간 비율 ${overallPerf.deadTimeRatio}%로 생존력이 뛰어납니다.`,
      },
    });
  }

  // 3. 경험치 청소기: 분당 경험치 상위 20%
  if (
    overallPerf.timedGames >= 5 &&
    clubComparison.percentiles.experiencePerMin !== null &&
    clubComparison.percentiles.experiencePerMin >= 80
  ) {
    candidates.push({
      priority: 80,
      tag: {
        key: "XP_SWEEPER",
        label: "경험치 청소기",
        description: "분당 경험치 기여가 동호회 최상위권입니다.",
      },
    });
  }

  // 4. 올라운더: 3개 이상 포지션에서 각각 3경기 이상 또는 20% 이상
  const flexibleRoles = roleStats.filter((r) => r.totalGames >= 3 || r.share >= 20);
  if (flexibleRoles.length >= 3) {
    candidates.push({
      priority: 75,
      tag: {
        key: "ALL_ROUNDER",
        label: "올라운더",
        description: `${flexibleRoles.length}개 포지션을 고르게 소화합니다.`,
      },
    });
  }

  // 5. 원챔 장인: 단일 영웅 비중 35%+ & 승률 55%+
  const topHero = heroStats[0];
  if (topHero && topHero.totalGames >= 5 && topHero.totalGames / totalGames >= 0.35 && (topHero.winRate ?? 0) >= 55) {
    candidates.push({
      priority: 72,
      tag: {
        key: "ONE_TRICK",
        label: `${HeroMap[topHero.hero] ?? topHero.hero} 장인`,
        description: `전체 경기의 ${Math.round((topHero.totalGames / totalGames) * 100)}%를 소화하며 승률 ${topHero.winRate}%를 기록했습니다.`,
      },
    });
  }

  // 6. ACE 수집가: 패배팀 1등 빈도 상위 20% (최소 2회)
  if (overallPerf.aceCount >= 2) {
    const aceRates = Array.from(overallPerfByPlayer.entries())
      .filter(([, acc]) => acc.totalGames >= 5)
      .map(([playerId, acc]) => ({ playerId, rate: acc.aceCount / acc.totalGames }));
    const targetAce = aceRates.find((entry) => entry.playerId === targetId);
    const acePct = targetAce
      ? computePercentile(
          targetAce.rate,
          aceRates.map((e) => e.rate),
          "higher",
        )
      : null;
    if (acePct !== null && acePct >= 80) {
      candidates.push({
        priority: 70,
        tag: {
          key: "ACE_COLLECTOR",
          label: "ACE 수집가",
          description: `패배 경기에서도 ${overallPerf.aceCount}회 팀 내 최고 활약을 기록했습니다.`,
        },
      });
    }
  }

  // 7. 팀장 버프
  if (
    situationStats.leader.totalGames >= 3 &&
    (situationStats.leader.winRate ?? 0) >= (matchWinRate ?? NEUTRAL_WIN_RATE) + 10
  ) {
    candidates.push({
      priority: 65,
      tag: {
        key: "LEADER_BUFF",
        label: "팀장 버프",
        description: `팀장을 맡았을 때 승률 ${situationStats.leader.winRate}%로 특히 강합니다.`,
      },
    });
  }

  // 8. 점심/저녁 특화
  if (situationStats.lunch.totalGames >= 3 && situationStats.dinner.totalGames >= 3) {
    const diff =
      (situationStats.lunch.winRate ?? NEUTRAL_WIN_RATE) - (situationStats.dinner.winRate ?? NEUTRAL_WIN_RATE);
    if (diff >= 15) {
      candidates.push({
        priority: 60,
        tag: {
          key: "LUNCH_SPECIALIST",
          label: "점심 내전 강자",
          description: `점심 내전 승률 ${situationStats.lunch.winRate}%로 점심 경기에 강합니다.`,
        },
      });
    } else if (diff <= -15) {
      candidates.push({
        priority: 60,
        tag: {
          key: "DINNER_SPECIALIST",
          label: "저녁 내전 강자",
          description: `저녁 내전 승률 ${situationStats.dinner.winRate}%로 저녁 경기에 강합니다.`,
        },
      });
    }
  }

  return candidates
    .toSorted((a, b) => b.priority - a.priority)
    .slice(0, 3)
    .map((entry) => entry.tag);
}

function buildRoundedWinRateStats(counts: ResultCounts): WinRateStats {
  const stats = buildWinRateStatsFromCounts(counts);
  return {
    ...stats,
    winRate: stats.winRate === null ? null : round(stats.winRate, 1),
  };
}

function normalizeToken(value: string): string {
  return value.replace(/[^a-z0-9]/gi, "").toLowerCase();
}
