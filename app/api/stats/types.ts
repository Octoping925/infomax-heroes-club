import { GameMap, GameResult, Hero, HeroRole, MatchType, Talent } from "@domain/hots/models";
import { round } from "es-toolkit";

/** 승률 통계 기본 타입 */
export interface WinRateStats {
  readonly totalGames: number;
  readonly wins: number;
  readonly losses: number;
  readonly draws: number;
  readonly winRate: number; // 0 ~ 100
}

/** 퍼포먼스 리더보드 개별 선수 항목 */
export interface PlayerPerformanceRankingItem extends PlayerPerformanceMetrics {
  readonly playerId: string;
  readonly playerName: string;
  readonly playerNickname: string;
  readonly winRate: number;
  readonly primaryRole: HeroRole | null;
  readonly signatureHero: Hero | null;
}

/** 퍼포먼스 리더보드 응답 */
export interface PerformanceLeaderboardResponse {
  readonly players: ReadonlyArray<PlayerPerformanceRankingItem>;
  readonly clubAverage: PlayerPerformanceMetrics;
}

/** 플레이어 승률 응답 */
export interface PlayerWinRateResponse extends WinRateStats {
  readonly playerId: string;
  readonly playerName: string;
  readonly playerNickname: string;
}

/** 영웅 승률 응답 */
export interface HeroWinRateResponse extends WinRateStats {
  readonly hero: Hero;
}

export interface HeroDuoSignaturePair {
  readonly playerAId: string;
  readonly playerANickname: string;
  readonly playerBId: string;
  readonly playerBNickname: string;
  readonly wins: number;
  readonly losses: number;
  readonly totalGames: number;
}

/** 영웅 듀오(같은 팀) 승률 응답 (게임 단위) */
export interface HeroDuoWinRateResponse extends WinRateStats {
  readonly heroA: Hero;
  readonly heroB: Hero;
  readonly heroABaseWinRate: number;
  readonly heroBBaseWinRate: number;
  readonly expectedWinRate: number;
  readonly synergyLift: number;
  readonly conservativeScore: number;
  readonly signaturePair: HeroDuoSignaturePair | null;
}

/** 플레이어의 맵별 영웅 승률 응답 */
export interface PlayerHeroMapWinRateResponse {
  readonly map: GameMap;
  readonly heroStats: ReadonlyArray<HeroWinRateResponse>;
}

/** 플레이어의 영웅별 승률 응답 */
export interface PlayerHeroWinRateResponse {
  readonly playerId: string;
  readonly playerName: string;
  readonly playerNickname: string;
  readonly heroStats: ReadonlyArray<HeroWinRateResponse>;
  readonly heroStatsByMap: ReadonlyArray<PlayerHeroMapWinRateResponse>;
}

export type PlayerFormResult = "WIN" | "LOSE" | "DRAW";

export interface PlayerFormPointResponse {
  readonly gameId: string;
  readonly playedAt: string;
  readonly gameNumber: number;
  readonly map: GameMap;
  readonly hero: Hero;
  readonly result: PlayerFormResult;
  readonly kills: number;
  readonly deaths: number;
  readonly takedowns: number;
  readonly dpm: number;
}

export interface PlayerFormTrendResponse {
  readonly playerId: string;
  readonly playerName: string;
  readonly playerNickname: string;
  readonly totalGames: number;
  readonly points: ReadonlyArray<PlayerFormPointResponse>;
}

export interface PlayerOverallWinRateResponse {
  readonly playerId: string;
  readonly playerName: string;
  readonly playerNickname: string;
  readonly matchStats: WinRateStats;
  readonly gameStats: WinRateStats;
  /** 가장 최근 내전 결과의 연속 횟수 (기간 필터 기준) */
  readonly matchStreak: { readonly result: GameResult | null; readonly count: number };
}

/** 팀 변경 승률 응답 */
export interface TeamSwitchWinRateResponse {
  readonly playerId: string;
  readonly playerName: string;
  readonly playerNickname: string;
  readonly originalTeamStats: WinRateStats;
  readonly switchedTeamStats: WinRateStats;
  readonly switchedWinRateDiff: number; // 팀 변경 시 승률 차이
}

