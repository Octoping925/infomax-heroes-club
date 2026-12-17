import { HERO_CATALOG } from "@/domain/hots/constants/hero-catalog";
import type { Hero } from "@/domain/hots/models";

export interface GameTimelineSample {
  /** GatesOpen 기준 경과 시간(초) */
  readonly seconds: number;
  readonly team1Level: number;
  readonly team2Level: number;
  readonly team1Xp: number;
  readonly team2Xp: number;
}

export interface GameTimelineKill {
  /** GatesOpen 기준 경과 시간(초) */
  readonly seconds: number;
  /** 처치를 기록한 팀 (1 또는 2) */
  readonly killerTeam: 1 | 2;
  /** 처치된 영웅 (기록이 있을 때만) */
  readonly victimHero?: Hero;
}

export interface GameTimeline {
  readonly samples: ReadonlyArray<GameTimelineSample>;
  readonly kills: ReadonlyArray<GameTimelineKill>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isHeroKey(value: unknown): value is Hero {
  return typeof value === "string" && value in HERO_CATALOG;
}

/** DB에 저장된 JSONB 값을 안전한 GameTimeline으로 파싱한다. 유효하지 않으면 null을 반환한다. */
export function parseStoredGameTimeline(value: unknown): GameTimeline | null {
  if (!isRecord(value) || !Array.isArray(value.samples) || !Array.isArray(value.kills)) {
    return null;
  }

  const samples: GameTimelineSample[] = [];
  for (const raw of value.samples) {
    if (
      !isRecord(raw) ||
      !isNonNegativeInt(raw.seconds) ||
      !isNonNegativeInt(raw.team1Level) ||
      !isNonNegativeInt(raw.team2Level) ||
      !isNonNegativeInt(raw.team1Xp) ||
      !isNonNegativeInt(raw.team2Xp)
    ) {
      return null;
    }
    samples.push({
      seconds: raw.seconds,
      team1Level: raw.team1Level,
      team2Level: raw.team2Level,
      team1Xp: raw.team1Xp,
      team2Xp: raw.team2Xp,
    });
  }

  const kills: GameTimelineKill[] = [];
  for (const raw of value.kills) {
    if (!isRecord(raw) || !isNonNegativeInt(raw.seconds) || (raw.killerTeam !== 1 && raw.killerTeam !== 2)) {
      return null;
    }
    kills.push({
      seconds: raw.seconds,
      killerTeam: raw.killerTeam,
      ...(isHeroKey(raw.victimHero) ? { victimHero: raw.victimHero } : {}),
    });
  }

  if (samples.length === 0 && kills.length === 0) {
    return null;
  }

  return { samples, kills };
}
