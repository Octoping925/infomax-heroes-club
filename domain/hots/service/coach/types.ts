import type { WinRateStats } from "@/domain/hots/service/record-stats";
import type { GameMap, GameResult, Hero, HeroRole, MatchType } from "@/domain/hots/models";
import type { HeroMetaGrade } from "@/domain/hots/service/hero-meta/hero-meta-tier";
import type { CoachDraftStep } from "./resolvers";

// ============================================
// 1. Catalog (/api/coach/catalog)
// ============================================

export interface CoachCatalogPlayerHero {
  readonly hero: Hero;
  readonly nameKo: string;
  readonly games: number;
  readonly winRate: number | null;
}

export interface CoachCatalogPlayer {
  readonly nickname: string;
  readonly totalGames: number;
  readonly winRate: number | null;
  readonly primaryRole: HeroRole | null;
  readonly primaryRoleNameKo: string | null;
  readonly topHeroes: ReadonlyArray<CoachCatalogPlayerHero>;
}

export interface CoachCatalogMap {
  readonly map: GameMap;
  readonly nameKo: string;
  readonly scrimGames: number;
}

export interface CoachCatalogHero {
  readonly hero: Hero;
  readonly nameKo: string;
  readonly role: HeroRole;
  readonly roleNameKo: string;
}

export interface CoachCatalogRole {
  readonly role: HeroRole;
  readonly nameKo: string;
}

export interface CoachCatalogResponse {
  readonly generatedAt: string;
  readonly year: number | null;
  readonly players: ReadonlyArray<CoachCatalogPlayer>;
  readonly maps: ReadonlyArray<CoachCatalogMap>;
  readonly heroes: ReadonlyArray<CoachCatalogHero>;
  readonly roles: ReadonlyArray<CoachCatalogRole>;
}

// ============================================
// 2. Matchup Brief (/api/coach/matchup)
// ============================================

export interface CoachMatchupRequest {
  readonly allyNicknames: ReadonlyArray<string>;
  readonly enemyNicknames: ReadonlyArray<string>;
  readonly maps: ReadonlyArray<string>;
}

export interface CoachHeroStatSummary extends WinRateStats {
  readonly hero: Hero;
  readonly heroNameKo: string;
  readonly role: HeroRole;
  readonly roleNameKo: string;
  readonly averageHeroDamage: number;
  readonly averageDpm: number;
  readonly lastPlayedAt: string | null;
}

export interface CoachPlayerMapHeroPool {
  readonly map: GameMap;
  readonly mapNameKo: string;
  readonly games: number;
  readonly wins: number;
  readonly losses: number;
  readonly winRate: number | null;
  readonly heroes: ReadonlyArray<CoachHeroStatSummary>;
}

export interface CoachPlayerTargetBanSummary {
  readonly hero: Hero;
  readonly heroNameKo: string;
  readonly totalBans: number;
  readonly mapBans: number;
}

export interface CoachMatchupPlayerBrief {
  readonly nickname: string;
  readonly overallStats: WinRateStats;
  readonly recentStats: WinRateStats;
  readonly primaryRole: HeroRole | null;
  readonly primaryRoleNameKo: string | null;
  readonly roleStats: ReadonlyArray<{
    readonly role: HeroRole;
    readonly roleNameKo: string;
    readonly games: number;
    readonly rate: number;
  }>;
  readonly signatureHeroes: ReadonlyArray<CoachHeroStatSummary>;
  readonly selectedMapPools: ReadonlyArray<CoachPlayerMapHeroPool>;
  readonly targetBansReceived: ReadonlyArray<CoachPlayerTargetBanSummary>;
}

export interface CoachMatchupTeamBrief {
  readonly side: "ALLY" | "ENEMY";
  readonly roster: ReadonlyArray<CoachMatchupPlayerBrief>;
  readonly averageOverallWinRate: number | null;
  readonly averageRecentWinRate: number | null;
  readonly roleCoverage: ReadonlyArray<{
    readonly role: HeroRole;
    readonly roleNameKo: string;
    readonly playerCount: number;
    readonly specialists: ReadonlyArray<string>;
  }>;
  readonly missingRoles: ReadonlyArray<HeroRole>;
  readonly preferredMaps: ReadonlyArray<{
    readonly map: GameMap;
    readonly mapNameKo: string;
    readonly averageWinRate: number;
    readonly qualifiedPlayerCount: number;
    readonly standoutPlayers: ReadonlyArray<string>;
  }>;
  readonly weakMaps: ReadonlyArray<{
    readonly map: GameMap;
    readonly mapNameKo: string;
    readonly averageWinRate: number;
    readonly qualifiedPlayerCount: number;
    readonly standoutPlayers: ReadonlyArray<string>;
  }>;
  readonly synergyPairs: ReadonlyArray<{
    readonly playerA: string;
    readonly playerB: string;
    readonly encounterMatches: number;
    readonly sameTeamMatches: number;
    readonly sameTeamRate: number;
    readonly sameTeamWinRate: number | null;
  }>;
  readonly summaryLines: ReadonlyArray<string>;
}