export type HeroTierLabel = "OP" | "1티어" | "2티어" | "3티어" | "4티어" | "5티어";

export interface HeroTierResponse {
  readonly hero: Hero;
  readonly tier: HeroTierLabel;
  readonly isHoneyPick: boolean;
  readonly honeyScore: number;
  readonly tierScore: number;
  readonly pickCount: number;
  readonly banCount: number;
  readonly wins: number;
  readonly losses: number;
  readonly draws: number;
  readonly pickRate: number;
  readonly banRate: number;
  readonly pickWinRate: number;
}

export interface HeroCounterPickItemResponse {
  readonly opponentHero: Hero;
  readonly games: number;
  readonly wins: number;
  readonly losses: number;
  readonly draws: number;
  readonly winRate: number;
  /** baseWinRate - winRate (양수면 상대에게 약함) */
  readonly dropPercentPoint: number;
}

export interface DraftHeroMaster {
  readonly playerId: string;
  readonly playerNickname: string;
  readonly games: number;
  readonly wins: number;
  readonly losses: number;
  readonly winRate: number;
}

export interface HeroCounterPickResponse {
  readonly hero: Hero;
  readonly totalGames: number;
  readonly wins: number;
  readonly losses: number;
  readonly draws: number;
  readonly baseWinRate: number;
  readonly banCount: number;
  readonly masters: ReadonlyArray<DraftHeroMaster>;
  /** 이 영웅이 약한 상대 (카운터 당하는 픽) */
  readonly counters: ReadonlyArray<HeroCounterPickItemResponse>;
  /** 이 영웅이 강한 상대 (잘 잡는 먹잇감) */
  readonly strongAgainst: ReadonlyArray<HeroCounterPickItemResponse>;
}

export interface DraftMatchupEdge {
  readonly hero: Hero;
  readonly opponentHero: Hero;
  readonly games: number;
  readonly wins: number;
  readonly losses: number;
  readonly winRate: number;
  /** winRate - heroBaseWinRate (양수면 hero가 opponentHero 상대로 강함) */
  readonly deltaPercentPoint: number;
}

export interface DraftSynergyEdge {
  readonly heroA: Hero;
  readonly heroB: Hero;
  readonly games: number;
  readonly wins: number;
  readonly losses: number;
  readonly winRate: number;
  readonly synergyLift: number;
}

export interface DraftMapHeroStat {
  readonly map: GameMap;
  readonly hero: Hero;
  readonly games: number;
  readonly wins: number;
  readonly losses: number;
  readonly winRate: number;
}

export interface DraftHelperResponse {
  readonly heroes: ReadonlyArray<HeroCounterPickResponse>;
  readonly matchups: ReadonlyArray<DraftMatchupEdge>;
  readonly synergies: ReadonlyArray<DraftSynergyEdge>;
  readonly mapStats: ReadonlyArray<DraftMapHeroStat>;
}

/** 맵별 플레이어 승률 응답 */
export interface MapPlayerWinRateResponse {
  readonly map: GameMap;
  readonly playerStats: ReadonlyArray<PlayerWinRateResponse>;
}

/** 맵별 영웅 승률 응답 */
export interface MapHeroWinRateResponse {
  readonly map: GameMap;
  readonly heroStats: HeroWinRateResponse[];
}

export type DuoSortMode = "conservative" | "winRate" | "synergy" | "games";
export type DuoOrderMode = "best" | "worst";
export type RecentResultChar = "W" | "L" | "D";

/** 2인 조합(듀오) 승률 응답 (매치/게임 단위) */
export interface FantasyDuoWinRateResponse extends WinRateStats {
  readonly playerA: {
    readonly playerId: string;
    readonly playerName: string;
    readonly playerNickname: string;
    readonly primaryRole: HeroRole | null;
    readonly individualWinRate: number;
  };
  readonly playerB: {
    readonly playerId: string;
    readonly playerName: string;
    readonly playerNickname: string;
    readonly primaryRole: HeroRole | null;
    readonly individualWinRate: number;
  };
  readonly expectedWinRate: number;
  readonly synergyLift: number;
  readonly conservativeScore: number;
  readonly recent5: ReadonlyArray<RecentResultChar>;
}

