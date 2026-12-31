import { round } from "es-toolkit";
import { buildPlayedAtYearFilter } from "@/app/api/stats/utils/query";
import {
  buildWinRateStatsFromCounts,
  compareRateDesc,
  createResultCounts,
  NEUTRAL_WIN_RATE,
  updateCountsByResult,
} from "@/domain/hots/service/record-stats";
import { selectHoneyPicks } from "@/app/tier/select-honey-picks";
import { selectVisibleRows } from "@/app/tier/select-visible-rows";
import { MAP_CATALOG } from "@/domain/hots/constants";
import type { GameResult, Hero, HeroRole } from "@/domain/hots/models";
import { createHeroMetaDailyStore } from "@/domain/hots/repositories/hero-meta-snapshot";
import { gradeHeroStats } from "@/domain/hots/service/hero-meta/hero-meta-tier";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  buildCoachDraftTimeline,
  getHeroNameKo,
  getHeroRole,
  getMapNameKo,
  getRoleNameKo,
  requireMapParam,
} from "./resolvers";
import type {
  CoachMapIntelResponse,
  CoachMapPublicMetaHero,
  CoachMapRecentDraft,
  CoachMapScrimDuoStat,
  CoachMapScrimHeroStat,
} from "./types";

const MAX_SCRIM_HEROES = 25;
const MAX_SCRIM_BANS = 12;
const MAX_SCRIM_DUOS = 12;
const MAX_PUBLIC_META_HEROES = 25;
const EARLY_PICK_MAX_DRAFT_ORDER = 8;

export interface CoachMapIntelInput {
  readonly map: string;
  readonly year?: number;
  readonly minGames?: number;
  readonly recentDrafts?: number;
}