export interface CoachHeroRecommendation {
  readonly hero: Hero;
  readonly heroNameKo: string;
  readonly role: HeroRole;
  readonly roleNameKo: string;
  readonly playerNicknames: ReadonlyArray<string>;
  readonly samplePlayers: number;
  readonly totalGames: number;
  readonly averageWinRate: number;
  readonly source: "MAP" | "OVERALL";
  readonly scrimBanCount: number;
  readonly scrimMapBanCount: number;
  readonly metaTier: HeroMetaGrade | null;
  readonly metaWinRate: number | null;
  readonly metaBanRate: number | null;
  readonly reason: string;
}

export interface CoachMapFeedbackSnippet {
  readonly playedAt: string;
  readonly gameNumber: number;
  readonly winnerTeamNumber: number | null;
  readonly draftFeedback: string | null;
  readonly feedback: string | null;
  readonly teams: ReadonlyArray<{
    readonly teamNumber: number;
    readonly result: GameResult;
    readonly bans: ReadonlyArray<string>;
    readonly picks: ReadonlyArray<{
      readonly nickname: string;
      readonly hero: Hero;
      readonly heroNameKo: string;
      readonly role: HeroRole;
    }>;
  }>;
}

export interface CoachSelectedMapPlan {
  readonly map: GameMap;
  readonly mapNameKo: string;
  readonly allyAverageWinRate: number | null;
  readonly enemyAverageWinRate: number | null;
  readonly edge: number | null;
  readonly advantage: "ALLY_HOME" | "EVEN" | "ENEMY_HOME";
  readonly metaSource: "MAP" | "OVERALL" | "NONE";
  readonly allyStandouts: ReadonlyArray<string>;
  readonly enemyStandouts: ReadonlyArray<string>;
  readonly recommendedBans: ReadonlyArray<CoachHeroRecommendation>;
  readonly recommendedPicks: ReadonlyArray<CoachHeroRecommendation>;
  readonly recentMapFeedbacks: ReadonlyArray<CoachMapFeedbackSnippet>;
  readonly summaryLines: ReadonlyArray<string>;
}

export interface CoachMatchupBriefResponse {
  readonly generatedAt: string;
  readonly metaPatch: string | null;
  readonly allyTeam: CoachMatchupTeamBrief;
  readonly enemyTeam: CoachMatchupTeamBrief;
  readonly matchup: {
    readonly selectedMaps: ReadonlyArray<{ readonly map: GameMap; readonly mapNameKo: string }>;
    readonly enteredRosterStats: WinRateStats;
    readonly selectedMapPlans: ReadonlyArray<CoachSelectedMapPlan>;
    readonly playerMatchups: ReadonlyArray<{
      readonly allyNickname: string;
      readonly enemyNickname: string;
      readonly matches: number;
      readonly allyWins: number;
      readonly enemyWins: number;
      readonly draws: number;
      readonly allyWinRate: number;
    }>;
    readonly summaryLines: ReadonlyArray<string>;
  };
}

// ============================================
// 3. Player Profile (/api/coach/players/[nickname])
// ============================================

export interface CoachPlayerHeroDetail extends WinRateStats {
  readonly hero: Hero;
  readonly heroNameKo: string;
  readonly role: HeroRole;
  readonly roleNameKo: string;
  readonly avgKda: number | null;
  readonly avgDeaths: number;
  readonly avgDpm: number;
  readonly avgHeroDamage: number;
  readonly avgSiegeDamage: number;
  readonly avgHealingDone: number;
  readonly avgExp: number;
  readonly lastPlayedAt: string | null;
}

export interface CoachPlayerMapRecord extends WinRateStats {
  readonly map: GameMap;
  readonly mapNameKo: string;
  readonly topHeroes: ReadonlyArray<{
    readonly hero: Hero;
    readonly heroNameKo: string;
    readonly games: number;
    readonly wins: number;
    readonly winRate: number | null;
  }>;
}

