import type {
  DraftHelperResponse,
  DraftHeroMaster,
  DraftMapHeroStat,
  DraftMatchupEdge,
  DraftSynergyEdge,
  HeroCounterPickItemResponse,
  HeroCounterPickResponse,
} from "@/app/api/stats/types";
import { buildPlayedAtYearFilter, parseYearParam, STATS_CACHE_HEADERS } from "@/app/api/stats/utils/query";
import {
  buildWinRateStatsFromCounts,
  createResultCounts,
  type ResultCounts,
  updateCountsByResult,
} from "@/app/api/stats/utils/stats";
import { calculateConservativeWinRateScore } from "@/app/stats/utils/conservative-win-rate";
import { prisma } from "@/config/prisma";
import type { GameMap, GameResult, Hero } from "@/domain/hots/models";
import { calculateWinRate } from "@/utils/win-rate";
import { round } from "es-toolkit";
import { NextResponse } from "next/server";
import { fetchPlayerMap } from "../../utils/player";

type CountsWithTotal = ResultCounts & { total: number };

const MIN_EDGE_GAMES = 3;
const MIN_MASTER_GAMES = 3;
const MAX_COUNTER_ITEMS = 6;

/**
 * 드래프트 & 카운터픽 도우미 통계 조회
 * GET /api/stats/heroes/counter-picks?year=...
 */
export async function GET(request: Request): Promise<NextResponse<DraftHelperResponse>> {
  const year = parseYearParam(new URL(request.url).searchParams.get("year"));
  const playedAt = buildPlayedAtYearFilter(year);

  const [playerMap, games] = await Promise.all([
    fetchPlayerMap(),
    prisma.game.findMany({
      where: playedAt ? { match: { playedAt } } : undefined,
      select: {
        map: true,
        teams: {
          select: {
            teamNumber: true,
            result: true,
            bans: {
              select: {
                hero: true,
              },
            },
            members: {
              select: {
                hero: true,
                playerId: true,
              },
            },
          },
        },
      },
    }),
  ]);

  const overallByHero = new Map<Hero, CountsWithTotal>();
  const banCountByHero = new Map<Hero, number>();
  const matchupByHero = new Map<Hero, Map<Hero, CountsWithTotal>>();
  const synergyByPair = new Map<string, { heroA: Hero; heroB: Hero; counts: CountsWithTotal }>();
  const mapHeroCounts = new Map<string, { map: GameMap; hero: Hero; counts: CountsWithTotal }>();
  const playerHeroCounts = new Map<Hero, Map<string, CountsWithTotal>>();

  for (const game of games) {
    const gameMap = game.map as GameMap;
    const team1 = game.teams.find((team) => team.teamNumber === 1);
    const team2 = game.teams.find((team) => team.teamNumber === 2);

    for (const team of game.teams) {
      for (const ban of team.bans) {
        const hero = ban.hero as Hero;
        banCountByHero.set(hero, (banCountByHero.get(hero) ?? 0) + 1);
      }

      const teamResult = team.result as GameResult;
      const teamHeroes = Array.from(new Set(team.members.map((m) => m.hero as Hero))).toSorted((a, b) =>
        a.localeCompare(b),
      );

      // 같은 팀 영웅 시너지
      for (let i = 0; i < teamHeroes.length - 1; i += 1) {
        for (let j = i + 1; j < teamHeroes.length; j += 1) {
          const heroA = teamHeroes[i];
          const heroB = teamHeroes[j];
          const key = `${heroA}:${heroB}`;
          const existing = synergyByPair.get(key) ?? { heroA, heroB, counts: createCounts() };
          addResult(existing.counts, teamResult);
          synergyByPair.set(key, existing);
        }
      }

      for (const member of team.members) {
        const hero = member.hero as Hero;
        updateHeroCounts(overallByHero, hero, teamResult);

        const mapKey = `${gameMap}:${hero}`;
        const mapEntry = mapHeroCounts.get(mapKey) ?? { map: gameMap, hero, counts: createCounts() };
        addResult(mapEntry.counts, teamResult);
        mapHeroCounts.set(mapKey, mapEntry);

        if (playerMap.has(member.playerId)) {
          const heroPlayers = playerHeroCounts.get(hero) ?? new Map<string, CountsWithTotal>();
          const pCounts = heroPlayers.get(member.playerId) ?? createCounts();
          addResult(pCounts, teamResult);
          heroPlayers.set(member.playerId, pCounts);
          playerHeroCounts.set(hero, heroPlayers);
        }
      }
    }

    if (!team1 || !team2) continue;

    for (const member of team1.members) {
      for (const opponent of team2.members) {
        updateMatchupCounts(matchupByHero, member.hero as Hero, opponent.hero as Hero, team1.result as GameResult);
      }
    }

    for (const member of team2.members) {
      for (const opponent of team1.members) {
        updateMatchupCounts(matchupByHero, member.hero as Hero, opponent.hero as Hero, team2.result as GameResult);
      }
    }
  }

  const baseWinRateByHero = new Map<Hero, number>();
  for (const [hero, overall] of overallByHero.entries()) {
    baseWinRateByHero.set(hero, calculateWinRate(overall.wins, overall.losses, overall.draws));
  }

  const matchups: DraftMatchupEdge[] = [];
  const heroes: HeroCounterPickResponse[] = Array.from(overallByHero.entries(), ([hero, overall]) => {
    const baseWinRate = baseWinRateByHero.get(hero) ?? 50;
    const opponentMap = matchupByHero.get(hero);
    const counters: HeroCounterPickItemResponse[] = [];
    const strongAgainst: HeroCounterPickItemResponse[] = [];

    if (opponentMap) {
      for (const [opponentHero, counts] of opponentMap.entries()) {
        if (counts.total < MIN_EDGE_GAMES) continue;
        const winRate = calculateWinRate(counts.wins, counts.losses, counts.draws);
        const dropPercentPoint = baseWinRate - winRate;
        const deltaPercentPoint = winRate - baseWinRate;

        matchups.push({
          hero,
          opponentHero,
          games: counts.total,
          wins: counts.wins,
          losses: counts.losses,
          winRate: round(winRate, 1),
          deltaPercentPoint: round(deltaPercentPoint, 1),
        });

        const item: HeroCounterPickItemResponse = {
          opponentHero,
          games: counts.total,
          wins: counts.wins,
          losses: counts.losses,
          draws: counts.draws,
          winRate: round(winRate, 1),
          dropPercentPoint: round(dropPercentPoint, 1),
        };

        if (dropPercentPoint > 0) {
          counters.push(item);
        } else if (deltaPercentPoint > 0) {
          strongAgainst.push(item);
        }
      }
    }

    const sortedCounters = counters
      .toSorted((a, b) => b.dropPercentPoint - a.dropPercentPoint || b.games - a.games)
      .slice(0, MAX_COUNTER_ITEMS);

    const sortedStrong = strongAgainst
      .toSorted((a, b) => a.dropPercentPoint - b.dropPercentPoint || b.games - a.games)
      .slice(0, MAX_COUNTER_ITEMS);

    const masters = resolveHeroMasters(playerHeroCounts.get(hero), playerMap);

    return {
      hero,
      totalGames: overall.total,
      wins: overall.wins,
      losses: overall.losses,
      draws: overall.draws,
      baseWinRate: round(baseWinRate, 1),
      banCount: banCountByHero.get(hero) ?? 0,
      masters,
      counters: sortedCounters,
      strongAgainst: sortedStrong,
    };
  }).toSorted((a, b) => b.totalGames - a.totalGames || b.baseWinRate - a.baseWinRate);

  const synergies: DraftSynergyEdge[] = Array.from(synergyByPair.values())
    .filter((entry) => entry.counts.total >= MIN_EDGE_GAMES)
    .map((entry) => {
      const winRate = calculateWinRate(entry.counts.wins, entry.counts.losses, entry.counts.draws);
      const baseA = baseWinRateByHero.get(entry.heroA) ?? 50;
      const baseB = baseWinRateByHero.get(entry.heroB) ?? 50;
      const synergyLift = winRate - (baseA + baseB) / 2;
      return {
        heroA: entry.heroA,
        heroB: entry.heroB,
        games: entry.counts.total,
        wins: entry.counts.wins,
        losses: entry.counts.losses,
        winRate: round(winRate, 1),
        synergyLift: round(synergyLift, 1),
      };
    });

  const mapStats: DraftMapHeroStat[] = Array.from(mapHeroCounts.values())
    .filter((entry) => entry.counts.total >= MIN_EDGE_GAMES)
    .map((entry) => ({
      map: entry.map,
      hero: entry.hero,
      games: entry.counts.total,
      wins: entry.counts.wins,
      losses: entry.counts.losses,
      winRate: round(calculateWinRate(entry.counts.wins, entry.counts.losses, entry.counts.draws), 1),
    }));

  return NextResponse.json(
    {
      heroes,
      matchups,
      synergies,
      mapStats,
    },
    { headers: STATS_CACHE_HEADERS },
  );
}