export async function getCoachMapIntel(
  prisma: PrismaClient,
  input: CoachMapIntelInput,
): Promise<CoachMapIntelResponse> {
  const map = requireMapParam(input.map);
  const playedAt = buildPlayedAtYearFilter(input.year);
  const minGames = Math.min(Math.max(input.minGames ?? 3, 1), 100);
  const recentDraftLimit = Math.min(Math.max(input.recentDrafts ?? 5, 1), 15);

  const [games, metaSnapshot] = await Promise.all([
    prisma.game.findMany({
      where: {
        map,
        ...(playedAt ? { match: { playedAt } } : {}),
      },
      orderBy: [{ match: { playedAt: "desc" } }, { gameNumber: "desc" }],
      select: {
        id: true,
        matchId: true,
        gameNumber: true,
        gameLength: true,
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
                banOrder: true,
                draftOrder: true,
              },
            },
            members: {
              select: {
                hero: true,
                position: true,
                draftOrder: true,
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
    createHeroMetaDailyStore(prisma)
      .get("all")
      .catch(() => null),
  ]);

  const totalScrimGames = games.length;
  const heroCounts = new Map<
    Hero,
    {
      counts: ReturnType<typeof createResultCounts>;
      earlyPickCount: number;
      players: Map<string, ReturnType<typeof createResultCounts>>;
    }
  >();
  const banCounts = new Map<Hero, number>();
  const duoCounts = new Map<string, { heroA: Hero; heroB: Hero; counts: ReturnType<typeof createResultCounts> }>();

  for (const game of games) {
    for (const team of game.teams) {
      const result = team.result as GameResult;

      for (const ban of team.bans) {
        const hero = ban.hero as Hero;
        banCounts.set(hero, (banCounts.get(hero) ?? 0) + 1);
      }

      const uniqueHeroes = Array.from(new Set(team.members.map((member) => member.hero as Hero))).toSorted((a, b) =>
        a.localeCompare(b),
      );

      for (let i = 0; i < uniqueHeroes.length - 1; i += 1) {
        for (let j = i + 1; j < uniqueHeroes.length; j += 1) {
          const heroA = uniqueHeroes[i];
          const heroB = uniqueHeroes[j];
          const key = `${heroA}:${heroB}`;
          const current = duoCounts.get(key) ?? { heroA, heroB, counts: createResultCounts() };
          updateCountsByResult(current.counts, result);
          duoCounts.set(key, current);
        }
      }

      for (const member of team.members) {
        const hero = member.hero as Hero;
        const acc = heroCounts.get(hero) ?? {
          counts: createResultCounts(),
          earlyPickCount: 0,
          players: new Map<string, ReturnType<typeof createResultCounts>>(),
        };
        updateCountsByResult(acc.counts, result);
        if (member.draftOrder !== null && member.draftOrder <= EARLY_PICK_MAX_DRAFT_ORDER) {
          acc.earlyPickCount += 1;
        }
        const playerCounts = acc.players.get(member.player.nickname) ?? createResultCounts();
        updateCountsByResult(playerCounts, result);
        acc.players.set(member.player.nickname, playerCounts);
        heroCounts.set(hero, acc);
      }
    }
  }

  const baseWinRateByHero = new Map<Hero, number>();
  for (const [hero, acc] of heroCounts.entries()) {
    baseWinRateByHero.set(hero, buildWinRateStatsFromCounts(acc.counts).winRate ?? NEUTRAL_WIN_RATE);
  }

  const scrimHeroStats: CoachMapScrimHeroStat[] = Array.from(heroCounts.entries(), ([hero, acc]) => {
    const stats = buildWinRateStatsFromCounts(acc.counts);
    const role = getHeroRole(hero);
    const banCount = banCounts.get(hero) ?? 0;
    const topPlayers = Array.from(acc.players.entries(), ([nickname, pCounts]) => {
      const pStats = buildWinRateStatsFromCounts(pCounts);
      return {
        nickname,
        games: pStats.totalGames,
        wins: pStats.wins,
        winRate: pStats.winRate,
      };
    })
      .toSorted((left, right) => right.games - left.games || compareRateDesc(left.winRate, right.winRate))
      .slice(0, 3);

    return {
      hero,
      heroNameKo: getHeroNameKo(hero),
      role,
      roleNameKo: getRoleNameKo(role),
      pickRate: totalScrimGames > 0 ? round((stats.totalGames / totalScrimGames) * 100, 1) : 0,
      banCount,
      banRate: totalScrimGames > 0 ? round((banCount / totalScrimGames) * 100, 1) : 0,
      earlyPickCount: acc.earlyPickCount,
      topPlayers,
      ...stats,
    };
  })
    .filter((item) => item.totalGames >= minGames)
    .toSorted((left, right) => right.totalGames - left.totalGames || compareRateDesc(left.winRate, right.winRate))
    .slice(0, MAX_SCRIM_HEROES);

  const scrimMostBanned = Array.from(banCounts.entries(), ([hero, banCount]) => ({
    hero,
    heroNameKo: getHeroNameKo(hero),
    banCount,
    banRate: totalScrimGames > 0 ? round((banCount / totalScrimGames) * 100, 1) : 0,
  }))
    .toSorted((left, right) => right.banCount - left.banCount)
    .slice(0, MAX_SCRIM_BANS);

  const scrimTopDuos: CoachMapScrimDuoStat[] = Array.from(duoCounts.values())
    .map((entry) => {
      const stats = buildWinRateStatsFromCounts(entry.counts);
      const baseA = baseWinRateByHero.get(entry.heroA) ?? NEUTRAL_WIN_RATE;
      const baseB = baseWinRateByHero.get(entry.heroB) ?? NEUTRAL_WIN_RATE;
      const synergyLift = round((stats.winRate ?? NEUTRAL_WIN_RATE) - (baseA + baseB) / 2, 1);
      return {
        heroA: entry.heroA,
        heroANameKo: getHeroNameKo(entry.heroA),
        heroB: entry.heroB,
        heroBNameKo: getHeroNameKo(entry.heroB),
        games: stats.totalGames,
        wins: stats.wins,
        losses: stats.losses,
        winRate: stats.winRate,
        synergyLift,
      };
    })
    .filter((item) => item.games >= minGames)
    .toSorted(
      (left, right) =>
        compareRateDesc(left.winRate, right.winRate) ||
        right.synergyLift - left.synergyLift ||
        right.games - left.games,
    )
    .slice(0, MAX_SCRIM_DUOS);

  const publicMeta = resolveMapPublicMeta(map, metaSnapshot);

  const recentDrafts: CoachMapRecentDraft[] = games.slice(0, recentDraftLimit).map((game) => {
    const normalizedTeams = game.teams.map((team) => ({
      teamNumber: team.teamNumber,
      result: team.result as GameResult,
      bans: team.bans.map((ban) => ({
        hero: ban.hero as Hero,
        heroNameKo: getHeroNameKo(ban.hero as Hero),
        banOrder: ban.banOrder,
        draftOrder: ban.draftOrder,
      })),
      picks: team.members.map((member) => ({
        nickname: member.player.nickname,
        hero: member.hero as Hero,
        heroNameKo: getHeroNameKo(member.hero as Hero),
        role: member.position as HeroRole,
        draftOrder: member.draftOrder,
      })),
    }));

    return {
      matchId: game.matchId,
      gameId: game.id,
      playedAt: game.match.playedAt.toISOString(),
      gameNumber: game.gameNumber,
      gameLength: game.gameLength,
      winnerTeamNumber: game.winnerTeamNumber,
      draftFeedback: game.draftFeedback,
      feedback: game.feedback,
      teams: normalizedTeams,
      draftTimeline: buildCoachDraftTimeline(
        game.teams.map((team) => ({
          teamNumber: team.teamNumber,
          bans: team.bans.map((ban) => ({ hero: ban.hero as Hero, draftOrder: ban.draftOrder })),
          members: team.members.map((member) => ({
            hero: member.hero as Hero,
            position: member.position as HeroRole,
            draftOrder: member.draftOrder,
            player: { nickname: member.player.nickname },
          })),
        })),
      ),
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    year: input.year ?? null,
    map,
    mapNameKo: getMapNameKo(map),
    description: MAP_CATALOG[map].description,
    totalScrimGames,
    scrimHeroStats,
    scrimMostBanned,
    scrimTopDuos,
    publicMeta,
    recentDrafts,
  };
}

function resolveMapPublicMeta(
  map: keyof typeof MAP_CATALOG,
  snapshot: Awaited<ReturnType<ReturnType<typeof createHeroMetaDailyStore>["get"]>>,
): CoachMapIntelResponse["publicMeta"] {
  const mapStats = snapshot?.mapStats?.[map];
  const stats = mapStats && mapStats.length > 0 ? mapStats : snapshot?.stats;
  const source: "MAP" | "OVERALL" | "NONE" =
    mapStats && mapStats.length > 0 ? "MAP" : snapshot?.stats && snapshot.stats.length > 0 ? "OVERALL" : "NONE";
  const patch =
    source === "MAP" ? (snapshot?.mapPatch ?? null) : source === "OVERALL" ? (snapshot?.patch ?? null) : null;

  if (!stats || stats.length === 0) {
    return { source: "NONE", patch: null, topHeroes: [], honeyPicks: [] };
  }

  const graded = selectVisibleRows(gradeHeroStats(stats), { role: "ALL", search: "", sort: "tier" });
  const honeySet = selectHoneyPicks(graded);

  const toPublicRow = (row: (typeof graded)[number]): CoachMapPublicMetaHero => ({
    hero: row.hero,
    heroNameKo: getHeroNameKo(row.hero),
    role: row.role,
    roleNameKo: getRoleNameKo(row.role),
    tier: row.tier,
    winRate: round(row.winRate, 1),
    pickRate: round(row.pickRate, 1),
    banRate: row.banRate !== null ? round(row.banRate, 1) : null,
    isHoneyPick: honeySet.has(row.hero),
  });

  const topHeroes = graded
    .filter((row) => row.tier === "OP" || row.tier === "1티어" || row.tier === "2티어")
    .slice(0, MAX_PUBLIC_META_HEROES)
    .map(toPublicRow);

  const honeyPicks = graded
    .filter((row) => honeySet.has(row.hero))
    .slice(0, 10)
    .map(toPublicRow);

  return {
    source,
    patch,
    topHeroes,
    honeyPicks,
  };
}