// ============================================
// Rivalry (라이벌리)
// ============================================

export type RivalryLabelType = "DESTINED_RIVAL" | "NEMESIS";

export interface RivalryLabel {
  readonly type: RivalryLabelType;
  /**
   * UI에 바로 보여줄 라벨 텍스트(한국어)
   * - 예: "숙명의 라이벌", "천적: B → A"
   */
  readonly text: string;
}

export type RivalryRecentResult = "A" | "B" | "D";

export interface RivalrySide {
  readonly playerId: string;
  readonly playerName: string;
  readonly playerNickname: string;
  readonly wins: number;
  readonly losses: number;
  readonly draws: number;
  /** 0 ~ 100 */
  readonly winRate: number;
}

export interface RivalryHeroPick {
  readonly hero: Hero;
  readonly count: number;
}

export interface RivalryScoreBreakdown {
  /** 맞대결 횟수(매치 단위) */
  readonly matchesCount: number;
  /** 0 ~ 1 */
  readonly countScore: number;
  /** 0 ~ 1 (50:50에 가까울수록 1) */
  readonly balance: number;
  /** 0 ~ 1 (최근성 + 최근 5경기 가중) */
  readonly recency: number;
  /** 0 ~ 1 (퍼포먼스 격차가 작을수록 1) */
  readonly performanceCloseness: number;
  /** 0 ~ 1 (가중치 적용 후) */
  readonly rawScore: number;
}

export interface RivalryHeadToHeadPerf {
  readonly playerAKda: number | null;
  readonly playerBKda: number | null;
  readonly playerADmgShare: number | null;
  readonly playerBDmgShare: number | null;
}

export interface RivalryTopMap {
  readonly map: GameMap;
  readonly games: number;
  readonly winsA: number;
  readonly winsB: number;
  readonly draws: number;
}

export interface RivalryCardResponse {
  /** pair의 안정적인 키 (playerId 기반, A|B는 정렬된 순서) */
  readonly id: string;
  readonly score: number; // 0 ~ 100
  readonly labels: ReadonlyArray<RivalryLabel>;
  readonly playerA: RivalrySide;
  readonly playerB: RivalrySide;
  readonly recent5: {
    readonly winsA: number;
    readonly winsB: number;
    readonly draws: number;
    readonly sequence: ReadonlyArray<RivalryRecentResult>;
  };
  readonly topHeroes: {
    readonly playerA: ReadonlyArray<RivalryHeroPick>;
    readonly playerB: ReadonlyArray<RivalryHeroPick>;
  };
  readonly headToHeadPerf: RivalryHeadToHeadPerf;
  readonly topMap: RivalryTopMap | null;
  /** 자동 생성된 한국어 멘트 */
  readonly comment: string;
  readonly breakdown: RivalryScoreBreakdown;
  /** ISO string */
  readonly lastPlayedAt: string;
}

export interface RivalryListResponse {
  readonly generatedAt: string; // ISO string
  readonly params: {
    readonly minMatches: number;
    readonly limit: number;
    readonly takeMatches: number;
    readonly includeInsufficientSample: boolean;
    readonly year?: number;
  };
  readonly hottest: RivalryCardResponse | null;
  readonly items: ReadonlyArray<RivalryCardResponse>;
}

export interface TeamingWindowStats {
  readonly encounterMatches: number;
  readonly sameTeamMatches: number;
  /** 0 ~ 100 */
  readonly sameTeamRate: number;
  readonly sameTeamWins: number;
  readonly sameTeamLosses: number;
  readonly sameTeamDraws: number;
  /** 0 ~ 100, 같은 팀이었던 매치 기준(무승부는 0.5승) */
  readonly sameTeamWinRate: number;
}

