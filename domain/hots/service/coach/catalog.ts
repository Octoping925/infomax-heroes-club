import { buildPlayedAtYearFilter } from "@/app/api/stats/utils/query";
import {
  buildWinRateStatsFromCounts,
  compareRateDesc,
  createResultCounts,
  updateCountsByResult,
} from "@/domain/hots/service/record-stats";
import { HERO_CATALOG, MAP_CATALOG } from "@/domain/hots/constants";
import { type GameMap, type GameResult, type Hero, HeroRole } from "@/domain/hots/models";
import type { PrismaClient } from "@/generated/prisma/client";
import { getHeroNameKo, getMapNameKo, getRoleNameKo } from "./resolvers";
import type { CoachCatalogHero, CoachCatalogMap, CoachCatalogPlayer, CoachCatalogResponse } from "./types";

const ROLE_ORDER: ReadonlyArray<HeroRole> = Object.values(HeroRole);
const TOP_HEROES_PER_PLAYER = 3;

export async function getCoachCatalog(prisma: PrismaClient, year?: number): Promise<CoachCatalogResponse> {
  const playedAt = buildPlayedAtYearFilter(year);

  const [players, memberRows, mapGroups] = await Promise.all([
    prisma.player.findMany({
      where: { withdrawnAt: null },
      select: {
        id: true,
        nickname: true,
      },
      orderBy: {
        nickname: "asc",
      },
    }),
    prisma.gameTeamMember.findMany({
      where: {
        player: { withdrawnAt: null },
        ...(playedAt ? { gameTeam: { game: { match: { playedAt } } } } : {}),
      },
      select: {
        playerId: true,
        hero: true,
        position: true,
        gameTeam: {
          select: {
            result: true,
          },
        },
      },
    }),
    prisma.game.groupBy({
      where: playedAt ? { match: { playedAt } } : undefined,
      by: ["map"],
      _count: {
        _all: true,
      },
    }),
  ]);

  const playerStatsMap = new Map<
    string,
    {
      counts: ReturnType<typeof createResultCounts>;
      roleCounts: Map<HeroRole, number>;
      heroCounts: Map<Hero, ReturnType<typeof createResultCounts>>;
    }
  >();

  for (const row of memberRows) {
    const acc = playerStatsMap.get(row.playerId) ?? {
      counts: createResultCounts(),
      roleCounts: new Map<HeroRole, number>(),
      heroCounts: new Map<Hero, ReturnType<typeof createResultCounts>>(),
    };
    const result = row.gameTeam.result as GameResult;
    const hero = row.hero as Hero;
    const position = row.position as HeroRole;

    updateCountsByResult(acc.counts, result);
    acc.roleCounts.set(position, (acc.roleCounts.get(position) ?? 0) + 1);

    const heroCounts = acc.heroCounts.get(hero) ?? createResultCounts();
    updateCountsByResult(heroCounts, result);
    acc.heroCounts.set(hero, heroCounts);

    playerStatsMap.set(row.playerId, acc);
  }

  const catalogPlayers: CoachCatalogPlayer[] = players
    .map((player) => {
      const acc = playerStatsMap.get(player.id);
      if (!acc) {
        return {
          nickname: player.nickname,
          totalGames: 0,
          winRate: null,
          primaryRole: null,
          primaryRoleNameKo: null,
          topHeroes: [],
        };
      }

      const overall = buildWinRateStatsFromCounts(acc.counts);
      const primaryRole =
        Array.from(acc.roleCounts.entries()).toSorted((left, right) => right[1] - left[1])[0]?.[0] ?? null;

      const topHeroes = Array.from(acc.heroCounts.entries(), ([hero, counts]) => {
        const stats = buildWinRateStatsFromCounts(counts);
        return {
          hero,
          nameKo: getHeroNameKo(hero),
          games: stats.totalGames,
          winRate: stats.winRate,
        };
      })
        .toSorted((left, right) => right.games - left.games || compareRateDesc(left.winRate, right.winRate))
        .slice(0, TOP_HEROES_PER_PLAYER);

      return {
        nickname: player.nickname,
        totalGames: overall.totalGames,
        winRate: overall.winRate,
        primaryRole,
        primaryRoleNameKo: primaryRole ? getRoleNameKo(primaryRole) : null,
        topHeroes,
      };
    })
    .toSorted((left, right) => right.totalGames - left.totalGames || left.nickname.localeCompare(right.nickname));

  const mapCountByMap = new Map<GameMap, number>(mapGroups.map((entry) => [entry.map as GameMap, entry._count._all]));

  const maps: CoachCatalogMap[] = (Object.keys(MAP_CATALOG) as GameMap[])
    .map((map) => ({
      map,
      nameKo: getMapNameKo(map),
      scrimGames: mapCountByMap.get(map) ?? 0,
    }))
    .toSorted((left, right) => right.scrimGames - left.scrimGames || left.nameKo.localeCompare(right.nameKo));

  const heroes: CoachCatalogHero[] = (Object.keys(HERO_CATALOG) as Hero[])
    .map((hero) => {
      const entry = HERO_CATALOG[hero];
      return {
        hero,
        nameKo: entry.nameKo,
        role: entry.role,
        roleNameKo: getRoleNameKo(entry.role),
      };
    })
    .toSorted((left, right) => left.nameKo.localeCompare(right.nameKo));

  const roles = ROLE_ORDER.map((role) => ({
    role,
    nameKo: getRoleNameKo(role),
  }));

  return {
    generatedAt: new Date().toISOString(),
    year: year ?? null,
    players: catalogPlayers,
    maps,
    heroes,
    roles,
  };
}
