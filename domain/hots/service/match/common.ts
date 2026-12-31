import { GameResult } from "../../models";
import { PlayerStats, PlayerStatsSource } from "./types";

const DEFAULT_TAKE = 50;
const MAX_TAKE = 200;

export function parseTakeParam(input: string | null): number {
  if (!input) return DEFAULT_TAKE;
  const parsed = Number(input);
  if (!Number.isFinite(parsed)) return DEFAULT_TAKE;
  if (parsed <= 0) return DEFAULT_TAKE;
  return Math.min(Math.floor(parsed), MAX_TAKE);
}

export function toPlayerStats(source: PlayerStatsSource): PlayerStats {
  return {
    id: source.id,
    position: source.position,
    kills: source.kills,
    deaths: source.deaths,
    takedowns: source.takedowns,
    heroDamage: source.heroDamage,
    siegeDamage: source.siegeDamage,
    healingDone: source.healingDone,
    experienceContribution: source.experienceContribution,
    damageTaken: source.damageTaken,
    timeCCdEnemyHeroes: source.timeCCdEnemyHeroes,
    timeSpentDead: source.timeSpentDead,
    mercCampCaptures: source.mercCampCaptures,
    watchTowerCaptures: source.watchTowerCaptures,
  };
}

export function calculateGameResult(teamNumber: number, winnerTeamNumber: number | null): GameResult {
  if (winnerTeamNumber === null) {
    return GameResult.DRAW;
  }
  return teamNumber === winnerTeamNumber ? GameResult.WIN : GameResult.LOSE;
}

/**
 * 리플레이 진영이 원래 팀 번호와 뒤바뀐 판인지.
 * GameTeam.teamNumber와 Game.winnerTeamNumber는 진영 번호라서, 원래 팀 기준으로 보여주려면 이 값으로 바꿔야 한다.
 */
export function isSideSwapped(
  matchTeams: ReadonlyArray<{ readonly id: string; readonly teamNumber: number }>,
  gameTeams: ReadonlyArray<{ readonly teamNumber: number; readonly sourceMatchTeamId: string }>,
): boolean {
  return gameTeams.some((gameTeam) =>
    matchTeams.some(
      (matchTeam) => matchTeam.id === gameTeam.sourceMatchTeamId && matchTeam.teamNumber !== gameTeam.teamNumber,
    ),
  );
}

/** 1번과 2번을 맞바꾼다. 무승부(null)는 그대로 둔다 */
export function swapTeamNumber(teamNumber: number): number;
export function swapTeamNumber(teamNumber: number | null): number | null;
export function swapTeamNumber(teamNumber: number | null): number | null {
  return teamNumber === null ? null : 3 - teamNumber;
}