export interface TeamingHeadToHeadStats {
  readonly matches: number;
  readonly playerAWins: number;
  readonly playerBWins: number;
  readonly draws: number;
}

export interface TeamingPairStatResponse {
  readonly playerAId: string;
  readonly playerBId: string;
  readonly allTime: TeamingWindowStats;
  readonly recent6: TeamingWindowStats;
  readonly headToHead: TeamingHeadToHeadStats;
}

export interface PlayerRoleStatResponse {
  readonly role: HeroRole;
  readonly games: number;
  /** 0 ~ 100 */
  readonly rate: number;
}

export interface TeamingPlayerProfileResponse {
  readonly playerId: string;
  readonly playerName: string;
  readonly playerNickname: string;
  readonly withdrawnAt?: string | null;
  readonly totalMatches: number;
  /** 0 ~ 100 */
  readonly allTimeWinRate: number;
  /** 0 ~ 100, 최근 recentMatchCount 내 개인 참여 경기 기준 */
  readonly recentWinRate: number;
  readonly recentGames: number;
  /** 0 ~ 100 */
  readonly lunchWinRate: number;
  readonly lunchMatches: number;
  /** 0 ~ 100 */
  readonly dinnerWinRate: number;
  readonly dinnerMatches: number;
  readonly primaryRole: HeroRole | null;
  readonly flexibility: number;
  readonly roleStats: ReadonlyArray<PlayerRoleStatResponse>;
}

export interface TeamComposerResponse {
  readonly generatedAt: string;
  readonly recentMatchCount: number;
  readonly defaultCandidateIds: ReadonlyArray<string>;
  readonly players: ReadonlyArray<TeamingPlayerProfileResponse>;
  readonly pairs: ReadonlyArray<TeamingPairStatResponse>;
}

// ============================================
// Personal Overview (개인 통계 통합)
// ============================================

export type PlayerStyleTagKey =
  | "TARGET_BANNED"
  | "SURVIVOR"
  | "XP_SWEEPER"
  | "ALL_ROUNDER"
  | "ONE_TRICK"
  | "ACE_COLLECTOR"
  | "LEADER_BUFF"
  | "LUNCH_SPECIALIST"
  | "DINNER_SPECIALIST";

export interface PlayerStyleTag {
  readonly key: PlayerStyleTagKey;
  readonly label: string;
  readonly description: string;
}

export interface PlayerStandingInfo {
  readonly score: number;
  readonly rank: number | null;
  readonly totalRankedPlayers: number;
  readonly nextTierLabel: string | null;
  readonly pointsToNextTier: number | null;
}

export interface PlayerPerformanceMetrics {
  readonly totalGames: number;
  readonly timedGames: number;
  readonly averageKills: number;
  readonly averageDeaths: number;
  readonly averageTakedowns: number;
  readonly kda: number;
  readonly killParticipation: number | null;
  readonly averageOpRank: number;
  readonly mvpCount: number;
  readonly aceCount: number;
  readonly mvpRate: number;
  readonly aceRate: number;
  readonly deadTimeRatio: number | null;
  readonly averageHeroDamage: number;
  readonly averageSiegeDamage: number;
  readonly averageHealingDone: number;
  readonly averageDamageTaken: number;
  readonly averageExperienceContribution: number;
  readonly averageTimeCCd: number;
  readonly averageMercCamps: number;
  readonly averageRegenGlobes: number;
  readonly heroDamagePerMin: number | null;
  readonly siegeDamagePerMin: number | null;
  readonly healingDonePerMin: number | null;
  readonly damageTakenPerMin: number | null;
  readonly experiencePerMin: number | null;
  readonly ccPerMin: number | null;
}

export interface PlayerClubComparison {
  readonly clubAverage: PlayerPerformanceMetrics;
  readonly percentiles: {
    readonly averageOpRank: number | null;
    readonly killParticipation: number | null;
    readonly deadTimeRatio: number | null;
    readonly heroDamagePerMin: number | null;
    readonly siegeDamagePerMin: number | null;
    readonly healingDonePerMin: number | null;
    readonly damageTakenPerMin: number | null;
    readonly experiencePerMin: number | null;
    readonly ccPerMin: number | null;
  };
}

