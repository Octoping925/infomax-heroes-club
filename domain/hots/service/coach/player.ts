import { round } from "es-toolkit";
import { buildPlayedAtYearFilter } from "@/app/api/stats/utils/query";
import {
  buildWinRateStatsFromCounts,
  calculateKda,
  compareRateDesc,
  createResultCounts,
  createResultStreak,
  updateCountsByResult,
  updateStreakByResult,
} from "@/domain/hots/service/record-stats";
import { HERO_CATALOG } from "@/domain/hots/constants";
import { type GameMap, type GameResult, type Hero, HeroRole, type MatchType } from "@/domain/hots/models";
import type { PrismaClient } from "@/generated/prisma/client";
import { getHeroNameKo, getMapNameKo, getRoleNameKo, requireMapParam, resolvePlayerByNickname } from "./resolvers";
import type {
  CoachPlayerHeroDetail,
  CoachPlayerMapRecord,
  CoachPlayerProfileResponse,
  CoachPlayerRecentGame,
  CoachPlayerTargetBanDetail,
} from "./types";

const ROLE_ORDER: ReadonlyArray<HeroRole> = Object.values(HeroRole);
const RECENT_FORM_SAMPLE = 8;
const MAX_TARGET_BANS = 8;

type HeroDetailAcc = {
  hero: Hero;
  role: HeroRole;
  counts: ReturnType<typeof createResultCounts>;
  kills: number;
  deaths: number;
  takedowns: number;
  dpm: number;
  heroDamage: number;
  siegeDamage: number;
  healingDone: number;
  exp: number;
  lastPlayedAt: Date | null;
};

export interface CoachPlayerProfileInput {
  readonly nickname: string;
  readonly map?: string | null;
  readonly year?: number;
  readonly recentLimit?: number;
}

