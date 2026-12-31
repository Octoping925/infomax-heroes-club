import type {
  PerformanceLeaderboardResponse,
  PlayerPerformanceMetrics,
  PlayerPerformanceRankingItem,
} from "@/app/api/stats/types";
import { buildPlayedAtYearFilter, parseYearParam, STATS_CACHE_HEADERS } from "@/app/api/stats/utils/query";
import {
  buildWinRateStatsFromCounts,
  calculateKda,
  createResultCounts,
  type ResultCounts,
  updateCountsByResult,
} from "@/domain/hots/service/record-stats";
import { prisma } from "@/config/prisma";
import { GameResult, type Hero, HeroRole } from "@/domain/hots/models";
import { calculatePlayerRankings } from "@/domain/hots/service/match/score";
import { round } from "es-toolkit";
import { NextResponse } from "next/server";
import { fetchPlayerMap } from "../../utils/player";

type PerfAccumulator = {
  totalGames: number;
  timedGames: number;
  totalMinutes: number;
  kills: number;
  deaths: number;
  takedowns: number;
  opRankSum: number;
  mvpCount: number;
  aceCount: number;
  kpSum: number;
  kpGames: number;
  deadTimeRatioSum: number;
  deadTimeGames: number;
  heroDamage: number;
  siegeDamage: number;
  healingDone: number;
  damageTaken: number;
  experienceContribution: number;
  timeCCd: number;
  mercCamps: number;
  regenGlobes: number;
  timedHeroDamage: number;
  timedSiegeDamage: number;
  timedHealingDone: number;
  timedDamageTaken: number;
  timedExperience: number;
  timedCC: number;
};

type PlayerPerfEntry = {
  readonly playerId: string;
  readonly playerName: string;
  readonly playerNickname: string;
  readonly perf: PerfAccumulator;
  readonly counts: ResultCounts;
  readonly roleCounts: Map<HeroRole, number>;
  readonly heroCounts: Map<Hero, number>;
};

const VALID_ROLES = new Set<string>(Object.values(HeroRole));

/**
 * 부문별 퍼포먼스 리더보드 조회 (게임 단위, 역할군 필터 지원)
 * GET /api/stats/rankings/avg-stats?year=...&role=...
 */