export interface PlayerRoleSummary extends WinRateStats {
  readonly role: HeroRole;
  readonly share: number;
  readonly averageOpRank: number;
  readonly kda: number;
}

export interface PlayerHeroMasteryItem extends WinRateStats {
  readonly hero: Hero;
  readonly conservativeWinRate: number;
  readonly primaryRole: HeroRole;
  readonly averageKills: number;
  readonly averageDeaths: number;
  readonly averageTakedowns: number;
  readonly kda: number;
  readonly averageOpRank: number;
  readonly averageHeroDamage: number;
  readonly averageHealingDone: number;
  readonly averageDamageTaken: number;
  readonly averageExperienceContribution: number;
  readonly mvpCount: number;
  readonly aceCount: number;
}

export interface PlayerHeroMasteryByMap {
  readonly map: GameMap;
  readonly heroStats: ReadonlyArray<PlayerHeroMasteryItem>;
}

export interface PlayerMapRecordItem extends WinRateStats {
  readonly map: GameMap;
  readonly conservativeWinRate: number;
  readonly topHeroes: ReadonlyArray<{
    readonly hero: Hero;
    readonly totalGames: number;
    readonly winRate: number;
  }>;
}

export interface PlayerRecentGameItem {
  readonly gameId: string;
  readonly matchId: string;
  readonly playedAt: string;
  readonly matchType: MatchType;
  readonly gameNumber: number;
  readonly map: GameMap;
  readonly hero: Hero;
  readonly position: HeroRole;
  readonly result: GameResult;
  readonly kills: number;
  readonly deaths: number;
  readonly takedowns: number;
  readonly heroDamage: number;
  readonly healingDone: number;
  readonly damageTaken: number;
  readonly dpm: number;
  readonly opRank: number;
  readonly opRankScore: number;
  readonly isMvp: boolean;
  readonly isAce: boolean;
  readonly hasFeedback: boolean;
}

export interface PlayerRelationSummaryItem {
  readonly playerId: string;
  readonly playerName: string;
  readonly playerNickname: string;
  readonly totalMatches: number;
  readonly wins: number;
  readonly losses: number;
  readonly draws: number;
  readonly winRate: number;
}

export interface PlayerTargetBanItem {
  readonly hero: Hero;
  readonly banCount: number;
  readonly banRate: number;
  readonly playerGames: number;
  readonly playerWinRate: number;
}

export interface PlayerOverviewResponse {
  readonly playerId: string;
  readonly playerName: string;
  readonly playerNickname: string;
  readonly withdrawnAt: string | null;
  readonly standing: PlayerStandingInfo;
  readonly primaryRole: HeroRole | null;
  readonly styleTags: ReadonlyArray<PlayerStyleTag>;
  readonly matchStats: WinRateStats;
  readonly gameStats: WinRateStats;
  readonly matchStreak: { readonly result: GameResult | null; readonly count: number };
  readonly situationStats: {
    readonly lunch: WinRateStats;
    readonly dinner: WinRateStats;
    readonly leader: WinRateStats;
    readonly member: WinRateStats;
    readonly switchedTeam: WinRateStats;
    readonly originalTeam: WinRateStats;
  };
  readonly roleStats: ReadonlyArray<PlayerRoleSummary>;
  readonly performance: PlayerPerformanceMetrics;
  readonly clubComparison: PlayerClubComparison;
  readonly performanceByRole: Partial<Record<HeroRole, PlayerPerformanceMetrics>>;
  readonly clubComparisonByRole: Partial<Record<HeroRole, PlayerClubComparison>>;
  readonly heroStats: ReadonlyArray<PlayerHeroMasteryItem>;
  readonly heroStatsByMap: ReadonlyArray<PlayerHeroMasteryByMap>;
  readonly mapStats: ReadonlyArray<PlayerMapRecordItem>;
  readonly recentGames: ReadonlyArray<PlayerRecentGameItem>;
  readonly insights: {
    readonly bestTeammates: ReadonlyArray<PlayerRelationSummaryItem>;
    readonly toughOpponents: ReadonlyArray<PlayerRelationSummaryItem>;
    readonly targetBans: ReadonlyArray<PlayerTargetBanItem>;
    readonly draftOrder: {
      readonly early: WinRateStats;
      readonly late: WinRateStats;
    } | null;
  };
}

