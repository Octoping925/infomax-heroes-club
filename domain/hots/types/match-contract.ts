import type { GameMap, Hero, HeroRole, GameResult, MatchType, Talent } from "@/domain/hots/models";
import type { GameTimeline } from "./game-timeline";

export type { GameTimeline, GameTimelineKill, GameTimelineSample } from "./game-timeline";

export type MatchHistoryPlayer = {
  readonly id: string;
  readonly name: string;
  readonly nickname: string;
};

export type MatchHistoryMatchTeam = {
  readonly id: string;
  readonly teamNumber: number;
  readonly leader: MatchHistoryPlayer;
  readonly members: ReadonlyArray<MatchHistoryPlayer>;
};

export type MatchHistoryGameTeamMember = {
  id: string;
  player: MatchHistoryPlayer;
  position: HeroRole;
  hero: Hero;
  talents: ReadonlyArray<Talent>;
  kills: number;
  deaths: number;
  takedowns: number;
  heroDamage: number;
  siegeDamage: number;
  healingDone: number;
  experienceContribution: number;
  damageTaken: number;
  timeCCdEnemyHeroes: number;
  timeSpentDead: number;
  mercCampCaptures: number;
  watchTowerCaptures: number;
  rank: number;
  rankScore: number;
  /** 양 팀 밴픽 전체 진행 순서. 리플레이에 기록이 없으면 null */
  draftOrder: number | null;
};

export type MatchHistoryGameTeamBan = {
  readonly banOrder: number;
  readonly hero: Hero;
  readonly draftOrder: number | null;
};

export type MatchHistoryGameTeam = {
  readonly id: string;
  readonly teamNumber: number;
  readonly result: GameResult;
  readonly teamLevel: number;
  readonly members: MatchHistoryGameTeamMember[];
  readonly bans: MatchHistoryGameTeamBan[];
};

export type MatchHistoryGame = {
  readonly id: string;
  readonly gameNumber: number;
  readonly gameLength: number;
  readonly map: GameMap;
  readonly winnerTeamNumber: number | null;
  /** 경기 또는 밴픽 피드백이 있는지. 본문은 /api/matches/[matchId]/feedback에서 가져온다. */
  readonly hasFeedback: boolean;
  /** 리플레이에서 추출한 경기 시계열(레벨·경험치·킬). 과거 경기·수동 입력은 null */
  readonly timeline?: GameTimeline | null;
  readonly teams: MatchHistoryGameTeam[];
};

export type MatchHighlightItem = {
  readonly id: string;
  readonly seconds: number;
  readonly note: string | null;
  readonly createdAt: string;
};

export type MatchHistoryItem = {
  readonly id: string;
  readonly playedAt: string;
  readonly type: MatchType;
  readonly winnerTeamNumber: number | null;
  readonly youtubeUrl: string | null;
  readonly highlights: ReadonlyArray<MatchHighlightItem>;
  /** 총평이나 판별 피드백이 하나라도 있는지. */
  readonly hasFeedback: boolean;
  readonly teams: MatchHistoryMatchTeam[];
  readonly games: MatchHistoryGame[];
};


/** 판별 피드백. 본문이 있는 칸만 들어간다. */
export type GameFeedback = {
  readonly feedback?: string;
  readonly draftFeedback?: string;
};

/** 내전 하나의 피드백 묶음(총평 + 판별 경기·밴픽 피드백). */
export type MatchFeedback = {
  readonly summary: string | null;
  readonly games: Readonly<Record<string, GameFeedback>>;
};

export type FeedbackTarget = "summary" | "game" | "draft";
