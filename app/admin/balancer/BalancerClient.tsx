"use client";

import Link from "next/link";
import { useState } from "react";
import type { BalancedTeamSuggestion } from "@/domain/hots/service/matchup-preview";

interface Props {
  readonly nicknames: ReadonlyArray<string>;
  readonly defaultSelected: ReadonlyArray<string>;
}

const MAX_PLAYERS = 10;

function matchupHref(suggestion: BalancedTeamSuggestion, matchType: "LUNCH" | "DINNER"): string {
  const params = new URLSearchParams({
    a: suggestion.teamA.join(","),
    b: suggestion.teamB.join(","),
    type: matchType,
  });
  return `/matchup?${params.toString()}`;
}

export function BalancerClient({ nicknames, defaultSelected }: Props) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set(defaultSelected));
  const [matchType, setMatchType] = useState<"LUNCH" | "DINNER">("LUNCH");
  const [suggestions, setSuggestions] = useState<BalancedTeamSuggestion[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (nickname: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(nickname)) next.delete(nickname);
      else if (next.size < MAX_PLAYERS) next.add(nickname);
      return next;
    });
    setSuggestions(null);
  };

  const handleSuggest = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/team-balance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nicknames: Array.from(selected), matchType }),
      });
      const data = (await response.json()) as { suggestions?: BalancedTeamSuggestion[]; error?: string };
      if (!response.ok || !data.suggestions) throw new Error(data.error ?? "추천에 실패했습니다.");
      setSuggestions(data.suggestions);
    } catch (err) {
      setError(err instanceof Error ? err.message : "추천에 실패했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <p className="text-sm text-gray-400">
        참석자를 고르면 매치업 프리뷰와 같은 예상 승률 공식으로 모든 편성을 비교해 50%에 가장 가까운 3가지를 보여줍니다.
        기본 선택은 직전 내전 참석자입니다.
      </p>

      <section aria-labelledby="attendees-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="attendees-heading" className="text-sm font-bold text-gray-300">
            참석자 {selected.size}/{MAX_PLAYERS}
          </h2>
          <button
            type="button"
            onClick={() => {
              setSelected(new Set());
              setSuggestions(null);
            }}
            className="text-xs text-gray-400 hover:text-white"
          >
            선택 해제
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {nicknames.map((nickname) => {
            const isSelected = selected.has(nickname);
            return (
              <button
                key={nickname}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggle(nickname)}
                disabled={!isSelected && selected.size >= MAX_PLAYERS}
                className={`min-h-10 rounded-lg px-3 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:opacity-40 ${
                  isSelected ? "bg-cyan-500 text-black" : "bg-white/5 text-gray-300 hover:bg-white/10"
                }`}
              >
                {nickname}
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="balance-type" className="text-xs text-gray-400">
          내전 유형
        </label>
        <select
          id="balance-type"
          value={matchType}
          onChange={(event) => {
            setMatchType(event.target.value === "DINNER" ? "DINNER" : "LUNCH");
            setSuggestions(null);
          }}
          className="min-h-10 rounded-lg border border-white/10 bg-[#11111c] px-3 text-xs text-gray-100"
        >
          <option value="LUNCH">점심</option>
          <option value="DINNER">저녁</option>
        </select>
        <button
          type="button"
          onClick={handleSuggest}
          disabled={isLoading || selected.size < 2}
          className="inline-flex min-h-10 items-center rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-black transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? "계산 중…" : "편성 추천 받기"}
        </button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}

      {suggestions && (
        <ol className="space-y-3">
          {suggestions.map((suggestion, index) => (
            <li
              key={suggestion.teamA.join(",")}
              className="space-y-3 rounded-xl border border-white/10 bg-white/5 px-4 py-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold">추천 {index + 1}</span>
                <span className="text-xs tabular-nums text-gray-300">
                  예상 승률 A {suggestion.probability.teamA}% : B {suggestion.probability.teamB}%
                </span>
              </div>
              <div className="grid gap-2 text-sm sm:grid-cols-2">
                <p>
                  <span className="mr-1 text-xs font-bold text-cyan-300">A팀</span>
                  {suggestion.teamA.join(", ")}
                </p>
                <p>
                  <span className="mr-1 text-xs font-bold text-orange-300">B팀</span>
                  {suggestion.teamB.join(", ")}
                </p>
              </div>
              <Link
                href={matchupHref(suggestion, matchType)}
                className="inline-block text-xs font-semibold text-cyan-300 hover:underline"
              >
                매치업 프리뷰에서 팀장 지정·두레이 공지 →
              </Link>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