export interface PlayerHeroTalentBuildItem extends WinRateStats {
  readonly signature: string;
  readonly talents: ReadonlyArray<Talent>;
  readonly matchesGlobalMeta: boolean;
  readonly lastPlayedAt: string;
}

export interface PlayerHeroTalentsResponse {
  readonly playerId: string;
  readonly playerNickname: string;
  readonly hero: Hero;
  readonly totalTalentGames: number;
  readonly builds: ReadonlyArray<PlayerHeroTalentBuildItem>;
  readonly globalMetaPatch: string | null;
}

// ============================================
// Hall of Fame / Records (명예의 전당)
// ============================================

export interface SingleGameRecordEntry {
  readonly playerId: string;
  readonly playerNickname: string;
  readonly hero: Hero;
  readonly value: number;
  readonly map: GameMap;
  readonly playedAt: string;
  readonly matchId: string;
  readonly gameNumber: number;
  readonly result: GameResult;
  readonly hasFeedback: boolean;
  readonly subText?: string;
}

export interface SingleGameRecordCategory {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly format: "number" | "integer" | "seconds";
  readonly unit: string;
  readonly entries: ReadonlyArray<SingleGameRecordEntry>;
}

export interface GameDurationRecordEntry {
  readonly gameLength: number;
  readonly map: GameMap;
  readonly playedAt: string;
  readonly matchId: string;
  readonly gameNumber: number;
  readonly hasFeedback: boolean;
  readonly winnerNicknames: ReadonlyArray<string>;
}

export interface PlayerStreakRecordEntry {
  readonly playerId: string;
  readonly playerNickname: string;
  readonly count: number;
  readonly startedAt: string;
  readonly endedAt: string;
  readonly isOngoing: boolean;
}

export interface PlayerMvpRecordEntry {
  readonly playerId: string;
  readonly playerNickname: string;
  readonly mvpCount: number;
  readonly aceCount: number;
  readonly totalGames: number;
  readonly mvpRate: number;
}

export interface ClubRecordsResponse {
  readonly singleGameRecords: ReadonlyArray<SingleGameRecordCategory>;
  readonly longestGames: ReadonlyArray<GameDurationRecordEntry>;
  readonly shortestGames: ReadonlyArray<GameDurationRecordEntry>;
  readonly matchWinStreaks: ReadonlyArray<PlayerStreakRecordEntry>;
  readonly gameWinStreaks: ReadonlyArray<PlayerStreakRecordEntry>;
  readonly mvpLeaders: ReadonlyArray<PlayerMvpRecordEntry>;
}

// ============================================
// Player 1:1 Compare (1:1 선수 비교)
// ============================================

export interface PlayerCompareRelationResponse {
  readonly playerAId: string;
  readonly playerBId: string;
  readonly headToHead: {
    readonly matches: number;
    readonly winsA: number;
    readonly winsB: number;
    readonly draws: number;
    readonly winRateA: number;
    readonly winRateB: number;
    readonly recent5: ReadonlyArray<RivalryRecentResult>;
  };
  readonly sameTeam: {
    readonly matches: number;
    readonly wins: number;
    readonly losses: number;
    readonly draws: number;
    readonly winRate: number;
    readonly expectedWinRate: number;
    readonly synergyLift: number;
    readonly recent5: ReadonlyArray<RecentResultChar>;
  };
  readonly topOpponentMap: RivalryTopMap | null;
}

/**
 * 평균을 계산하는 유틸리티 함수
 */
export function calculateAverage(total: number, count: number): number {
  if (count === 0) return 0;
  return round(total / count, 2);
}
