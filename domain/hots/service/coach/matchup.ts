import { round, uniq } from "es-toolkit";
import type { StrategyHeroRecommendation, StrategyTeamReport } from "@/app/admin/strategy/types";
import {
  buildWinRateStatsFromCounts,
  compareRateDesc,
  createResultCounts,
  updateCountsByResult,
} from "@/domain/hots/service/record-stats";
import { HERO_CATALOG } from "@/domain/hots/constants";
import type { GameMap, GameResult, Hero, HeroRole } from "@/domain/hots/models";
import { buildStrategyReport, StrategyReportError } from "@/domain/hots/service/strategy-report";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  CoachApiError,
  getHeroNameKo,
  getHeroRole,
  getMapNameKo,
  getRoleNameKo,
  requireMapParam,
  resolvePlayersByNicknames,
} from "./resolvers";
import type {
  CoachHeroRecommendation,
  CoachHeroStatSummary,
  CoachMapFeedbackSnippet,
  CoachMatchupBriefResponse,
  CoachMatchupRequest,
  CoachMatchupTeamBrief,
  CoachPlayerMapHeroPool,
  CoachPlayerTargetBanSummary,
} from "./types";

const MAX_MAP_FEEDBACK_SNIPPETS = 3;
const MAX_MAP_HERO_POOL_ITEMS = 6;
const MAX_TARGET_BAN_ITEMS = 5;

