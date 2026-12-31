import type { DuoOrderMode, DuoSortMode, HeroDuoSignaturePair, HeroDuoWinRateResponse } from "@/app/api/stats/types";
import {
  buildPlayedAtYearFilter,
  parseClampedIntegerParam,
  parseEnumParam,
  parseYearParam,
  STATS_CACHE_HEADERS,
} from "@/app/api/stats/utils/query";
import {
  buildWinRateStatsFromCounts,
  calculateTotalGames,
  compareRateAsc,
  compareRateDesc,
  createResultCounts,
  NEUTRAL_WIN_RATE,
  type ResultCounts,
  updateCountsByResult,
} from "@/domain/hots/service/record-stats";
import { calculateConservativeWinRateScore } from "@/app/stats/utils/conservative-win-rate";
import { prisma } from "@/config/prisma";
import { GameMap, type Hero } from "@/domain/hots/models";
import { round } from "es-toolkit";
import { NextResponse } from "next/server";
import { fetchPlayerMap } from "../../utils/player";

type PlayerPairCounter = {
  readonly playerAId: string;
  readonly playerBId: string;
  wins: number;
  losses: number;
  draws: number;
};

type DuoAccumulator = {
  readonly heroA: Hero;
  readonly heroB: Hero;
  wins: number;
  losses: number;
  draws: number;
  playerPairs: Map<string, PlayerPairCounter>;
};

const DEFAULT_LIMIT = 300;
const DEFAULT_MIN_GAMES = 3;
const MAX_LIMIT = 500;
const VALID_MAPS = new Set<string>(Object.values(GameMap));

/**
 * 같이 플레이했을 때 승률이 좋은/나쁜 영웅 쌍(같은 팀) 랭킹 조회 (게임 단위)
 * GET /api/stats/heroes/fantasy-duo?minCount=3&limit=300&map=...&sort=conservative&order=best
 */
export async function GET(req: Request): Promise<NextResponse<HeroDuoWinRateResponse[]>> {
  const { limit, minCount, year, map, sort, order } = parseQueryParams(req.url);
  const playedAt = buildPlayedAtYearFilter(year);

  const [playerMap, gameTeams] = await Promise.all([
    fetchPlayerMap(),
    prisma.gameTeam.findMany({
      where:
        playedAt || map
          ? {
              game: {
                ...(map ? { map } : {}),
                ...(playedAt ? { match: { playedAt } } : {}),
              },
            }
          : undefined,
      select: {
        result: true,
        members: {
          select: {
            hero: true,
            playerId: true,
          },
        },
      },
    }),
  ]);

  const heroBaseMap = new Map<Hero, ResultCounts>();
  const duoMap = new Map<string, DuoAccumulator>();

  for (const gameTeam of gameTeams) {
    const result = gameTeam.result;
    const membersByHero = new Map<Hero, string>();

    for (const member of gameTeam.members) {
      const hero = member.hero as Hero;
      if (!membersByHero.has(hero)) {
        membersByHero.set(hero, member.playerId);
      }
      const heroCounts = heroBaseMap.get(hero) ?? createResultCounts();
      updateCountsByResult(heroCounts, result);
      heroBaseMap.set(hero, heroCounts);
    }

    const sortedHeroes = Array.from(membersByHero.keys()).toSorted((a, b) => a.localeCompare(b));
    if (sortedHeroes.length < 2) continue;

    for (let i = 0; i < sortedHeroes.length - 1; i++) {
      for (let j = i + 1; j < sortedHeroes.length; j++) {
        const heroA = sortedHeroes[i];
        const heroB = sortedHeroes[j];
        if (!heroA || !heroB) continue;

        const duoKey = `${heroA}:${heroB}`;
        const current = duoMap.get(duoKey) ?? createAccumulator({ heroA, heroB });
        updateCountsByResult(current, result);

        const playerAId = membersByHero.get(heroA);
        const playerBId = membersByHero.get(heroB);
        if (playerAId && playerBId && playerAId !== playerBId) {
          const pairKey = `${playerAId}:${playerBId}`;
          const pairCounter = current.playerPairs.get(pairKey) ?? {
            playerAId,
            playerBId,
            wins: 0,
            losses: 0,
            draws: 0,
          };
          updateCountsByResult(pairCounter, result);
          current.playerPairs.set(pairKey, pairCounter);
        }

        duoMap.set(duoKey, current);
      }
    }
  }

  const response: HeroDuoWinRateResponse[] = Array.from(duoMap.values())
    .map((acc) => {
      const stats = buildWinRateStatsFromCounts(acc);
      const totalGames = calculateTotalGames(acc);
      const heroABaseWinRate = getHeroWinRate(heroBaseMap.get(acc.heroA));
      const heroBBaseWinRate = getHeroWinRate(heroBaseMap.get(acc.heroB));
      const expectedWinRate = round((heroABaseWinRate + heroBBaseWinRate) / 2, 1);
      const synergyLift = round((stats.winRate ?? NEUTRAL_WIN_RATE) - expectedWinRate, 1);

      const conservativeScore = round(
        order === "worst"
          ? calculateConservativeWinRateScore(
              {
                totalGames,
                wins: stats.losses,
                losses: stats.wins,
                draws: stats.draws,
              },
              { priorGamesK: 8 },
            )
          : calculateConservativeWinRateScore(stats, { priorGamesK: 8 }),
        1,
      );

      const signaturePair = resolveSignaturePair(acc.playerPairs, playerMap, order);

      return {
        heroA: acc.heroA,
        heroB: acc.heroB,
        totalGames,
        wins: stats.wins,
        losses: stats.losses,
        draws: stats.draws,
        winRate: stats.winRate,
        heroABaseWinRate,
        heroBBaseWinRate,
        expectedWinRate,
        synergyLift,
        conservativeScore,
        signaturePair,
      };
    })
    .filter((item) => item.totalGames >= minCount)
    .toSorted((a, b) => compareHeroDuos(a, b, sort, order))
    .slice(0, limit);

  return NextResponse.json(response, { headers: STATS_CACHE_HEADERS });
}

