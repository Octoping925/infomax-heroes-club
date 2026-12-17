"use client";

import dayjs from "dayjs";
import "dayjs/locale/ko";
import Image from "next/image";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { FeedbackMarkdown } from "@/components/FeedbackMarkdown";
import { HERO_CATALOG } from "@/domain/hots/constants";
import { MAP_CATALOG } from "@/domain/hots/constants/maps";
import type { Hero } from "@/domain/hots/models";
import type { MatchFeedback, MatchHistoryGame, MatchHistoryItem } from "@/domain/hots/types/match-contract";
import { Ban } from "../../components/Ban";
import { GameCard } from "../../components/GameCard";
import { formatGameLength, WINNER_BORDER_TOP } from "../../components/MatchCard";
import { useMatchResult } from "../../hooks/useMatchResult";
import { buildDraftPhases, type DraftPhase, type DraftStep } from "./draft-timeline";
import { GameOverviewStrip } from "./GameOverviewStrip";
import { GameTimelineChart } from "./GameTimelineChart";

interface FeedbackViewProps {
  readonly match: MatchHistoryItem;
  readonly feedback: MatchFeedback;
}

const SUMMARY_TAB = "summary";
type GameView = "game" | "draft";

export function FeedbackView({ match, feedback }: FeedbackViewProps) {
  // 총평이 있으면 총평부터, 없으면 첫 판부터 보여준다.
  const [selectedTab, setSelectedTab] = useState<string>(
    feedback.summary !== null ? SUMMARY_TAB : (match.games[0]?.id ?? ""),
  );
  // 판을 옮겨도 경기/밴픽 선택은 유지한다(판별로 밴픽만 훑어보기 쉽게).
  const [gameView, setGameView] = useState<GameView>("game");
  const { team1Name, team2Name, team1Wins, team2Wins, isTeam1Winner, isTeam2Winner } = useMatchResult(match);

  const hasAny = feedback.summary !== null || Object.keys(feedback.games).length > 0;
  const selectedGame = match.games.find((game) => game.id === selectedTab);
  const gameFeedback = selectedGame ? feedback.games[selectedGame.id] : undefined;
  const draftPhases = selectedGame ? buildDraftPhases(selectedGame.teams) : null;
  const teamNames: Record<number, string> = { 1: team1Name, 2: team2Name };
  const feedbackTeamNames: Readonly<Record<1 | 2, string>> = { 1: team1Name, 2: team2Name };
  const matchHeroes = new Set<Hero>(
    match.games.flatMap((game) =>
      game.teams.flatMap((team) => [...team.members.map((m) => m.hero), ...team.bans.map((b) => b.hero)]),
    ),
  );
  const selectedGameHeroes = selectedGame
    ? new Set<Hero>(
        selectedGame.teams.flatMap((team) => [...team.members.map((m) => m.hero), ...team.bans.map((b) => b.hero)]),
      )
    : matchHeroes;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link href="/match-history" className="text-base text-gray-400 hover:text-gray-200">
          ← 전적으로
        </Link>
        <span className="text-lg text-gray-200 tabular-nums">
          {dayjs(match.playedAt).locale("ko").format("YY.MM.DD dd")}
        </span>
        <span className="flex items-center gap-2 text-xl font-black">
          <span className={isTeam1Winner ? "text-cyan-300" : "text-gray-400"}>{team1Name}</span>
          <span className="tabular-nums text-white">
            {team1Wins} : {team2Wins}
          </span>
          <span className={isTeam2Winner ? "text-fuchsia-300" : "text-gray-400"}>{team2Name}</span>
        </span>
      </header>

      {!hasAny ? (
        <p className="py-16 text-center text-lg text-gray-400">아직 피드백이 없어요.</p>
      ) : (
        <>
          <div role="tablist" className="flex gap-1.5 overflow-x-auto scrollbar-hide">
            {feedback.summary !== null && (
              <button
                type="button"
                role="tab"
                aria-selected={selectedTab === SUMMARY_TAB}
                onClick={() => setSelectedTab(SUMMARY_TAB)}
                className={`shrink-0 px-4 py-2 rounded-lg border border-t-[3px] border-t-amber-300! text-base font-bold transition-colors ${
                  selectedTab === SUMMARY_TAB
                    ? "bg-white/10 border-white/25 text-white"
                    : "bg-white/3 border-white/10 text-gray-400 hover:bg-white/5"
                }`}
              >
                📋 총평
              </button>
            )}
            {match.games.map((game) => {
              const isSelected = game.id === selectedTab;
              return (
                <button
                  type="button"
                  role="tab"
                  key={game.id}
                  aria-selected={isSelected}
                  onClick={() => setSelectedTab(game.id)}
                  className={`shrink-0 px-3 py-2 rounded-lg border border-t-[3px] text-left transition-colors ${
                    WINNER_BORDER_TOP[game.winnerTeamNumber ?? 0]
                  } ${isSelected ? "bg-white/10 border-white/25" : "bg-white/3 border-white/10 hover:bg-white/5"}`}
                >
                  <span className="block text-base text-gray-400 tabular-nums">
                    G{game.gameNumber} · {formatGameLength(game.gameLength)}
                  </span>
                  <span className={`block text-base font-bold ${isSelected ? "text-white" : "text-gray-400"}`}>
                    {MAP_CATALOG[game.map].nameKo}
                    {feedback.games[game.id] && <span title="피드백 있음"> 📝</span>}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedTab === SUMMARY_TAB && feedback.summary !== null && (
            <Panel>
              <FeedbackMarkdown markdown={feedback.summary} teamNames={feedbackTeamNames} activeHeroes={matchHeroes} />
            </Panel>
          )}

          {selectedGame && (
            <>
              <div role="radiogroup" aria-label="피드백 종류" className="flex gap-1.5">
                {(
                  [
                    ["game", "📝 경기 피드백", gameFeedback?.feedback],
                    ["draft", "🚫 밴픽", gameFeedback?.draftFeedback],
                  ] as const
                ).map(([view, label, text]) => (
                  <button
                    type="button"
                    role="radio"
                    key={view}
                    aria-checked={gameView === view}
                    onClick={() => setGameView(view)}
                    className={`px-3 py-1.5 rounded-lg border text-base font-bold ${
                      gameView === view
                        ? "border-cyan-400/50 bg-white/10 text-white"
                        : "border-white/10 text-gray-400 hover:bg-white/5"
                    }`}
                  >
                    {label}
                    {!text && <span className="ml-1 text-sm font-normal text-gray-500">(없음)</span>}
                  </button>
                ))}
              </div>

              {gameView === "game" ? (
                <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
                  <div className="space-y-3 lg:sticky lg:top-4 lg:self-start lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto scrollbar-hide">
                    <GameOverviewStrip game={selectedGame} team1Name={team1Name} team2Name={team2Name} />
                  </div>
                  <Panel>
                    {selectedGame.timeline && (
                      <GameTimelineChart
                        timeline={selectedGame.timeline}
                        gameLength={selectedGame.gameLength}
                        team1Name={team1Name}
                        team2Name={team2Name}
                      />
                    )}
                    {gameFeedback?.feedback ? (
                      <FeedbackMarkdown
                        markdown={gameFeedback.feedback}
                        teamNames={feedbackTeamNames}
                        activeHeroes={selectedGameHeroes}
                      />
                    ) : (
                      <p className="text-gray-500">경기 피드백 없음</p>
                    )}
                    <details className="mt-4 border-t border-white/10 pt-3">
                      <summary className="cursor-pointer text-base font-bold text-gray-400">
                        📊 선수별 상세 기록·특성 보기
                      </summary>
                      <div className="mt-3">
                        <GameCard game={selectedGame} team1Name={team1Name} team2Name={team2Name} />
                      </div>
                    </details>
                  </Panel>
                </div>
              ) : (
                // 넓은 화면에선 밴픽 진행을 왼쪽에 고정해 두고 오른쪽에서 밴픽 피드백을 읽는다.
                <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
                  <div className="space-y-3 lg:sticky lg:top-4 lg:self-start lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto scrollbar-hide">
                    {draftPhases ? (
                      <DraftTimeline phases={draftPhases} teams={selectedGame.teams} teamNames={teamNames} />
                    ) : (
                      selectedGame.teams
                        .toSorted((a, b) => a.teamNumber - b.teamNumber)
                        .map((team) => (
                          <DraftTeam
                            key={team.id}
                            team={team}
                            name={teamNames[team.teamNumber] ?? `${team.teamNumber}팀`}
                          />
                        ))
                    )}
                  </div>
                  <Panel>
                    {gameFeedback?.draftFeedback ? (
                      <FeedbackMarkdown
                        markdown={gameFeedback.draftFeedback}
                        teamNames={feedbackTeamNames}
                        activeHeroes={selectedGameHeroes}
                      />
                    ) : (
                      <p className="text-gray-500">밴픽 피드백 없음</p>
                    )}
                  </Panel>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

function Panel({ children }: { readonly children: ReactNode }) {
  return <section className="rounded-xl border border-white/10 bg-white/3 px-4 py-4">{children}</section>;
}

const DRAFT_TEAM_STYLE: Record<number, string> = { 1: "text-cyan-300", 2: "text-fuchsia-300" };
const RESULT_LABEL: Record<string, string> = { WIN: "승", LOSE: "패", DRAW: "무" };

/** 밴과 픽(영웅·선수)만 담은 한 팀의 조합 요약. */
function DraftTeam({ team, name }: { readonly team: MatchHistoryGame["teams"][number]; readonly name: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/3 px-3 py-3">
      <div className="mb-2 flex items-center gap-2">
        <span className={`text-base font-black ${DRAFT_TEAM_STYLE[team.teamNumber] ?? "text-gray-300"}`}>{name}</span>
        <span className="text-sm text-gray-400">{RESULT_LABEL[team.result] ?? team.result}</span>
      </div>
      <Ban bans={team.bans} />
      <ul className="space-y-1">
        {team.members.map((member) => {
          const hero = HERO_CATALOG[member.hero];
          return (
            <li key={member.id} className="flex items-center gap-2 text-sm">
              {hero?.image && (
                <Image src={hero.image} alt={member.hero} width={24} height={24} className="rounded-md object-cover" />
              )}
              <span className="font-bold text-gray-200">{hero?.nameKo ?? member.hero}</span>
              <span className="text-gray-400">{member.player.name}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const DRAFT_PICK_STYLE: Record<number, string> = {
  1: "border-cyan-400/30 bg-cyan-400/10",
  2: "border-fuchsia-400/30 bg-fuchsia-400/10",
};
// 1팀은 왼쪽, 2팀은 오른쪽. 가운데 열에 진행 순번을 둔다.
const DRAFT_ROW = "grid grid-cols-[minmax(0,1fr)_1.75rem_minmax(0,1fr)] items-center gap-x-1.5";

/** 양 팀 밴픽을 진행 순서대로 좌우에 나눠 보여주는 타임라인. */
function DraftTimeline({
  phases,
  teams,
  teamNames,
}: {
  readonly phases: ReadonlyArray<DraftPhase>;
  readonly teams: ReadonlyArray<MatchHistoryGame["teams"][number]>;
  readonly teamNames: Readonly<Record<number, string>>;
}) {
  const teamHeader = (teamNumber: 1 | 2) => {
    const team = teams.find((candidate) => candidate.teamNumber === teamNumber);
    return (
      <div className={`min-w-0 ${teamNumber === 1 ? "text-right" : ""}`}>
        <span className={`block truncate text-base font-black ${DRAFT_TEAM_STYLE[teamNumber]}`}>
          {teamNames[teamNumber] ?? `${teamNumber}팀`}
        </span>
        {team && <span className="text-sm text-gray-400">{RESULT_LABEL[team.result] ?? team.result}</span>}
      </div>
    );
  };

  return (
    <div className="rounded-xl border border-white/10 bg-white/3 px-3 py-3">
      <div className={`${DRAFT_ROW} mb-1`}>
        {teamHeader(1)}
        <span />
        {teamHeader(2)}
      </div>
      {phases.map((phase) => (
        <section key={phase.label} className="mt-3">
          <h3 className="mb-1.5 flex items-center gap-2 text-xs font-bold text-gray-500">
            <span className="h-px flex-1 bg-white/10" />
            {phase.label}
            <span className="h-px flex-1 bg-white/10" />
          </h3>
          <ol className="space-y-1">
            {phase.steps.map((step) => (
              <DraftRow key={step.order} step={step} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function DraftRow({ step }: { readonly step: DraftStep }) {
  const order = <span className="text-center text-xs font-bold tabular-nums text-gray-500">{step.order}</span>;
  if (step.kind === "skip") {
    return (
      <li className={`${DRAFT_ROW} text-xs text-gray-500`}>
        <span className="border-t border-dashed border-white/15" />
        {order}
        <span className="flex items-center gap-2">
          밴 건너뜀
          <span className="flex-1 border-t border-dashed border-white/15" />
        </span>
      </li>
    );
  }
  const cell = <DraftCell step={step} />;
  return (
    <li className={DRAFT_ROW}>
      {step.teamNumber === 1 ? cell : <span />}
      {order}
      {step.teamNumber === 1 ? <span /> : cell}
    </li>
  );
}

/** 한 칸. 1팀은 영웅 아이콘이 가운데를 향하도록 좌우를 뒤집는다. */
function DraftCell({ step }: { readonly step: Exclude<DraftStep, { kind: "skip" }> }) {
  const hero = HERO_CATALOG[step.hero];
  const isBan = step.kind === "ban";
  return (
    <div
      className={`flex min-w-0 items-center gap-2 rounded-lg border px-2 py-0.5 ${
        step.teamNumber === 1 ? "flex-row-reverse text-right" : ""
      } ${isBan ? "border-red-400/25 bg-red-500/10" : (DRAFT_PICK_STYLE[step.teamNumber] ?? "border-white/10")}`}
    >
      {hero?.image && (
        <Image
          src={hero.image}
          alt={hero.nameKo}
          width={26}
          height={26}
          className={`shrink-0 rounded-md object-cover ${isBan ? "opacity-60 grayscale" : ""}`}
        />
      )}
      <div className="min-w-0 leading-tight">
        <span
          className={`block truncate text-sm font-bold ${
            isBan ? "text-gray-400 line-through decoration-red-400/70" : "text-gray-100"
          }`}
        >
          {hero?.nameKo ?? step.hero}
        </span>
        <span className={`block truncate text-xs ${isBan ? "text-red-300/70" : "text-gray-400"}`}>
          {isBan ? "밴" : step.playerName}
        </span>
      </div>
    </div>
  );
}
