import type {
  ClubRecordsResponse,
  GameDurationRecordEntry,
  PlayerMvpRecordEntry,
  PlayerStreakRecordEntry,
  SingleGameRecordCategory,
  SingleGameRecordEntry,
} from "@/app/api/stats/types";
import { buildPlayedAtYearFilter } from "@/app/api/stats/utils/query";
import { GameMap, GameResult, type Hero, type HeroRole } from "@/domain/hots/models";
import { calculateGameResult } from "@/domain/hots/service/match/common";
import { calculatePlayerRankings } from "@/domain/hots/service/match/score";
import type { PrismaClient } from "@/generated/prisma/client";
import { round } from "es-toolkit";

export interface RecordPlayerInput {
  readonly id: string;
  readonly nickname: string;
}

export interface RecordMatchInput {
  readonly id: string;
  readonly playedAt: Date;
  readonly winnerTeamNumber: number | null;
  readonly teams: ReadonlyArray<{
    readonly teamNumber: number;
    readonly members: ReadonlyArray<{ readonly playerId: string }>;
  }>;
}

export interface RecordGameMemberInput {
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
  readonly mercCampCaptures: number;
  readonly watchTowerCaptures: number;
}

export interface RecordGameInput {
  readonly id: string;
  readonly matchId: string;
  readonly gameNumber: number;
  readonly gameLength: number;
  readonly map: GameMap;
  readonly playedAt: Date;
  readonly hasFeedback: boolean;
  readonly teams: ReadonlyArray<{
    readonly result: GameResult;
    readonly members: ReadonlyArray<RecordGameMemberInput>;
  }>;
}

const TOP_LIMIT = 3;

export async function fetchClubRecords(prisma: PrismaClient, year?: number): Promise<ClubRecordsResponse> {
  const playedAt = buildPlayedAtYearFilter(year);

  const [players, matches, games] = await Promise.all([
    prisma.player.findMany({
      select: { id: true, nickname: true },
    }),
    prisma.match.findMany({
      where: playedAt ? { playedAt } : undefined,
      orderBy: [{ playedAt: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        playedAt: true,
        winnerTeamNumber: true,
        teams: {
          select: {
            teamNumber: true,
            members: { select: { playerId: true } },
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
        match: { select: { playedAt: true } },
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
              },
            },
          },
        },
      },
    }),
  ]);

  const normalizedGames: RecordGameInput[] = games.map((game) => ({
    id: game.id,
    matchId: game.matchId,
    gameNumber: game.gameNumber,
    gameLength: game.gameLength,
    map: game.map as GameMap,
    playedAt: game.match.playedAt,
    hasFeedback: Boolean(game.feedback || game.draftFeedback),
    teams: game.teams.map((team) => ({
      result: team.result as GameResult,
      members: team.members.map((m) => ({
        ...m,
        hero: m.hero as Hero,
        position: m.position as HeroRole,
      })),
    })),
  }));

  return buildClubRecords({ players, matches, games: normalizedGames });
}