function parseQueryParams(url: string): {
  readonly limit: number;
  readonly minCount: number;
  readonly year?: number;
  readonly map?: GameMap;
  readonly sort: DuoSortMode;
  readonly order: DuoOrderMode;
} {
  const { searchParams } = new URL(url);
  const year = parseYearParam(searchParams.get("year"));
  const rawMap = searchParams.get("map");
  const map = rawMap && VALID_MAPS.has(rawMap) ? (rawMap as GameMap) : undefined;
  const sort = parseEnumParam(searchParams, "sort", ["conservative", "winRate", "synergy", "games"], "conservative");
  const order = parseEnumParam(searchParams, "order", ["best", "worst"], "best");
  const limit = parseClampedIntegerParam(searchParams, {
    keys: ["limit"],
    min: 1,
    max: MAX_LIMIT,
    fallback: DEFAULT_LIMIT,
  });
  const minCount = parseClampedIntegerParam(searchParams, {
    keys: ["minCount"],
    min: 1,
    max: 10_000,
    fallback: DEFAULT_MIN_GAMES,
  });

  return { limit, minCount, year, map, sort, order };
}

function compareHeroDuos(
  a: HeroDuoWinRateResponse,
  b: HeroDuoWinRateResponse,
  sort: DuoSortMode,
  order: DuoOrderMode,
): number {
  const dir = order === "worst" ? -1 : 1;
  const compareWinRate = (order === "worst" ? compareRateAsc : compareRateDesc)(a.winRate, b.winRate);

  if (sort === "games") {
    return b.totalGames - a.totalGames || compareWinRate;
  }
  if (sort === "synergy") {
    return (b.synergyLift - a.synergyLift) * dir || b.totalGames - a.totalGames;
  }
  if (sort === "winRate") {
    return compareWinRate || b.totalGames - a.totalGames;
  }
  return b.conservativeScore - a.conservativeScore || compareWinRate || b.totalGames - a.totalGames;
}

function getHeroWinRate(counts: ResultCounts | undefined): number {
  return (counts && buildWinRateStatsFromCounts(counts).winRate) ?? NEUTRAL_WIN_RATE;
}

function resolveSignaturePair(
  playerPairs: Map<string, PlayerPairCounter>,
  playerMap: Map<string, { id: string; nickname: string }>,
  order: DuoOrderMode,
): HeroDuoSignaturePair | null {
  const candidates = Array.from(playerPairs.values())
    .map((counter) => {
      const playerA = playerMap.get(counter.playerAId);
      const playerB = playerMap.get(counter.playerBId);
      if (!playerA || !playerB) return null;
      const totalGames = counter.wins + counter.losses + counter.draws;
      if (totalGames < 2) return null;
      return {
        playerAId: playerA.id,
        playerANickname: playerA.nickname,
        playerBId: playerB.id,
        playerBNickname: playerB.nickname,
        wins: counter.wins,
        losses: counter.losses,
        totalGames,
      };
    })
    .filter((item): item is HeroDuoSignaturePair => item !== null)
    .toSorted((a, b) => {
      if (order === "worst") {
        return b.losses - a.losses || b.totalGames - a.totalGames;
      }
      return b.wins - a.wins || b.totalGames - a.totalGames;
    });

  return candidates[0] ?? null;
}

function createAccumulator(input: { heroA: Hero; heroB: Hero }): DuoAccumulator {
  return {
    heroA: input.heroA,
    heroB: input.heroB,
    wins: 0,
    losses: 0,
    draws: 0,
    playerPairs: new Map(),
  };
}