export interface CoachPlayerTargetBanDetail {
  readonly hero: Hero;
  readonly heroNameKo: string;
  readonly totalBans: number;
  readonly mapBans: number | null;
  readonly playerGamesOnHero: number;
  readonly playerWinRateOnHero: number | null;
}

export interface CoachPlayerRecentGame {
  readonly playedAt: string;
  readonly matchType: MatchType;
  readonly map: GameMap;
  readonly mapNameKo: string;
  readonly hero: Hero;
  readonly heroNameKo: string;
  readonly role: HeroRole;
  readonly result: GameResult;
  readonly kills: number;
  readonly deaths: number;
  readonly takedowns: number;
  readonly dpm: number;
  readonly draftOrder: number | null;
}

export interface CoachPlayerProfileResponse {
  readonly generatedAt: string;
  readonly year: number | null;
  readonly nickname: string;
  readonly active: boolean;
  readonly overall: WinRateStats;
  readonly recentForm: WinRateStats & {
    readonly sampleSize: number;
    readonly streakResult: GameResult | null;
    readonly streakCount: number;
  };
  readonly primaryRole: HeroRole | null;
  readonly primaryRoleNameKo: string | null;
  readonly roleBreakdown: ReadonlyArray<
    WinRateStats & {
      readonly role: HeroRole;
      readonly roleNameKo: string;
      readonly shareRate: number;
    }
  >;
  readonly heroPool: ReadonlyArray<CoachPlayerHeroDetail>;
  readonly mapBreakdown: ReadonlyArray<CoachPlayerMapRecord>;
  readonly selectedMapFocus: {
    readonly map: GameMap;
    readonly mapNameKo: string;
    readonly overallOnMap: WinRateStats;
    readonly heroesOnMap: ReadonlyArray<CoachPlayerHeroDetail>;
  } | null;
  readonly targetBansReceived: ReadonlyArray<CoachPlayerTargetBanDetail>;
  readonly recentGames: ReadonlyArray<CoachPlayerRecentGame>;
}

// ============================================
// 4. Map Intel (/api/coach/maps/[map])
// ============================================

export interface CoachMapScrimHeroStat extends WinRateStats {
  readonly hero: Hero;
  readonly heroNameKo: string;
  readonly role: HeroRole;
  readonly roleNameKo: string;
  readonly pickRate: number;
  readonly banCount: number;
  readonly banRate: number;
  readonly earlyPickCount: number;
  readonly topPlayers: ReadonlyArray<{
    readonly nickname: string;
    readonly games: number;
    readonly wins: number;
    readonly winRate: number | null;
  }>;
}

export interface CoachMapScrimDuoStat {
  readonly heroA: Hero;
  readonly heroANameKo: string;
  readonly heroB: Hero;
  readonly heroBNameKo: string;
  readonly games: number;
  readonly wins: number;
  readonly losses: number;
  readonly winRate: number | null;
  readonly synergyLift: number;
}

export interface CoachMapPublicMetaHero {
  readonly hero: Hero;
  readonly heroNameKo: string;
  readonly role: HeroRole;
  readonly roleNameKo: string;
  readonly tier: HeroMetaGrade | null;
  readonly winRate: number | null;
  readonly pickRate: number;
  readonly banRate: number | null;
  readonly isHoneyPick: boolean;
}

export interface CoachMapRecentDraft {
  readonly matchId: string;
  readonly gameId: string;
  readonly playedAt: string;
  readonly gameNumber: number;
  readonly gameLength: number;
  readonly winnerTeamNumber: number | null;
  readonly draftFeedback: string | null;
  readonly feedback: string | null;
  readonly teams: ReadonlyArray<{
    readonly teamNumber: number;
    readonly result: GameResult;
    readonly bans: ReadonlyArray<{
      readonly hero: Hero;
      readonly heroNameKo: string;
      readonly banOrder: number;
      readonly draftOrder: number | null;
    }>;
    readonly picks: ReadonlyArray<{
      readonly nickname: string;
      readonly hero: Hero;
      readonly heroNameKo: string;
      readonly role: HeroRole;
      readonly draftOrder: number | null;
    }>;
  }>;
  readonly draftTimeline: ReadonlyArray<CoachDraftStep> | null;
}