export async function getCoachMatchupBrief(
  prisma: PrismaClient,
  input: CoachMatchupRequest,
): Promise<CoachMatchupBriefResponse> {
  if (input.allyNicknames.length === 0) {
    throw new CoachApiError("우리 팀(ally) 닉네임을 1명 이상 입력해주세요.", 400);
  }
  if (input.enemyNicknames.length === 0) {
    throw new CoachApiError("상대 팀(enemy) 닉네임을 1명 이상 입력해주세요.", 400);
  }
  if (input.maps.length === 0) {
    throw new CoachApiError("분석할 맵(maps)을 1개 이상 입력해주세요.", 400);
  }

  const selectedMaps = uniq(input.maps.map((raw) => requireMapParam(raw)));
  const resolvedPlayers = await resolvePlayersByNicknames(prisma, [...input.allyNicknames, ...input.enemyNicknames]);

  const allyCanonical = input.allyNicknames.map((raw) => resolvedPlayers.get(raw.trim())!.nickname);
  const enemyCanonical = input.enemyNicknames.map((raw) => resolvedPlayers.get(raw.trim())!.nickname);

  let strategyReport: Awaited<ReturnType<typeof buildStrategyReport>>;
  try {
    strategyReport = await buildStrategyReport(prisma, {
      allyNicknames: allyCanonical,
      enemyNicknames: enemyCanonical,
      selectedMaps,
    });
  } catch (err) {
    if (err instanceof StrategyReportError) {
      throw new CoachApiError(err.message, err.status);
    }
    throw err;
  }

  const allPlayerIds = uniq([
    ...strategyReport.allyTeam.roster.map((player) => player.playerId),
    ...strategyReport.enemyTeam.roster.map((player) => player.playerId),
  ]);

  const [selectedMapRows, scrimBans, recentFeedbackGames] = await Promise.all([
    prisma.gameTeamMember.findMany({
      where: {
        playerId: { in: allPlayerIds },
        gameTeam: {
          game: {
            map: { in: selectedMaps },
          },
        },
      },
      select: {
        playerId: true,
        hero: true,
        position: true,
        heroDamage: true,
        dpm: true,
        gameTeam: {
          select: {
            result: true,
            game: {
              select: {
                map: true,
                match: {
                  select: {
                    playedAt: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: [{ gameTeam: { game: { match: { playedAt: "desc" } } } }],
    }),
    prisma.gameTeamBan.findMany({
      where: {
        gameTeam: {
          game: {
            teams: {
              some: {
                members: {
                  some: {
                    playerId: { in: allPlayerIds },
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
                      select: {
                        playerId: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.game.findMany({
      where: {
        map: { in: selectedMaps },
        OR: [{ draftFeedback: { not: null } }, { feedback: { not: null } }],
      },
      orderBy: [{ match: { playedAt: "desc" } }, { gameNumber: "desc" }],
      take: selectedMaps.length * MAX_MAP_FEEDBACK_SNIPPETS * 3,
      select: {
        map: true,
        gameNumber: true,
        winnerTeamNumber: true,
        draftFeedback: true,
        feedback: true,
        match: {
          select: {
            playedAt: true,
          },
        },
        teams: {
          orderBy: { teamNumber: "asc" },
          select: {
            teamNumber: true,
            result: true,
            bans: {
              orderBy: { banOrder: "asc" },
              select: {
                hero: true,
              },
            },
            members: {
              select: {
                hero: true,
                position: true,
                player: {
                  select: {
                    nickname: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  const mapPoolsByPlayer = buildMapPoolsByPlayer(selectedMapRows, selectedMaps);
  const playerHeroHistoryByPlayer = buildPlayedHeroSetByPlayer(strategyReport);
  const targetBansByPlayer = buildTargetBansByPlayer(
    scrimBans,
    new Set(allPlayerIds),
    new Set(selectedMaps),
    playerHeroHistoryByPlayer,
  );
  const feedbacksByMap = buildFeedbacksByMap(recentFeedbackGames);

  return {
    generatedAt: strategyReport.generatedAt,
    metaPatch: strategyReport.metaPatch,
    allyTeam: toCoachTeamBrief(strategyReport.allyTeam, mapPoolsByPlayer, targetBansByPlayer),
    enemyTeam: toCoachTeamBrief(strategyReport.enemyTeam, mapPoolsByPlayer, targetBansByPlayer),
    matchup: {
      selectedMaps: selectedMaps.map((map) => ({ map, mapNameKo: getMapNameKo(map) })),
      enteredRosterStats: strategyReport.matchup.enteredRosterStats,
      selectedMapPlans: strategyReport.matchup.selectedMapPlans.map((plan) => ({
        map: plan.map,
        mapNameKo: getMapNameKo(plan.map),
        allyAverageWinRate: plan.allyAverageWinRate,
        enemyAverageWinRate: plan.enemyAverageWinRate,
        edge: plan.edge,
        advantage: plan.advantage,
        metaSource: plan.metaSource,
        allyStandouts: plan.allyStandouts,
        enemyStandouts: plan.enemyStandouts,
        recommendedBans: plan.recommendedBans.map(toCoachRecommendation),
        recommendedPicks: plan.recommendedPicks.map(toCoachRecommendation),
        recentMapFeedbacks: feedbacksByMap.get(plan.map) ?? [],
        summaryLines: plan.summaryLines,
      })),
      playerMatchups: strategyReport.matchup.playerMatchups,
      summaryLines: strategyReport.matchup.summaryLines,
    },
  };
}

function toCoachTeamBrief(
  team: StrategyTeamReport,
  mapPoolsByPlayer: ReadonlyMap<string, ReadonlyArray<CoachPlayerMapHeroPool>>,
  targetBansByPlayer: ReadonlyMap<string, ReadonlyArray<CoachPlayerTargetBanSummary>>,
): CoachMatchupTeamBrief {
  return {
    side: team.side,
    roster: team.roster.map((player) => ({
      nickname: player.playerNickname,
      overallStats: player.overallStats,
      recentStats: player.recentStats,
      primaryRole: player.primaryRole,
      primaryRoleNameKo: player.primaryRole ? getRoleNameKo(player.primaryRole) : null,
      roleStats: player.roleStats.map((item) => ({
        role: item.role,
        roleNameKo: getRoleNameKo(item.role),
        games: item.games,
        rate: item.rate,
      })),
      signatureHeroes: player.signatureHeroes.map((heroStat) => ({
        ...heroStat,
        heroNameKo: getHeroNameKo(heroStat.hero),
        roleNameKo: getRoleNameKo(heroStat.role),
      })),
      selectedMapPools: mapPoolsByPlayer.get(player.playerId) ?? [],
      targetBansReceived: targetBansByPlayer.get(player.playerId) ?? [],
    })),
    averageOverallWinRate: team.averageOverallWinRate,
    averageRecentWinRate: team.averageRecentWinRate,
    roleCoverage: team.roleCoverage.map((item) => ({
      role: item.role,
      roleNameKo: getRoleNameKo(item.role),
      playerCount: item.playerCount,
      specialists: item.specialists,
    })),
    missingRoles: team.roleCoverage.filter((item) => item.playerCount === 0).map((item) => item.role),
    preferredMaps: team.preferredMaps.map((item) => ({
      ...item,
      mapNameKo: getMapNameKo(item.map),
    })),
    weakMaps: team.weakMaps.map((item) => ({
      ...item,
      mapNameKo: getMapNameKo(item.map),
    })),
    synergyPairs: team.synergyPairs,
    summaryLines: team.summaryLines,
  };
}

function toCoachRecommendation(item: StrategyHeroRecommendation): CoachHeroRecommendation {
  const role = getHeroRole(item.hero);
  return {
    hero: item.hero,
    heroNameKo: getHeroNameKo(item.hero),
    role,
    roleNameKo: getRoleNameKo(role),
    playerNicknames: item.playerNicknames,
    samplePlayers: item.samplePlayers,
    totalGames: item.totalGames,
    averageWinRate: item.averageWinRate,
    source: item.source,
    scrimBanCount: item.scrimBanCount,
    scrimMapBanCount: item.scrimMapBanCount,
    metaTier: item.metaTier,
    metaWinRate: item.metaWinRate,
    metaBanRate: item.metaBanRate,
    reason: item.reason,
  };
}

function buildMapPoolsByPlayer(
  rows: ReadonlyArray<{
    readonly playerId: string;
    readonly hero: Hero;
    readonly position: HeroRole;
    readonly heroDamage: number;
    readonly dpm: number;
    readonly gameTeam: {
      readonly result: GameResult;
      readonly game: {
        readonly map: GameMap;
        readonly match: {
          readonly playedAt: Date;
        };
      };
    };
  }>,
  selectedMaps: ReadonlyArray<GameMap>,
): Map<string, CoachPlayerMapHeroPool[]> {
  type HeroAcc = {
    hero: Hero;
    role: HeroRole;
    counts: ReturnType<typeof createResultCounts>;
    totalHeroDamage: number;
    totalDpm: number;
    lastPlayedAt: Date | null;
  };

  const byPlayerMap = new Map<
    string,
    Map<GameMap, { counts: ReturnType<typeof createResultCounts>; heroes: Map<Hero, HeroAcc> }>
  >();

  for (const row of rows) {
    const map = row.gameTeam.game.map;
    const perPlayer = byPlayerMap.get(row.playerId) ?? new Map();
    const perMap = perPlayer.get(map) ?? {
      counts: createResultCounts(),
      heroes: new Map<Hero, HeroAcc>(),
    };

    updateCountsByResult(perMap.counts, row.gameTeam.result);

    const heroAcc = perMap.heroes.get(row.hero) ?? {
      hero: row.hero,
      role: HERO_CATALOG[row.hero]?.role ?? row.position,
      counts: createResultCounts(),
      totalHeroDamage: 0,
      totalDpm: 0,
      lastPlayedAt: null,
    };
    updateCountsByResult(heroAcc.counts, row.gameTeam.result);
    heroAcc.totalHeroDamage += row.heroDamage;
    heroAcc.totalDpm += row.dpm;
    if (!heroAcc.lastPlayedAt || row.gameTeam.game.match.playedAt > heroAcc.lastPlayedAt) {
      heroAcc.lastPlayedAt = row.gameTeam.game.match.playedAt;
    }
    perMap.heroes.set(row.hero, heroAcc);

    perPlayer.set(map, perMap);
    byPlayerMap.set(row.playerId, perPlayer);
  }

  const result = new Map<string, CoachPlayerMapHeroPool[]>();
  for (const [playerId, perPlayer] of byPlayerMap.entries()) {
    const pools: CoachPlayerMapHeroPool[] = [];
    for (const map of selectedMaps) {
      const perMap = perPlayer.get(map);
      if (!perMap) continue;
      const mapStats = buildWinRateStatsFromCounts(perMap.counts);
      const heroes: CoachHeroStatSummary[] = Array.from(perMap.heroes.values(), (acc) => {
        const stats = buildWinRateStatsFromCounts(acc.counts);
        return {
          hero: acc.hero,
          heroNameKo: getHeroNameKo(acc.hero),
          role: acc.role,
          roleNameKo: getRoleNameKo(acc.role),
          averageHeroDamage: stats.totalGames > 0 ? round(acc.totalHeroDamage / stats.totalGames, 0) : 0,
          averageDpm: stats.totalGames > 0 ? round(acc.totalDpm / stats.totalGames, 1) : 0,
          lastPlayedAt: acc.lastPlayedAt?.toISOString() ?? null,
          ...stats,
        };
      })
        .toSorted((left, right) => right.totalGames - left.totalGames || compareRateDesc(left.winRate, right.winRate))
        .slice(0, MAX_MAP_HERO_POOL_ITEMS);

      pools.push({
        map,
        mapNameKo: getMapNameKo(map),
        games: mapStats.totalGames,
        wins: mapStats.wins,
        losses: mapStats.losses,
        winRate: mapStats.winRate,
        heroes,
      });
    }
    result.set(playerId, pools);
  }

  return result;
}

function buildPlayedHeroSetByPlayer(report: Awaited<ReturnType<typeof buildStrategyReport>>): Map<string, Set<Hero>> {
  const map = new Map<string, Set<Hero>>();
  for (const player of [...report.allyTeam.roster, ...report.enemyTeam.roster]) {
    const heroes = new Set<Hero>([
      ...player.signatureHeroes.map((item) => item.hero),
      ...player.recentGames.map((item) => item.hero),
      ...player.strongMaps.flatMap((item) => item.topHeroes.map((hero) => hero.hero)),
      ...player.weakMaps.flatMap((item) => item.topHeroes.map((hero) => hero.hero)),
    ]);
    map.set(player.playerId, heroes);
  }
  return map;
}

function buildTargetBansByPlayer(
  bans: ReadonlyArray<{
    readonly hero: Hero;
    readonly gameTeam: {
      readonly teamNumber: number;
      readonly game: {
        readonly map: GameMap;
        readonly teams: ReadonlyArray<{
          readonly teamNumber: number;
          readonly members: ReadonlyArray<{ readonly playerId: string }>;
        }>;
      };
    };
  }>,
  targetPlayerIds: ReadonlySet<string>,
  selectedMaps: ReadonlySet<GameMap>,
  knownHeroesByPlayer: ReadonlyMap<string, ReadonlySet<Hero>>,
): Map<string, CoachPlayerTargetBanSummary[]> {
  const accByPlayer = new Map<string, Map<Hero, { totalBans: number; mapBans: number }>>();

  for (const ban of bans) {
    const map = ban.gameTeam.game.map;
    const isSelectedMap = selectedMaps.has(map);
    const opposingTeams = ban.gameTeam.game.teams.filter((team) => team.teamNumber !== ban.gameTeam.teamNumber);

    for (const opposingTeam of opposingTeams) {
      for (const member of opposingTeam.members) {
        if (!targetPlayerIds.has(member.playerId)) continue;
        const knownHeroes = knownHeroesByPlayer.get(member.playerId);
        if (knownHeroes && knownHeroes.size > 0 && !knownHeroes.has(ban.hero)) continue;

        const heroMap = accByPlayer.get(member.playerId) ?? new Map();
        const current = heroMap.get(ban.hero) ?? { totalBans: 0, mapBans: 0 };
        current.totalBans += 1;
        if (isSelectedMap) current.mapBans += 1;
        heroMap.set(ban.hero, current);
        accByPlayer.set(member.playerId, heroMap);
      }
    }
  }

  const result = new Map<string, CoachPlayerTargetBanSummary[]>();
  for (const [playerId, heroMap] of accByPlayer.entries()) {
    const items: CoachPlayerTargetBanSummary[] = Array.from(heroMap.entries(), ([hero, counts]) => ({
      hero,
      heroNameKo: getHeroNameKo(hero),
      totalBans: counts.totalBans,
      mapBans: counts.mapBans,
    }))
      .toSorted((left, right) => right.mapBans - left.mapBans || right.totalBans - left.totalBans)
      .slice(0, MAX_TARGET_BAN_ITEMS);
    result.set(playerId, items);
  }
  return result;
}

function buildFeedbacksByMap(
  games: ReadonlyArray<{
    readonly map: GameMap;
    readonly gameNumber: number;
    readonly winnerTeamNumber: number | null;
    readonly draftFeedback: string | null;
    readonly feedback: string | null;
    readonly match: { readonly playedAt: Date };
    readonly teams: ReadonlyArray<{
      readonly teamNumber: number;
      readonly result: GameResult;
      readonly bans: ReadonlyArray<{ readonly hero: Hero }>;
      readonly members: ReadonlyArray<{
        readonly hero: Hero;
        readonly position: HeroRole;
        readonly player: { readonly nickname: string };
      }>;
    }>;
  }>,
): Map<GameMap, CoachMapFeedbackSnippet[]> {
  const byMap = new Map<GameMap, CoachMapFeedbackSnippet[]>();

  for (const game of games) {
    const list = byMap.get(game.map) ?? [];
    if (list.length >= MAX_MAP_FEEDBACK_SNIPPETS) continue;

    list.push({
      playedAt: game.match.playedAt.toISOString(),
      gameNumber: game.gameNumber,
      winnerTeamNumber: game.winnerTeamNumber,
      draftFeedback: game.draftFeedback,
      feedback: game.feedback,
      teams: game.teams.map((team) => ({
        teamNumber: team.teamNumber,
        result: team.result,
        bans: team.bans.map((ban) => getHeroNameKo(ban.hero)),
        picks: team.members.map((member) => ({
          nickname: member.player.nickname,
          hero: member.hero,
          heroNameKo: getHeroNameKo(member.hero),
          role: member.position,
        })),
      })),
    });

    byMap.set(game.map, list);
  }

  return byMap;
}