export async function GET(request: Request): Promise<NextResponse<PerformanceLeaderboardResponse>> {
  const { searchParams } = new URL(request.url);
  const year = parseYearParam(searchParams.get("year"));
  const rawRole = searchParams.get("role");
  const roleFilter = rawRole && VALID_ROLES.has(rawRole) ? (rawRole as HeroRole) : undefined;
  const playedAt = buildPlayedAtYearFilter(year);

  const [playerMap, games] = await Promise.all([
    fetchPlayerMap(),
    prisma.game.findMany({
      where: playedAt ? { match: { playedAt } } : undefined,
      select: {
        gameLength: true,
        teams: {
          select: {
            result: true,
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
                mercCampCaptures: true,
                watchTowerCaptures: true,
                regenGlobes: true,
              },
            },
          },
        },
      },
    }),
  ]);

  const playerEntries = new Map<string, PlayerPerfEntry>();
  const clubPerf = createPerfAccumulator();

  for (const game of games) {
    const allMembers = game.teams.flatMap((team) => team.members);
    if (allMembers.length === 0) continue;

    const rankedPlayers = calculatePlayerRankings(
      allMembers.map((m) => ({
        id: m.id,
        position: m.position as HeroRole,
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

    for (const team of game.teams) {
      const teamTotalKills = team.members.reduce((sum, m) => sum + m.kills, 0);
      const teamMinRank =
        team.members.length > 0 ? Math.min(...team.members.map((m) => rankByMemberId.get(m.id) ?? 10)) : 10;

      for (const member of team.members) {
        const player = playerMap.get(member.playerId);
        if (!player) continue;

        const memberRole = member.position as HeroRole;
        if (roleFilter && memberRole !== roleFilter) continue;

        const opRank = rankByMemberId.get(member.id) ?? allMembers.length;
        const isBestOnTeam = opRank === teamMinRank;
        const isMvp = isBestOnTeam && team.result === GameResult.WIN;
        const isAce = isBestOnTeam && team.result === GameResult.LOSE;

        const entry =
          playerEntries.get(member.playerId) ?? createPlayerEntry(member.playerId, player.name, player.nickname);

        accumulatePerf(entry.perf, member, game.gameLength, teamTotalKills, opRank, isMvp, isAce);
        accumulatePerf(clubPerf, member, game.gameLength, teamTotalKills, opRank, isMvp, isAce);
        updateCountsByResult(entry.counts, team.result as GameResult);
        entry.roleCounts.set(memberRole, (entry.roleCounts.get(memberRole) ?? 0) + 1);
        entry.heroCounts.set(member.hero as Hero, (entry.heroCounts.get(member.hero as Hero) ?? 0) + 1);

        playerEntries.set(member.playerId, entry);
      }
    }
  }

  const players: PlayerPerformanceRankingItem[] = Array.from(playerEntries.values(), (entry) => {
    const metrics = finalizePerfMetrics(entry.perf);
    const winStats = buildWinRateStatsFromCounts(entry.counts);
    return {
      playerId: entry.playerId,
      playerName: entry.playerName,
      playerNickname: entry.playerNickname,
      winRate: winStats.winRate,
      primaryRole: resolveTopKey(entry.roleCounts),
      signatureHero: resolveTopKey(entry.heroCounts),
      ...metrics,
    };
  });

  const response: PerformanceLeaderboardResponse = {
    players,
    clubAverage: finalizePerfMetrics(clubPerf),
  };

  return NextResponse.json(response, { headers: STATS_CACHE_HEADERS });
}

function createPerfAccumulator(): PerfAccumulator {
  return {
    totalGames: 0,
    timedGames: 0,
    totalMinutes: 0,
    kills: 0,
    deaths: 0,
    takedowns: 0,
    opRankSum: 0,
    mvpCount: 0,
    aceCount: 0,
    kpSum: 0,
    kpGames: 0,
    deadTimeRatioSum: 0,
    deadTimeGames: 0,
    heroDamage: 0,
    siegeDamage: 0,
    healingDone: 0,
    damageTaken: 0,
    experienceContribution: 0,
    timeCCd: 0,
    mercCamps: 0,
    regenGlobes: 0,
    timedHeroDamage: 0,
    timedSiegeDamage: 0,
    timedHealingDone: 0,
    timedDamageTaken: 0,
    timedExperience: 0,
    timedCC: 0,
  };
}

function createPlayerEntry(playerId: string, playerName: string, playerNickname: string): PlayerPerfEntry {
  return {
    playerId,
    playerName,
    playerNickname,
    perf: createPerfAccumulator(),
    counts: createResultCounts(),
    roleCounts: new Map(),
    heroCounts: new Map(),
  };
}

function accumulatePerf(
  acc: PerfAccumulator,
  member: {
    readonly kills: number;
    readonly deaths: number;
    readonly takedowns: number;
    readonly heroDamage: number;
    readonly siegeDamage: number;
    readonly healingDone: number;
    readonly damageTaken: number;
    readonly experienceContribution: number;
    readonly timeSpentDead: number;
    readonly timeCCdEnemyHeroes: number;
    readonly mercCampCaptures: number;
    readonly regenGlobes: number;
  },
  gameLength: number,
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
    acc.kpSum += Math.min(100, (member.takedowns / teamTotalKills) * 100);
    acc.kpGames += 1;
  }

  acc.heroDamage += member.heroDamage;
  acc.siegeDamage += member.siegeDamage;
  acc.healingDone += member.healingDone;
  acc.damageTaken += member.damageTaken;
  acc.experienceContribution += member.experienceContribution;
  acc.timeCCd += member.timeCCdEnemyHeroes;
  acc.mercCamps += member.mercCampCaptures;
  acc.regenGlobes += member.regenGlobes;

  if (gameLength > 0) {
    acc.timedGames += 1;
    acc.totalMinutes += gameLength / 60;
    acc.deadTimeRatioSum += Math.min(100, (member.timeSpentDead / gameLength) * 100);
    acc.deadTimeGames += 1;
    acc.timedHeroDamage += member.heroDamage;
    acc.timedSiegeDamage += member.siegeDamage;
    acc.timedHealingDone += member.healingDone;
    acc.timedDamageTaken += member.damageTaken;
    acc.timedExperience += member.experienceContribution;
    acc.timedCC += member.timeCCdEnemyHeroes;
  }
}

function finalizePerfMetrics(acc: PerfAccumulator): PlayerPerformanceMetrics {
  const games = acc.totalGames;
  const avg = (total: number, digits = 1) => (games > 0 ? round(total / games, digits) : 0);
  const perMin = (total: number, digits = 0) => (acc.totalMinutes > 0 ? round(total / acc.totalMinutes, digits) : null);

  return {
    totalGames: games,
    timedGames: acc.timedGames,
    averageKills: avg(acc.kills, 2),
    averageDeaths: avg(acc.deaths, 2),
    averageTakedowns: avg(acc.takedowns, 2),
    kda: calculateKda({ games, takedowns: acc.takedowns, deaths: acc.deaths }),
    killParticipation: acc.kpGames > 0 ? round(acc.kpSum / acc.kpGames, 1) : null,
    averageOpRank: games > 0 ? round(acc.opRankSum / games, 2) : 0,
    mvpCount: acc.mvpCount,
    aceCount: acc.aceCount,
    mvpRate: games > 0 ? round((acc.mvpCount / games) * 100, 1) : 0,
    aceRate: games > 0 ? round((acc.aceCount / games) * 100, 1) : 0,
    deadTimeRatio: acc.deadTimeGames > 0 ? round(acc.deadTimeRatioSum / acc.deadTimeGames, 1) : null,
    averageHeroDamage: avg(acc.heroDamage, 0),
    averageSiegeDamage: avg(acc.siegeDamage, 0),
    averageHealingDone: avg(acc.healingDone, 0),
    averageDamageTaken: avg(acc.damageTaken, 0),
    averageExperienceContribution: avg(acc.experienceContribution, 0),
    averageTimeCCd: avg(acc.timeCCd, 1),
    averageMercCamps: avg(acc.mercCamps, 2),
    averageRegenGlobes: avg(acc.regenGlobes, 1),
    heroDamagePerMin: perMin(acc.timedHeroDamage, 0),
    siegeDamagePerMin: perMin(acc.timedSiegeDamage, 0),
    healingDonePerMin: perMin(acc.timedHealingDone, 0),
    damageTakenPerMin: perMin(acc.timedDamageTaken, 0),
    experiencePerMin: perMin(acc.timedExperience, 0),
    ccPerMin: perMin(acc.timedCC, 2),
  };
}

function resolveTopKey<T>(map: Map<T, number>): T | null {
  let bestKey: T | null = null;
  let bestCount = 0;
  for (const [key, count] of map.entries()) {
    if (count > bestCount) {
      bestKey = key;
      bestCount = count;
    }
  }
  return bestKey;
}
