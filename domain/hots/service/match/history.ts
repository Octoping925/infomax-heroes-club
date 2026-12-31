import { prisma } from "@/config/prisma";
import { fetchPlayerMap } from "@/app/api/stats/utils/player";
import { type GameTimeline, parseStoredGameTimeline } from "@/domain/hots/types/game-timeline";
import type { MatchHistoryItem } from "@/domain/hots/types/match-contract";
import { resolveTalentPicks } from "@/domain/hots/service/talent-resolver";
import { Prisma } from "@/generated/prisma/client";
import { buildRankedPlayerMap } from "./score";
import { isSideSwapped, swapTeamNumber, toPlayerStats } from "./common";

export async function getMatchHistory(
  take: number,
  options: { readonly matchId?: string; readonly includeTimeline?: boolean } = {},
): Promise<MatchHistoryItem[]> {
  const playerMap = await fetchPlayerMap();

  const matches = await prisma.match.findMany({
    where: options.matchId ? { id: options.matchId } : undefined,
    orderBy: {
      playedAt: "desc",
    },
    take,
    select: {
      id: true,
      playedAt: true,
      type: true,
      winnerTeamNumber: true,
      youtubeUrl: true,
      highlights: {
        orderBy: [{ seconds: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          seconds: true,
          note: true,
          createdAt: true,
        },
      },
      teams: {
        orderBy: {
          teamNumber: "asc",
        },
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
      games: {
        orderBy: {
          gameNumber: "asc",
        },
        select: {
          id: true,
          gameNumber: true,
          gameLength: true,
          map: true,
          winnerTeamNumber: true,
          teams: {
            orderBy: {
              teamNumber: "asc",
            },
            select: {
              id: true,
              teamNumber: true,
              sourceMatchTeamId: true,
              result: true,
              teamLevel: true,
              bans: {
                orderBy: {
                  banOrder: "asc",
                },
                select: {
                  banOrder: true,
                  hero: true,
                  draftOrder: true,
                },
              },
              members: {
                select: {
                  id: true,
                  hero: true,
                  position: true,
                  kills: true,
                  deaths: true,
                  takedowns: true,
                  heroDamage: true,
                  siegeDamage: true,
                  healingDone: true,
                  experienceContribution: true,
                  damageTaken: true,
                  timeCCdEnemyHeroes: true,
                  timeSpentDead: true,
                  mercCampCaptures: true,
                  watchTowerCaptures: true,
                  playerId: true,
                  draftOrder: true,
                },
              },
            },
          },
        },
      },
    },
  });

  // 본문(최대 5만 자)은 싣지 않고 유무만 싣는다. ISR 페이로드가 가볍고, 전적 카드가 추가 요청 없이 버튼을 띄운다.
  const matchIds = matches.map((match) => match.id);
  const [gamesWithFeedback, matchesWithSummary, timelineMap] = await Promise.all([
    prisma.game.findMany({
      where: { matchId: { in: matchIds }, OR: [{ feedback: { not: null } }, { draftFeedback: { not: null } }] },
      select: { id: true, matchId: true },
    }),
    prisma.match.findMany({ where: { id: { in: matchIds }, summary: { not: null } }, select: { id: true } }),
    options.includeTimeline && matchIds.length > 0
      ? fetchGameTimelineMap(matchIds)
      : Promise.resolve(new Map<string, GameTimeline>()),
  ]);
  const gameIdsWithFeedback = new Set(gamesWithFeedback.map((game) => game.id));
  const matchIdsWithFeedback = new Set([
    ...gamesWithFeedback.map((game) => game.matchId),
    ...matchesWithSummary.map((match) => match.id),
  ]);

  const memberIds = matches.flatMap((match) =>
    match.games.flatMap((game) => game.teams.flatMap((team) => team.members.map((member) => member.id))),
  );
  const talentRows =
    memberIds.length > 0
      ? await prisma.$queryRaw<
          ReadonlyArray<{
            gameTeamMemberId: string;
            tier: number;
            rawCode: string;
            talentKey: string | null;
          }>
        >(Prisma.sql`
          SELECT "gameTeamMemberId", "tier", "rawCode", "talentKey"
          FROM "game_team_member_talents"
          WHERE "gameTeamMemberId" IN (${Prisma.join(memberIds)})
          ORDER BY "tier" ASC
        `)
      : [];

  const talentMap = talentRows.reduce((acc, row) => {
    const list = acc.get(row.gameTeamMemberId) ?? [];
    list.push(row);
    acc.set(row.gameTeamMemberId, list);
    return acc;
  }, new Map<string, Array<(typeof talentRows)[number]>>());

  return matches.map((match) => ({
    id: match.id,
    playedAt: match.playedAt.toISOString(),
    type: match.type,
    winnerTeamNumber: match.winnerTeamNumber,
    youtubeUrl: match.youtubeUrl ?? null,
    highlights: (match.highlights ?? []).map((highlight) => ({
      id: highlight.id,
      seconds: highlight.seconds,
      note: highlight.note,
      createdAt: highlight.createdAt.toISOString(),
    })),
    hasFeedback: matchIdsWithFeedback.has(match.id),
    teams: match.teams.map((team) => ({
      id: team.id,
      teamNumber: team.teamNumber,
      leader: playerMap.get(team.leaderId)!,
      members: team.members.map((member) => playerMap.get(member.playerId)!),
    })),
    games: match.games.map((game) => {
      // 진영이 바뀐 판도 화면에서는 원래 팀 번호로 보여준다
      const swapped = isSideSwapped(match.teams, game.teams);
      const timeline = timelineMap.get(game.id) ?? null;
      const rankedMap = buildRankedPlayerMap(
        game.teams.flatMap((gameTeam) => gameTeam.members.map((member) => toPlayerStats(member))),
      );

      return {
        id: game.id,
        gameNumber: game.gameNumber,
        gameLength: game.gameLength,
        map: game.map,
        winnerTeamNumber: swapped ? swapTeamNumber(game.winnerTeamNumber) : game.winnerTeamNumber,
        hasFeedback: gameIdsWithFeedback.has(game.id),
        ...(options.includeTimeline ? { timeline: swapped && timeline ? swapTimelineSides(timeline) : timeline } : {}),
        teams: (swapped ? game.teams.toReversed() : game.teams).map((team) => ({
          id: team.id,
          teamNumber: swapped ? swapTeamNumber(team.teamNumber) : team.teamNumber,
          result: team.result,
          teamLevel: team.teamLevel,
          bans: team.bans.map((ban) => ({
            banOrder: ban.banOrder,
            hero: ban.hero,
            draftOrder: ban.draftOrder,
          })),
          members: team.members.map((member) => {
            const ranked = rankedMap.get(member.id);
            const playerStats = toPlayerStats(member);

            return {
              ...playerStats,
              player: playerMap.get(member.playerId)!,
              hero: member.hero,
              talents: resolveTalentPicks(member.hero, talentMap.get(member.id) ?? []),
              rank: ranked?.rank ?? 0,
              rankScore: ranked?.totalScore ?? 0,
              draftOrder: member.draftOrder,
            };
          }),
        })),
      };
    }),
  }));
}

function swapTimelineSides(timeline: GameTimeline): GameTimeline {
  return {
    samples: timeline.samples.map((sample) => ({
      seconds: sample.seconds,
      team1Level: sample.team2Level,
      team2Level: sample.team1Level,
      team1Xp: sample.team2Xp,
      team2Xp: sample.team1Xp,
    })),
    kills: timeline.kills.map((kill) => ({ ...kill, killerTeam: kill.killerTeam === 1 ? 2 : 1 })),
  };
}

/**
 * 피드백 상세 화면에서만 시계열 JSONB를 별도 조회해 목록 ISR 페이로드를 가볍게 유지한다.
 * 마이그레이션 적용 전(P2022)에는 빈 맵으로 폴백해 기존 피드백 화면이 깨지지 않게 한다.
 */
async function fetchGameTimelineMap(matchIds: ReadonlyArray<string>) {
  try {
    const rows = await prisma.game.findMany({
      where: { matchId: { in: [...matchIds] }, timeline: { not: Prisma.DbNull } },
      select: { id: true, timeline: true },
    });
    const map = new Map<string, GameTimeline>();
    for (const row of rows) {
      const parsed = parseStoredGameTimeline(row.timeline);
      if (parsed) {
        map.set(row.id, parsed);
      }
    }
    return map;
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2022") {
      return new Map<string, GameTimeline>();
    }
    throw error;
  }
}