export async function getCoachPlayerProfile(
  prisma: PrismaClient,
  input: CoachPlayerProfileInput,
): Promise<CoachPlayerProfileResponse> {
  const player = await resolvePlayerByNickname(prisma, input.nickname);
  const selectedMap = input.map ? requireMapParam(input.map) : null;
  const playedAt = buildPlayedAtYearFilter(input.year);
  const recentLimit = Math.min(Math.max(input.recentLimit ?? 10, 1), 30);

  const [rows, opposingBans] = await Promise.all([
    prisma.gameTeamMember.findMany({
      where: {
        playerId: player.id,
        ...(playedAt ? { gameTeam: { game: { match: { playedAt } } } } : {}),
      },
      select: {
        hero: true,
        position: true,
        kills: true,
        deaths: true,
        takedowns: true,
        dpm: true,
        heroDamage: true,
        siegeDamage: true,
        healingDone: true,
        experienceContribution: true,
        draftOrder: true,
        gameTeam: {
          select: {
            result: true,
            game: {
              select: {
                map: true,
                gameNumber: true,
                match: {
                  select: {
                    type: true,
                    playedAt: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: [
        { gameTeam: { game: { match: { playedAt: "desc" } } } },
        { gameTeam: { game: { gameNumber: "desc" } } },
      ],
    }),
    prisma.gameTeamBan.findMany({
      where: {
        gameTeam: {
          game: {
            ...(playedAt ? { match: { playedAt } } : {}),
            teams: {
              some: {
                members: {
                  some: {
                    playerId: player.id,
                  },
                },
              },
            },
          },
        },
      },
      select: {
        hero: true,
        gameTeam: {
          select: {
            teamNumber: true,
            game: {
              select: {
                map: true,
                teams: {
                  select: {
                    teamNumber: true,
                    members: {
                      where: { playerId: player.id },
                      select: { playerId: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  const overallCounts = createResultCounts();
  const recentCounts = createResultCounts();
  const roleCountsMap = new Map<HeroRole, ReturnType<typeof createResultCounts>>();
  const heroAccMap = new Map<Hero, HeroDetailAcc>();
  const mapAccMap = new Map<
    GameMap,
    {
      counts: ReturnType<typeof createResultCounts>;
      heroes: Map<Hero, HeroDetailAcc>;
    }
  >();

  for (const row of rows) {
    const result = row.gameTeam.result as GameResult;
    const hero = row.hero as Hero;
    const position = row.position as HeroRole;
    const map = row.gameTeam.game.map as GameMap;
    const gameDate = row.gameTeam.game.match.playedAt;

    updateCountsByResult(overallCounts, result);

    const roleCounts = roleCountsMap.get(position) ?? createResultCounts();
    updateCountsByResult(roleCounts, result);
    roleCountsMap.set(position, roleCounts);

    accumulateHero(heroAccMap, hero, position, row, result, gameDate);

    const mapAcc = mapAccMap.get(map) ?? {
      counts: createResultCounts(),
      heroes: new Map<Hero, HeroDetailAcc>(),
    };
    updateCountsByResult(mapAcc.counts, result);
    accumulateHero(mapAcc.heroes, hero, position, row, result, gameDate);
    mapAccMap.set(map, mapAcc);
  }

  const recentSlice = rows.slice(0, RECENT_FORM_SAMPLE);
  for (const row of recentSlice) {
    updateCountsByResult(recentCounts, row.gameTeam.result as GameResult);
  }

  const streak = createResultStreak();
  for (const row of [...rows].reverse()) {
    updateStreakByResult(streak, row.gameTeam.result as GameResult);
  }

  const overall = buildWinRateStatsFromCounts(overallCounts);
  const recentStats = buildWinRateStatsFromCounts(recentCounts);

  const roleBreakdown = ROLE_ORDER.map((role) => {
    const counts = roleCountsMap.get(role) ?? createResultCounts();
    const stats = buildWinRateStatsFromCounts(counts);
    return {
      role,
      roleNameKo: getRoleNameKo(role),
      shareRate: overall.totalGames > 0 ? round((stats.totalGames / overall.totalGames) * 100, 1) : 0,
      ...stats,
    };
  });

  const primaryRole =
    roleBreakdown
      .filter((item) => item.totalGames > 0)
      .toSorted((left, right) => right.totalGames - left.totalGames || compareRateDesc(left.winRate, right.winRate))[0]
      ?.role ?? null;

  const heroPool = Array.from(heroAccMap.values(), toHeroDetail).toSorted(
    (left, right) => right.totalGames - left.totalGames || compareRateDesc(left.winRate, right.winRate),
  );

  const mapBreakdown: CoachPlayerMapRecord[] = Array.from(mapAccMap.entries(), ([map, acc]) => {
    const stats = buildWinRateStatsFromCounts(acc.counts);
    const topHeroes = Array.from(acc.heroes.values(), (heroAcc) => {
      const heroStats = buildWinRateStatsFromCounts(heroAcc.counts);
      return {
        hero: heroAcc.hero,
        heroNameKo: getHeroNameKo(heroAcc.hero),
        games: heroStats.totalGames,
        wins: heroStats.wins,
        winRate: heroStats.winRate,
      };
    })
      .toSorted((left, right) => right.games - left.games || compareRateDesc(left.winRate, right.winRate))
      .slice(0, 3);

    return {
      map,
      mapNameKo: getMapNameKo(map),
      topHeroes,
      ...stats,
    };
  }).toSorted((left, right) => right.totalGames - left.totalGames || compareRateDesc(left.winRate, right.winRate));

  const selectedMapFocus = selectedMap
    ? (() => {
        const acc = mapAccMap.get(selectedMap);
        return {
          map: selectedMap,
          mapNameKo: getMapNameKo(selectedMap),
          overallOnMap: acc
            ? buildWinRateStatsFromCounts(acc.counts)
            : buildWinRateStatsFromCounts(createResultCounts()),
          heroesOnMap: acc
            ? Array.from(acc.heroes.values(), toHeroDetail).toSorted(
                (left, right) => right.totalGames - left.totalGames || compareRateDesc(left.winRate, right.winRate),
              )
            : [],
        };
      })()
    : null;

  const heroStatByHero = new Map(heroPool.map((item) => [item.hero, item]));
  const banCountsByHero = new Map<Hero, { totalBans: number; mapBans: number }>();

  for (const ban of opposingBans) {
    const hero = ban.hero as Hero;
    if (!heroStatByHero.has(hero)) continue;

    const playerTeam = ban.gameTeam.game.teams.find((team) => team.members.length > 0);
    if (!playerTeam || playerTeam.teamNumber === ban.gameTeam.teamNumber) continue;

    const current = banCountsByHero.get(hero) ?? { totalBans: 0, mapBans: 0 };
    current.totalBans += 1;
    if (selectedMap && ban.gameTeam.game.map === selectedMap) {
      current.mapBans += 1;
    }
    banCountsByHero.set(hero, current);
  }

  const targetBansReceived: CoachPlayerTargetBanDetail[] = Array.from(banCountsByHero.entries(), ([hero, counts]) => {
    const stat = heroStatByHero.get(hero)!;
    return {
      hero,
      heroNameKo: getHeroNameKo(hero),
      totalBans: counts.totalBans,
      mapBans: selectedMap ? counts.mapBans : null,
      playerGamesOnHero: stat.totalGames,
      playerWinRateOnHero: stat.winRate,
    };
  })
    .toSorted(
      (left, right) =>
        (right.mapBans ?? 0) - (left.mapBans ?? 0) ||
        right.totalBans - left.totalBans ||
        right.playerGamesOnHero - left.playerGamesOnHero,
    )
    .slice(0, MAX_TARGET_BANS);

  const recentGames: CoachPlayerRecentGame[] = rows.slice(0, recentLimit).map((row) => ({
    playedAt: row.gameTeam.game.match.playedAt.toISOString(),
    matchType: row.gameTeam.game.match.type as MatchType,
    map: row.gameTeam.game.map as GameMap,
    mapNameKo: getMapNameKo(row.gameTeam.game.map as GameMap),
    hero: row.hero as Hero,
    heroNameKo: getHeroNameKo(row.hero as Hero),
    role: row.position as HeroRole,
    result: row.gameTeam.result as GameResult,
    kills: row.kills,
    deaths: row.deaths,
    takedowns: row.takedowns,
    dpm: row.dpm,
    draftOrder: row.draftOrder,
  }));

  return {
    generatedAt: new Date().toISOString(),
    year: input.year ?? null,
    nickname: player.nickname,
    active: player.withdrawnAt === null,
    overall,
    recentForm: {
      ...recentStats,
      sampleSize: recentSlice.length,
      streakResult: streak.result,
      streakCount: streak.count,
    },
    primaryRole,
    primaryRoleNameKo: primaryRole ? getRoleNameKo(primaryRole) : null,
    roleBreakdown,
    heroPool,
    mapBreakdown,
    selectedMapFocus,
    targetBansReceived,
    recentGames,
  };
}

function accumulateHero(
  target: Map<Hero, HeroDetailAcc>,
  hero: Hero,
  position: HeroRole,
  row: {
    readonly kills: number;
    readonly deaths: number;
    readonly takedowns: number;
    readonly dpm: number;
    readonly heroDamage: number;
    readonly siegeDamage: number;
    readonly healingDone: number;
    readonly experienceContribution: number;
  },
  result: GameResult,
  playedAt: Date,
) {
  const acc = target.get(hero) ?? {
    hero,
    role: HERO_CATALOG[hero]?.role ?? position,
    counts: createResultCounts(),
    kills: 0,
    deaths: 0,
    takedowns: 0,
    dpm: 0,
    heroDamage: 0,
    siegeDamage: 0,
    healingDone: 0,
    exp: 0,
    lastPlayedAt: null,
  };

  updateCountsByResult(acc.counts, result);
  acc.kills += row.kills;
  acc.deaths += row.deaths;
  acc.takedowns += row.takedowns;
  acc.dpm += row.dpm;
  acc.heroDamage += row.heroDamage;
  acc.siegeDamage += row.siegeDamage;
  acc.healingDone += row.healingDone;
  acc.exp += row.experienceContribution;
  if (!acc.lastPlayedAt || playedAt > acc.lastPlayedAt) {
    acc.lastPlayedAt = playedAt;
  }

  target.set(hero, acc);
}

function toHeroDetail(acc: HeroDetailAcc): CoachPlayerHeroDetail {
  const stats = buildWinRateStatsFromCounts(acc.counts);
  const games = stats.totalGames;

  return {
    hero: acc.hero,
    heroNameKo: getHeroNameKo(acc.hero),
    role: acc.role,
    roleNameKo: getRoleNameKo(acc.role),
    avgKda: calculateKda({ games, takedowns: acc.takedowns, deaths: acc.deaths }),
    avgDeaths: games > 0 ? round(acc.deaths / games, 1) : 0,
    avgDpm: games > 0 ? round(acc.dpm / games, 1) : 0,
    avgHeroDamage: games > 0 ? round(acc.heroDamage / games, 0) : 0,
    avgSiegeDamage: games > 0 ? round(acc.siegeDamage / games, 0) : 0,
    avgHealingDone: games > 0 ? round(acc.healingDone / games, 0) : 0,
    avgExp: games > 0 ? round(acc.exp / games, 0) : 0,
    lastPlayedAt: acc.lastPlayedAt?.toISOString() ?? null,
    ...stats,
  };
}
