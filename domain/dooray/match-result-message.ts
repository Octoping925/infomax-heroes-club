import type { DoorayBotMessage } from "@/domain/dooray/types";

export type MatchResultSummary = {
  readonly type: "LUNCH" | "DINNER";
  readonly playedAt: string; // YYYY-MM-DD (KST)
  readonly winnerTeamNumber: number | null;
  readonly teams: ReadonlyArray<{
    readonly teamNumber: number;
    readonly leaderNickname: string;
    readonly memberNicknames: ReadonlyArray<string>;
  }>;
  readonly games: ReadonlyArray<{
    readonly gameNumber: number;
    readonly mapName: string;
    readonly gameLength: number;
    readonly winnerTeamNumber: number | null;
  }>;
  readonly topTakedowns: { readonly nickname: string; readonly takedowns: number } | null;
};

function formatLength(seconds: number): string {
  if (seconds <= 0) return "-";
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function teamLabel(summary: MatchResultSummary, teamNumber: number | null): string {
  if (teamNumber === null) return "무승부";
  const team = summary.teams.find((t) => t.teamNumber === teamNumber);
  return team ? `${teamNumber}팀(👑${team.leaderNickname}) 승` : `${teamNumber}팀 승`;
}

export function buildDoorayMatchResultMessage(summary: MatchResultSummary, pageUrl: string): DoorayBotMessage {
  const typeLabel = summary.type === "LUNCH" ? "점심 내전" : "저녁 내전";
  const wins = (teamNumber: number) => summary.games.filter((g) => g.winnerTeamNumber === teamNumber).length;
  const score = summary.teams.map((t) => wins(t.teamNumber)).join(" : ");

  const gameLines = summary.games
    .map(
      (g) =>
        `${g.gameNumber}경기 · ${g.mapName} · ${g.winnerTeamNumber === null ? "무승부" : `${g.winnerTeamNumber}팀 승`} · ${formatLength(g.gameLength)}`,
    )
    .join("\n");

  const footer = [
    summary.topTakedowns
      ? `🔥 최다 킬관여: ${summary.topTakedowns.nickname} (${summary.topTakedowns.takedowns})`
      : null,
    `📊 전적 보기: ${pageUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  return {
    botName: "히오스 내전 알리미",
    text: `🏆 **${summary.playedAt} ${typeLabel} 결과: ${teamLabel(summary, summary.winnerTeamNumber)}** (${score})`,
    attachments: [
      {
        fields: summary.teams.map((t) => ({
          title: `${t.teamNumber}팀 (${wins(t.teamNumber)}승)`,
          value: t.memberNicknames.map((n) => (n === t.leaderNickname ? `👑${n}` : n)).join(", "),
          short: true,
        })),
      },
      { title: "경기별 결과", text: `${gameLines}\n\n${footer}`, color: "#06b6d4" },
    ],
  };
}
