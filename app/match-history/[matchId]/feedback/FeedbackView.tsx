"use client";

import dayjs from "dayjs";
import "dayjs/locale/ko";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { FeedbackMarkdown } from "@/components/FeedbackMarkdown";
import { MAP_CATALOG } from "@/domain/hots/constants/maps";
import type { MatchFeedback, MatchHistoryItem } from "@/domain/hots/types/match-contract";
import { formatGameLength, WINNER_BORDER_TOP } from "../../components/MatchCard";
import { GameCard } from "../../components/GameCard";
import { useMatchResult } from "../../hooks/useMatchResult";

interface FeedbackViewProps {
  readonly match: MatchHistoryItem;
  readonly feedback: MatchFeedback;
}

export function FeedbackView({ match, feedback }: FeedbackViewProps) {
  const [selectedGameId, setSelectedGameId] = useState<string>(match.games[0]?.id ?? "");
  const { team1Name, team2Name, team1Wins, team2Wins, isTeam1Winner, isTeam2Winner } = useMatchResult(match);

  const hasAny = feedback.summary !== null || Object.keys(feedback.games).length > 0;
  const selectedGame = match.games.find((game) => game.id === selectedGameId) ?? match.games[0];
  const gameFeedback = selectedGame ? feedback.games[selectedGame.id] : undefined;

  return (
    <div className="space-y-5">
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

      {!hasAny && <p className="py-16 text-center text-lg text-gray-400">아직 피드백이 없어요.</p>}

      {feedback.summary && (
        <Section title="📋 총평">
          <FeedbackMarkdown markdown={feedback.summary} />
        </Section>
      )}

      {hasAny && selectedGame && (
        <>
          <div role="tablist" className="flex gap-1.5 overflow-x-auto scrollbar-hide">
            {match.games.map((game) => {
              const isSelected = game.id === selectedGame.id;
              return (
                <button
                  type="button"
                  role="tab"
                  key={game.id}
                  aria-selected={isSelected}
                  onClick={() => setSelectedGameId(game.id)}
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

          <Section title="🚫 밴픽">
            <GameCard game={selectedGame} team1Name={team1Name} team2Name={team2Name} />
            <div className="mt-4">
              {gameFeedback?.draftFeedback ? (
                <FeedbackMarkdown markdown={gameFeedback.draftFeedback} />
              ) : (
                <p className="text-gray-500">밴픽 피드백 없음</p>
              )}
            </div>
          </Section>

          <Section title="📝 경기 피드백">
            {gameFeedback?.feedback ? (
              <FeedbackMarkdown markdown={gameFeedback.feedback} />
            ) : (
              <p className="text-gray-500">경기 피드백 없음</p>
            )}
          </Section>
        </>
      )}
    </div>
  );
}

function Section({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <section className="rounded-xl border border-white/10 bg-white/3 px-4 py-4">
      <h2 className="mb-3 text-lg font-bold text-gray-200">{title}</h2>
      {children}
    </section>
  );
}
