import { buildPlayedAtYearFilter } from "@/app/api/stats/utils/query";
import type { GameMap, GameResult, Hero, HeroRole, MatchType } from "@/domain/hots/models";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import {
  buildCoachDraftTimeline,
  getHeroNameKo,
  getMapNameKo,
  requireHeroParam,
  requireMapParam,
  resolvePlayerByNickname,
} from "./resolvers";
import type { CoachDraftReviewItem, CoachDraftReviewsResponse } from "./types";

export interface CoachDraftReviewsInput {
  readonly map?: string | null;
  readonly player?: string | null;
  readonly hero?: string | null;
  readonly year?: number;
  readonly onlyWithFeedback?: boolean;
  readonly take?: number;
}

export async function getCoachDraftReviews(
  prisma: PrismaClient,
  input: CoachDraftReviewsInput,
): Promise<CoachDraftReviewsResponse> {
  const map = input.map ? requireMapParam(input.map) : null;
  const hero = input.hero ? requireHeroParam(input.hero) : null;
  const resolvedPlayer = input.player ? await resolvePlayerByNickname(prisma, input.player) : null;
  const playedAt = buildPlayedAtYearFilter(input.year);
  const onlyWithFeedback = input.onlyWithFeedback ?? true;
  const take = Math.min(Math.max(input.take ?? 10, 1), 30);

  const andConditions: Prisma.GameWhereInput[] = [];
  if (map) {
    andConditions.push({ map });
  }
  if (playedAt) {
    andConditions.push({ match: { playedAt } });
  }
  if (resolvedPlayer) {
    andConditions.push({
      teams: {
        some: {
          members: {
            some: {
              playerId: resolvedPlayer.id,
            },
          },
        },
      },
    });
  }
  if (hero) {
    andConditions.push({
      teams: {
        some: {
          OR: [{ members: { some: { hero } } }, { bans: { some: { hero } } }],
        },
      },
    });
  }
  if (onlyWithFeedback) {
    andConditions.push({
      OR: [{ draftFeedback: { not: null } }, { feedback: { not: null } }, { match: { summary: { not: null } } }],
    });
  }

  const games = await prisma.game.findMany({
    where: andConditions.length > 0 ? { AND: andConditions } : undefined,
    orderBy: [{ match: { playedAt: "desc" } }, { gameNumber: "desc" }],
    take,
    select: {
      id: true,
      matchId: true,
      gameNumber: true,
      gameLength: true,
      map: true,
      winnerTeamNumber: true,
      draftFeedback: true,
      feedback: true,
      match: {
        select: {
          playedAt: true,
          type: true,
          summary: true,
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
              kills: true,
              deaths: true,
              takedowns: true,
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
  });

  const reviews: CoachDraftReviewItem[] = games.map((game) => ({
    matchId: game.matchId,
    playedAt: game.match.playedAt.toISOString(),
    matchType: game.match.type as MatchType,
    matchSummary: game.match.summary,
    gameId: game.id,
    gameNumber: game.gameNumber,
    map: game.map as GameMap,
    mapNameKo: getMapNameKo(game.map as GameMap),
    gameLength: game.gameLength,
    winnerTeamNumber: game.winnerTeamNumber,
    draftFeedback: game.draftFeedback,
    feedback: game.feedback,
    teams: game.teams.map((team) => ({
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
        kills: member.kills,
        deaths: member.deaths,
        takedowns: member.takedowns,
      })),
    })),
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
  }));

  return {
    generatedAt: new Date().toISOString(),
    filters: {
      map,
      player: resolvedPlayer?.nickname ?? null,
      hero,
      year: input.year ?? null,
      onlyWithFeedback,
    },
    count: reviews.length,
    reviews,
  };
}