function resolveHeroMasters(
  playersMap: Map<string, CountsWithTotal> | undefined,
  playerMap: Map<string, { id: string; nickname: string }>,
): DraftHeroMaster[] {
  if (!playersMap) return [];

  return Array.from(playersMap.entries())
    .map(([playerId, counts]) => {
      const player = playerMap.get(playerId);
      if (!player || counts.total < MIN_MASTER_GAMES) return null;
      const stats = buildWinRateStatsFromCounts(counts);
      const score = calculateConservativeWinRateScore(stats, { priorGamesK: 6 });
      return {
        playerId: player.id,
        playerNickname: player.nickname,
        games: counts.total,
        wins: stats.wins,
        losses: stats.losses,
        winRate: stats.winRate,
        score,
      };
    })
    .filter((item): item is DraftHeroMaster & { score: number } => item !== null)
    .toSorted((a, b) => b.score - a.score || b.games - a.games)
    .slice(0, 3)
    .map(({ score: _score, ...master }) => master);
}

function createCounts(): CountsWithTotal {
  return { ...createResultCounts(), total: 0 };
}

function addResult(target: CountsWithTotal, result: GameResult) {
  target.total += 1;
  updateCountsByResult(target, result);
}

function updateHeroCounts(map: Map<Hero, CountsWithTotal>, hero: Hero, result: GameResult) {
  const current = map.get(hero) ?? createCounts();
  addResult(current, result);
  map.set(hero, current);
}

function updateMatchupCounts(
  map: Map<Hero, Map<Hero, CountsWithTotal>>,
  hero: Hero,
  opponentHero: Hero,
  result: GameResult,
) {
  const heroMap = map.get(hero) ?? new Map<Hero, CountsWithTotal>();
  const current = heroMap.get(opponentHero) ?? createCounts();
  addResult(current, result);
  heroMap.set(opponentHero, current);
  map.set(hero, heroMap);
}