export interface CoachMapIntelResponse {
  readonly generatedAt: string;
  readonly year: number | null;
  readonly map: GameMap;
  readonly mapNameKo: string;
  readonly description: string;
  readonly totalScrimGames: number;
  readonly scrimHeroStats: ReadonlyArray<CoachMapScrimHeroStat>;
  readonly scrimMostBanned: ReadonlyArray<{
    readonly hero: Hero;
    readonly heroNameKo: string;
    readonly banCount: number;
    readonly banRate: number;
  }>;
  readonly scrimTopDuos: ReadonlyArray<CoachMapScrimDuoStat>;
  readonly publicMeta: {
    readonly source: "MAP" | "OVERALL" | "NONE";
    readonly patch: string | null;
    readonly topHeroes: ReadonlyArray<CoachMapPublicMetaHero>;
    readonly honeyPicks: ReadonlyArray<CoachMapPublicMetaHero>;
  };
  readonly recentDrafts: ReadonlyArray<CoachMapRecentDraft>;
}

// ============================================
// 5. Hero Intel (/api/coach/heroes/[hero])
// ============================================

export interface CoachHeroPlayerStat extends WinRateStats {
  readonly nickname: string;
  readonly avgDpm: number;
  readonly avgDeaths: number;
  readonly lastPlayedAt: string | null;
}

export interface CoachHeroMapStat extends WinRateStats {
  readonly map: GameMap;
  readonly mapNameKo: string;
}

export interface CoachHeroSynergyStat {
  readonly allyHero: Hero;
  readonly allyHeroNameKo: string;
  readonly games: number;
  readonly wins: number;
  readonly losses: number;
  readonly winRate: number | null;
  readonly synergyLift: number;
}

export interface CoachHeroMatchupStat {
  readonly opponentHero: Hero;
  readonly opponentHeroNameKo: string;
  readonly games: number;
  readonly wins: number;
  readonly losses: number;
  readonly winRate: number | null;
  readonly deltaPercentPoint: number;
}

export interface CoachHeroIntelResponse {
  readonly generatedAt: string;
  readonly year: number | null;
  readonly mapFilter: { readonly map: GameMap; readonly mapNameKo: string } | null;
  readonly hero: Hero;
  readonly heroNameKo: string;
  readonly role: HeroRole;
  readonly roleNameKo: string;
  readonly scrimOverall: WinRateStats & {
    readonly pickRate: number;
    readonly banCount: number;
    readonly banRate: number;
  };
  readonly players: ReadonlyArray<CoachHeroPlayerStat>;
  readonly mapPerformance: ReadonlyArray<CoachHeroMapStat>;
  readonly bestSynergies: ReadonlyArray<CoachHeroSynergyStat>;
  readonly worstSynergies: ReadonlyArray<CoachHeroSynergyStat>;
  readonly counters: ReadonlyArray<CoachHeroMatchupStat>;
  readonly strongAgainst: ReadonlyArray<CoachHeroMatchupStat>;
  readonly publicMeta: {
    readonly patch: string | null;
    readonly overallTier: HeroMetaGrade | null;
    readonly overallWinRate: number | null;
    readonly overallBanRate: number | null;
    readonly bestMaps: ReadonlyArray<{
      readonly map: GameMap;
      readonly mapNameKo: string;
      readonly tier: HeroMetaGrade | null;
      readonly winRate: number | null;
    }>;
  };
}

// ============================================
// 6. Draft Reviews (/api/coach/draft-reviews)
// ============================================

export interface CoachDraftReviewItem {
  readonly matchId: string;
  readonly playedAt: string;
  readonly matchType: MatchType;
  readonly matchSummary: string | null;
  readonly gameId: string;
  readonly gameNumber: number;
  readonly map: GameMap;
  readonly mapNameKo: string;
  readonly gameLength: number;
  readonly winnerTeamNumber: number | null;
  readonly draftFeedback: string | null;
  readonly feedback: string | null;
  readonly teams: ReadonlyArray<{
    readonly teamNumber: number;
    readonly result: GameResult;
    readonly bans: ReadonlyArray<{
      readonly hero: Hero;
      readonly heroNameKo: string;
      readonly banOrder: number;
      readonly draftOrder: number | null;
    }>;
    readonly picks: ReadonlyArray<{
      readonly nickname: string;
      readonly hero: Hero;
      readonly heroNameKo: string;
      readonly role: HeroRole;
      readonly draftOrder: number | null;
      readonly kills: number;
      readonly deaths: number;
      readonly takedowns: number;
    }>;
  }>;
  readonly draftTimeline: ReadonlyArray<CoachDraftStep> | null;
}

export interface CoachDraftReviewsResponse {
  readonly generatedAt: string;
  readonly filters: {
    readonly map: GameMap | null;
    readonly player: string | null;
    readonly hero: Hero | null;
    readonly year: number | null;
    readonly onlyWithFeedback: boolean;
  };
  readonly count: number;
  readonly reviews: ReadonlyArray<CoachDraftReviewItem>;
}