export function buildClubRecords(input: {
  readonly players: ReadonlyArray<RecordPlayerInput>;
  readonly matches: ReadonlyArray<RecordMatchInput>;
  readonly games: ReadonlyArray<RecordGameInput>;
}): ClubRecordsResponse {
  const playerMap = new Map(input.players.map((p) => [p.id, p.nickname]));

  type MemberRow = {
    readonly member: RecordGameMemberInput;
    readonly game: RecordGameInput;
    readonly result: GameResult;
    readonly nickname: string;
  };

  const allMemberRows: MemberRow[] = [];
  const mvpAcc = new Map<string, { mvpCount: number; aceCount: number; totalGames: number }>();
  const gameEventsByPlayer = new Map<string, Array<{ result: GameResult; playedAt: Date }>>();

  for (const game of input.games) {
    const allMembers = game.teams.flatMap((team) => team.members);
    if (allMembers.length === 0) continue;

    const ranked = calculatePlayerRankings(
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
    const rankById = new Map(ranked.map((r) => [r.id, r.rank]));

    for (const team of game.teams) {
      const teamMinRank =
        team.members.length > 0 ? Math.min(...team.members.map((m) => rankById.get(m.id) ?? 10)) : 10;

      for (const member of team.members) {
        const nickname = playerMap.get(member.playerId);
        if (!nickname) continue;

        allMemberRows.push({ member, game, result: team.result, nickname });

        const rank = rankById.get(member.id) ?? allMembers.length;
        const isBest = rank === teamMinRank;
        const mvpEntry = mvpAcc.get(member.playerId) ?? { mvpCount: 0, aceCount: 0, totalGames: 0 };
        mvpEntry.totalGames += 1;
        if (isBest && team.result === GameResult.WIN) mvpEntry.mvpCount += 1;
        if (isBest && team.result === GameResult.LOSE) mvpEntry.aceCount += 1;
        mvpAcc.set(member.playerId, mvpEntry);

        const events = gameEventsByPlayer.get(member.playerId) ?? [];
        events.push({ result: team.result, playedAt: game.playedAt });
        gameEventsByPlayer.set(member.playerId, events);
      }
    }
  }

  const pickTopEntries = (
    rows: ReadonlyArray<MemberRow>,
    getValue: (row: MemberRow) => number,
    buildSubText?: (row: MemberRow) => string,
  ): SingleGameRecordEntry[] =>
    rows
      .filter((row) => getValue(row) > 0)
      .toSorted((a, b) => getValue(b) - getValue(a) || b.game.playedAt.getTime() - a.game.playedAt.getTime())
      .slice(0, TOP_LIMIT)
      .map((row) => ({
        playerId: row.member.playerId,
        playerNickname: row.nickname,
        hero: row.member.hero,
        value: getValue(row),
        map: row.game.map,
        playedAt: row.game.playedAt.toISOString(),
        matchId: row.game.matchId,
        gameNumber: row.game.gameNumber,
        result: row.result,
        hasFeedback: row.game.hasFeedback,
        subText: buildSubText?.(row),
      }));

  const rawSingleGameRecords: SingleGameRecordCategory[] = [
    {
      id: "kills",
      title: "단일 경기 최다 킬",
      description: "한 판에서 가장 많은 마무리 킬을 올린 기록",
      format: "integer",
      unit: "킬",
      entries: pickTopEntries(
        allMemberRows,
        (r) => r.member.kills,
        (r) => `${r.member.takedowns}처치 ${r.member.deaths}데스`,
      ),
    },
    {
      id: "heroDamage",
      title: "최고 영웅 딜량",
      description: "한 판에서 적 영웅에게 가장 많은 피해를 가한 기록",
      format: "number",
      unit: "",
      entries: pickTopEntries(allMemberRows, (r) => r.member.heroDamage),
    },
    {
      id: "siegeDamage",
      title: "최고 공성 딜량",
      description: "한 판에서 구조물·라인에 가장 많은 피해를 가한 기록",
      format: "number",
      unit: "",
      entries: pickTopEntries(allMemberRows, (r) => r.member.siegeDamage),
    },
    {
      id: "healingDone",
      title: "최고 치유량",
      description: "한 판에서 아군을 가장 많이 치유한 기록",
      format: "number",
      unit: "",
      entries: pickTopEntries(allMemberRows, (r) => r.member.healingDone),
    },
    {
      id: "damageTaken",
      title: "최고 탱킹 (받은 피해량)",
      description: "한 판에서 전선에서 가장 많은 피해를 받아낸 기록",
      format: "number",
      unit: "",
      entries: pickTopEntries(allMemberRows, (r) => r.member.damageTaken),
    },
    {
      id: "experience",
      title: "최다 경험치 기여",
      description: "한 판에서 팀 경험치를 가장 많이 수급한 기록",
      format: "number",
      unit: "",
      entries: pickTopEntries(allMemberRows, (r) => r.member.experienceContribution),
    },
    {
      id: "ccTime",
      title: "최장 적 CC 시간",
      description: "한 판에서 적 영웅을 가장 오래 제어(CC)한 기록",
      format: "seconds",
      unit: "초",
      entries: pickTopEntries(allMemberRows, (r) => r.member.timeCCdEnemyHeroes),
    },
    {
      id: "deathlessTakedowns",
      title: "노데스 최다 관여",
      description: "0데스로 살아남으며 가장 많은 처치에 관여한 기록",
      format: "integer",
      unit: "관여",
      entries: pickTopEntries(
        allMemberRows.filter((r) => r.member.deaths === 0),
        (r) => r.member.takedowns,
        (r) => `${r.member.kills}킬 0데스`,
      ),
    },
  ];
  const singleGameRecords = rawSingleGameRecords.filter((category) => category.entries.length > 0);

  // 최장 / 최단 경기
  const timedGames = input.games.filter((g) => g.gameLength > 0);
  const toDurationEntry = (game: RecordGameInput): GameDurationRecordEntry => {
    const winningTeam = game.teams.find((t) => t.result === GameResult.WIN);
    const winnerNicknames = (winningTeam?.members ?? [])
      .map((m) => playerMap.get(m.playerId))
      .filter((name): name is string => Boolean(name));
    return {
      gameLength: game.gameLength,
      map: game.map,
      playedAt: game.playedAt.toISOString(),
      matchId: game.matchId,
      gameNumber: game.gameNumber,
      hasFeedback: game.hasFeedback,
      winnerNicknames,
    };
  };

  const longestGames = timedGames
    .toSorted((a, b) => b.gameLength - a.gameLength || b.playedAt.getTime() - a.playedAt.getTime())
    .slice(0, TOP_LIMIT)
    .map(toDurationEntry);

  const shortestGames = timedGames
    .toSorted((a, b) => a.gameLength - b.gameLength || b.playedAt.getTime() - a.playedAt.getTime())
    .slice(0, TOP_LIMIT)
    .map(toDurationEntry);

  // 내전 연승 기록
  const matchEventsByPlayer = new Map<string, Array<{ result: GameResult; playedAt: Date }>>();
  for (const match of input.matches) {
    for (const team of match.teams) {
      const result = calculateGameResult(team.teamNumber, match.winnerTeamNumber);
      for (const member of team.members) {
        if (!playerMap.has(member.playerId)) continue;
        const list = matchEventsByPlayer.get(member.playerId) ?? [];
        list.push({ result, playedAt: match.playedAt });
        matchEventsByPlayer.set(member.playerId, list);
      }
    }
  }

  const matchWinStreaks = computeTopWinStreaks(matchEventsByPlayer, playerMap, TOP_LIMIT);
  const gameWinStreaks = computeTopWinStreaks(gameEventsByPlayer, playerMap, TOP_LIMIT);

  const mvpLeaders: PlayerMvpRecordEntry[] = Array.from(mvpAcc.entries(), ([playerId, stats]) => ({
    playerId,
    playerNickname: playerMap.get(playerId) ?? playerId,
    mvpCount: stats.mvpCount,
    aceCount: stats.aceCount,
    totalGames: stats.totalGames,
    mvpRate: stats.totalGames > 0 ? round((stats.mvpCount / stats.totalGames) * 100, 1) : 0,
  }))
    .filter((entry) => entry.mvpCount > 0)
    .toSorted((a, b) => b.mvpCount - a.mvpCount || b.mvpRate - a.mvpRate)
    .slice(0, 5);

  return {
    singleGameRecords,
    longestGames,
    shortestGames,
    matchWinStreaks,
    gameWinStreaks,
    mvpLeaders,
  };
}

function computeTopWinStreaks(
  eventsByPlayer: Map<string, Array<{ result: GameResult; playedAt: Date }>>,
  playerMap: Map<string, string>,
  limit: number,
): PlayerStreakRecordEntry[] {
  const bestByPlayer: PlayerStreakRecordEntry[] = [];

  for (const [playerId, events] of eventsByPlayer.entries()) {
    const nickname = playerMap.get(playerId);
    if (!nickname) continue;

    let currentCount = 0;
    let currentStart: Date | null = null;
    let bestCount = 0;
    let bestStart: Date | null = null;
    let bestEnd: Date | null = null;
    let bestEndedAtLast = false;

    for (let i = 0; i < events.length; i += 1) {
      const event = events[i];
      if (event.result === GameResult.WIN) {
        if (currentCount === 0) currentStart = event.playedAt;
        currentCount += 1;
        const isLast = i === events.length - 1;
        if (currentCount > bestCount || (currentCount === bestCount && isLast)) {
          bestCount = currentCount;
          bestStart = currentStart;
          bestEnd = event.playedAt;
          bestEndedAtLast = isLast;
        }
      } else {
        currentCount = 0;
        currentStart = null;
      }
    }

    if (bestCount >= 2 && bestStart && bestEnd) {
      bestByPlayer.push({
        playerId,
        playerNickname: nickname,
        count: bestCount,
        startedAt: bestStart.toISOString(),
        endedAt: bestEnd.toISOString(),
        isOngoing: bestEndedAtLast,
      });
    }
  }

  return bestByPlayer
    .toSorted((a, b) => b.count - a.count || b.endedAt.localeCompare(a.endedAt))
    .slice(0, limit);
}
