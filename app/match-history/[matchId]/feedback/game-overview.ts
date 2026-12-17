import type { MatchHistoryGame, MatchHistoryGameTeam } from "@/domain/hots/types/match-contract";

export interface TeamOverviewSummary {
  readonly teamNumber: 1 | 2;
  readonly result: MatchHistoryGameTeam["result"] | null;
  readonly teamLevel: number;
  readonly kills: number;
  readonly deaths: number;
  readonly heroDamage: number;
  readonly siegeDamage: number;
  readonly healingDone: number;
  readonly experienceContribution: number;
  readonly members: MatchHistoryGameTeam["members"];
}

export type OverviewMetricKey = "kills" | "heroDamage" | "siegeDamage" | "healingDone" | "experienceContribution";

export interface TeamComparisonMetric {
  readonly key: OverviewMetricKey;
  readonly label: string;
  readonly team1Value: number;
  readonly team2Value: number;
  readonly team1Percent: number;
  readonly team2Percent: number;
  readonly formattedTeam1: string;
  readonly formattedTeam2: string;
}

export interface GameOverviewData {
  readonly team1: TeamOverviewSummary;
  readonly team2: TeamOverviewSummary;
  readonly metrics: ReadonlyArray<TeamComparisonMetric>;
}

const METRIC_SPECS: ReadonlyArray<{
  readonly key: OverviewMetricKey;
  readonly label: string;
  readonly compact: boolean;
}> = [
  { key: "kills", label: "총 킬", compact: false },
  { key: "heroDamage", label: "영웅 피해", compact: true },
  { key: "siegeDamage", label: "공성 피해", compact: true },
  { key: "healingDone", label: "치유량", compact: true },
  { key: "experienceContribution", label: "경험치", compact: true },
];

export function formatCompactStat(value: number): string {
  if (value >= 100_000) {
    return `${(value / 10_000).toFixed(1)}만`;
  }
  if (value >= 10_000) {
    return `${(value / 10_000).toFixed(2).replace(/\.00$/, "")}만`;
  }
  return value.toLocaleString("ko-KR");
}

function summarizeTeam(teamNumber: 1 | 2, team: MatchHistoryGameTeam | undefined): TeamOverviewSummary {
  if (!team) {
    return {
      teamNumber,
      result: null,
      teamLevel: 0,
      kills: 0,
      deaths: 0,
      heroDamage: 0,
      siegeDamage: 0,
      healingDone: 0,
      experienceContribution: 0,
      members: [],
    };
  }

  let kills = 0;
  let deaths = 0;
  let heroDamage = 0;
  let siegeDamage = 0;
  let healingDone = 0;
  let experienceContribution = 0;

  for (const member of team.members) {
    kills += member.kills;
    deaths += member.deaths;
    heroDamage += member.heroDamage;
    siegeDamage += member.siegeDamage;
    healingDone += member.healingDone;
    experienceContribution += member.experienceContribution;
  }

  return {
    teamNumber,
    result: team.result,
    teamLevel: team.teamLevel,
    kills,
    deaths,
    heroDamage,
    siegeDamage,
    healingDone,
    experienceContribution,
    members: team.members,
  };
}

export function buildGameOverview(game: MatchHistoryGame): GameOverviewData {
  const team1 = summarizeTeam(
    1,
    game.teams.find((team) => team.teamNumber === 1),
  );
  const team2 = summarizeTeam(
    2,
    game.teams.find((team) => team.teamNumber === 2),
  );

  const metrics: TeamComparisonMetric[] = METRIC_SPECS.map(({ key, label, compact }) => {
    const team1Value = team1[key];
    const team2Value = team2[key];
    const total = team1Value + team2Value;
    const team1Percent = total > 0 ? Math.round((team1Value / total) * 100) : 50;
    const team2Percent = total > 0 ? 100 - team1Percent : 50;

    return {
      key,
      label,
      team1Value,
      team2Value,
      team1Percent,
      team2Percent,
      formattedTeam1: compact ? formatCompactStat(team1Value) : team1Value.toLocaleString("ko-KR"),
      formattedTeam2: compact ? formatCompactStat(team2Value) : team2Value.toLocaleString("ko-KR"),
    };
  });

  return { team1, team2, metrics };
}
