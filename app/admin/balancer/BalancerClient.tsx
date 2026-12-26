"use client";

import Link from "next/link";
import { useState } from "react";
import type { BalancedTeamSuggestion } from "@/domain/hots/service/matchup-preview";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Toggle } from "@/components/ui/toggle";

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
          <Button
            onClick={() => {
              setSelected(new Set());
              setSuggestions(null);
            }}
            variant="link"
            size="inline"
            className="text-xs text-gray-400 hover:text-white"
          >
            선택 해제
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {nicknames.map((nickname) => {
            const isSelected = selected.has(nickname);
            return (
              <Toggle
                key={nickname}
                pressed={isSelected}
                onPressedChange={() => toggle(nickname)}
                disabled={!isSelected && selected.size >= MAX_PLAYERS}
                className="bg-white/5"
              >
                {nickname}
              </Toggle>
            );
          })}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="balance-type" className="text-xs text-gray-400">
          내전 유형
        </label>
        <NativeSelect
          id="balance-type"
          value={matchType}
          onChange={(event) => {
            setMatchType(event.target.value === "DINNER" ? "DINNER" : "LUNCH");
            setSuggestions(null);
          }}
          size="sm"
        >
          <NativeSelectOption value="LUNCH">점심</NativeSelectOption>
          <NativeSelectOption value="DINNER">저녁</NativeSelectOption>
        </NativeSelect>
        <Button onClick={handleSuggest} disabled={isLoading || selected.size < 2}>
          {isLoading ? "계산 중…" : "편성 추천 받기"}
        </Button>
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
