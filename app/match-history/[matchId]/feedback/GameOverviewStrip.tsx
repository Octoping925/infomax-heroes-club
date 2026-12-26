import Image from "next/image";
import { HERO_CATALOG } from "@/domain/hots/constants";
import type { MatchHistoryGame } from "@/domain/hots/types/match-contract";
import { buildGameOverview, type TeamOverviewSummary } from "./game-overview";

interface GameOverviewStripProps {
  readonly game: MatchHistoryGame;
  readonly team1Name: string;
  readonly team2Name: string;
}

const RESULT_LABEL: Record<string, string> = { WIN: "승", LOSE: "패", DRAW: "무" };

function TeamRosterColumn({
  team,
  name,
  align,
}: {
  readonly team: TeamOverviewSummary;
  readonly name: string;
  readonly align: "left" | "right";
}) {
  const isLeft = align === "left";
  const accent = isLeft ? "text-cyan-300" : "text-fuchsia-300";

  return (
    <div className="min-w-0 space-y-1.5">
      <div className={`flex items-baseline gap-1.5 ${isLeft ? "" : "flex-row-reverse text-right"}`}>
        <span className={`truncate text-sm font-black ${accent}`}>{name}</span>
        {team.result && (
          <span className="shrink-0 text-xs text-gray-400">{RESULT_LABEL[team.result] ?? team.result}</span>
        )}
        {team.teamLevel > 0 && (
          <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.25 text-[11px] font-bold tabular-nums text-gray-200">
            Lv.{team.teamLevel}
          </span>
        )}
      </div>
      <ul className="space-y-1">
        {team.members.map((member) => {
          const hero = HERO_CATALOG[member.hero];
          return (
            <li
              key={member.id}
              className={`flex min-w-0 items-center gap-1.5 rounded-lg border border-white/8 bg-white/[0.03] px-2 py-1 ${
                isLeft ? "" : "flex-row-reverse text-right"
              }`}
            >
              {hero?.image && (
                <Image
                  src={hero.image}
                  alt={hero.nameKo}
                  width={22}
                  height={22}
                  className="size-[22px] shrink-0 rounded object-cover"
                />
              )}
              <div className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-xs font-bold text-gray-100">{hero?.nameKo ?? member.hero}</span>
                <span className="block truncate text-[11px] text-gray-400">{member.player.name}</span>
              </div>
              <span className="shrink-0 text-[11px] tabular-nums text-gray-400">
                {member.kills}/{member.deaths}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** DB에 저장된 경기 스탯·조합을 상단/사이드에 요약 표시하는 위젯. */
export function GameOverviewStrip({ game, team1Name, team2Name }: GameOverviewStripProps) {
  const overview = buildGameOverview(game);

  return (
    <div className="space-y-3">
      <section className="rounded-xl border border-white/10 bg-white/3 px-3 py-3">
        <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-2">
          <h3 className="text-xs font-bold tracking-wide text-gray-400">양 팀 조합</h3>
          <span className="text-xs font-bold tabular-nums text-gray-300">
            <span className="text-cyan-300">{overview.team1.kills}</span>
            <span className="mx-1 text-gray-500">:</span>
            <span className="text-fuchsia-300">{overview.team2.kills}</span>
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <TeamRosterColumn team={overview.team1} name={team1Name} align="left" />
          <TeamRosterColumn team={overview.team2} name={team2Name} align="right" />
        </div>
      </section>

      <section className="rounded-xl border border-white/10 bg-white/3 px-3 py-3">
        <div className="mb-2.5 flex items-center justify-between text-xs">
          <span className="font-bold text-cyan-300">{team1Name}</span>
          <span className="font-bold text-gray-400">팀 합산 지표</span>
          <span className="font-bold text-fuchsia-300">{team2Name}</span>
        </div>
        <ul className="space-y-2.5">
          {overview.metrics.map((metric) => {
            const team1Leads = metric.team1Value > metric.team2Value;
            const team2Leads = metric.team2Value > metric.team1Value;
            return (
              <li key={metric.key} className="space-y-1">
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-baseline gap-2 text-xs tabular-nums">
                  <span className={team1Leads ? "font-bold text-cyan-200" : "text-gray-400"}>
                    {metric.formattedTeam1}
                  </span>
                  <span className="text-[11px] font-semibold text-gray-400">{metric.label}</span>
                  <span className={`text-right ${team2Leads ? "font-bold text-fuchsia-200" : "text-gray-400"}`}>
                    {metric.formattedTeam2}
                  </span>
                </div>
                <div className="flex h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full transition-all ${team1Leads ? "bg-cyan-400" : "bg-cyan-400/50"}`}
                    style={{ width: `${metric.team1Percent}%` }}
                  />
                  <div className="w-0.5 shrink-0 bg-[#0a0a12]" />
                  <div
                    className={`h-full transition-all ${team2Leads ? "bg-fuchsia-400" : "bg-fuchsia-400/50"}`}
                    style={{ width: `${metric.team2Percent}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
