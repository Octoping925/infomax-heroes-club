"use client";

import dayjs from "dayjs";
import "dayjs/locale/ko";
import Image from "next/image";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { FeedbackMarkdown } from "@/components/FeedbackMarkdown";
import { HERO_CATALOG } from "@/domain/hots/constants";
import { MAP_CATALOG } from "@/domain/hots/constants/maps";
import type { MatchFeedback, MatchHistoryGame, MatchHistoryItem } from "@/domain/hots/types/match-contract";
import { Ban } from "../../components/Ban";
import { GameCard } from "../../components/GameCard";
import { formatGameLength, WINNER_BORDER_TOP } from "../../components/MatchCard";
import { useMatchResult } from "../../hooks/useMatchResult";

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
  const teamNames: Record<number, string> = { 1: team1Name, 2: team2Name };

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
              <FeedbackMarkdown markdown={feedback.summary} />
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
                <Panel>
                  {gameFeedback?.feedback ? (
                    <FeedbackMarkdown markdown={gameFeedback.feedback} />
                  ) : (
                    <p className="text-gray-500">경기 피드백 없음</p>
                  )}
                  <details className="mt-4 border-t border-white/10 pt-3">
                    <summary className="cursor-pointer text-base font-bold text-gray-400">📊 경기 기록 보기</summary>
                    <div className="mt-3">
                      <GameCard game={selectedGame} team1Name={team1Name} team2Name={team2Name} />
                    </div>
                  </details>
                </Panel>
              ) : (
                // 넓은 화면에선 조합을 왼쪽에 고정해 두고 오른쪽에서 밴픽 피드백을 읽는다.
                <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
                  <div className="space-y-3 lg:sticky lg:top-4 lg:self-start">
                    {selectedGame.teams
                      .toSorted((a, b) => a.teamNumber - b.teamNumber)
                      .map((team) => (
                        <DraftTeam key={team.id} team={team} name={teamNames[team.teamNumber] ?? `${team.teamNumber}팀`} />
                      ))}
                  </div>
                  <Panel>
                    {gameFeedback?.draftFeedback ? (
                      <FeedbackMarkdown markdown={gameFeedback.draftFeedback} />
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
