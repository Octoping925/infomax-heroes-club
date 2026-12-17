"use client";

import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { TopBar } from "@/components/TopBar";
import { FeedbackMarkdown } from "@/components/FeedbackMarkdown";
import { MAP_CATALOG } from "@/domain/hots/constants/maps";
import type { Hero } from "@/domain/hots/models";
import type { PlayerHeroWinRateResponse } from "@/app/api/stats/types";
import type { FeedbackTarget, MatchFeedback, MatchHistoryItem } from "@/domain/hots/types/match-contract";
import { teamNameOf } from "@/domain/hots/utils/team-name";
import { resolveDeepLinkedMatch } from "../deep-link";
import { applySavedText, savedTextOf } from "./feedback-state";
import {
  buildDraftFeedbackPrompt,
  buildMatchDraftFeedbackPrompt,
  buildMatchFeedbackPrompt,
  buildReplayFeedbackPrompt,
  type PlayerHeroRecords,
} from "./replay-feedback-prompt";

type SaveResult =
  | { readonly status: "idle" }
  | { readonly status: "saving" }
  | { readonly status: "success"; readonly message: string }
  | { readonly status: "error"; readonly message: string };

type UpdateFeedbackResponse = {
  readonly success: true;
  readonly target: FeedbackTarget;
  readonly gameId: string | null;
  readonly text: string | null;
};

const TARGET_OPTIONS: ReadonlyArray<readonly [FeedbackTarget, string]> = [
  ["game", "📝 경기"],
  ["draft", "🚫 밴픽"],
  ["summary", "📋 총평 (내전 전체)"],
];

const TARGET_PLACEHOLDER: Record<FeedbackTarget, string> = {
  game: "## 경기 요약\n- ...",
  draft: "## 밴 의도\n- ...",
  summary: "## 오늘의 흐름\n- ...",
};

/** 내전 출전 선수들의 그 내전 이전 영웅 전적. 실패한 선수는 빠진다. */
async function fetchPlayerHeroRecords(match: MatchHistoryItem): Promise<PlayerHeroRecords> {
  const players = match.teams.flatMap((team) => team.members);
  const before = encodeURIComponent(match.playedAt);
  const results = await Promise.allSettled(
    players.map(async (player) => {
      const response = await fetch(`/api/stats/players/${encodeURIComponent(player.nickname)}/heroes?before=${before}`);
      if (!response.ok) throw new Error(`${player.nickname} 전적 조회 실패`);
      const data: PlayerHeroWinRateResponse = await response.json();
      return [player.id, data.heroStats] as const;
    }),
  );

  return Object.fromEntries(results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : [])));
}

type ApiErrorResponse = {
  readonly error: string;
};

const INPUT_CLASS =
  "w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50 transition-all";

function getMatchLabel(match: MatchHistoryItem): string {
  const playedAt = dayjs(match.playedAt).format("YYYY-MM-DD");
  const typeLabel = match.type === "LUNCH" ? "점심" : "저녁";
  return `${playedAt} · ${typeLabel} · ${match.games.length}경기`;
}

export default function MatchFeedbackPage() {
  const [matches, setMatches] = useState<MatchHistoryItem[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<string>("");
  const [matchSearchText, setMatchSearchText] = useState<string>("");
  const [isLoadingMatches, setIsLoadingMatches] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<MatchFeedback | null>(null);
  const [target, setTarget] = useState<FeedbackTarget>("game");
  // null = 선수 전적 불러오는 중
  const [heroRecords, setHeroRecords] = useState<PlayerHeroRecords | null>(null);
  // 피드백을 불러온 내전 id. 불러오기 전/실패 시엔 편집을 막아 기존 피드백을 모르고 덮어쓰지 않게 한다.
  const [loadedMatchId, setLoadedMatchId] = useState<string | null>(null);
  const [selectedGameId, setSelectedGameId] = useState<string>("");
  const [draft, setDraft] = useState<string>("");
  const [isPreview, setIsPreview] = useState<boolean>(false);
  const [saveResult, setSaveResult] = useState<SaveResult>({ status: "idle" });

  const filteredMatches = useMemo(() => {
    const trimmed = matchSearchText.trim();
    return trimmed ? matches.filter((match) => getMatchLabel(match).includes(trimmed)) : matches;
  }, [matchSearchText, matches]);

  const selectedMatch = useMemo(
    () => matches.find((match) => match.id === selectedMatchId) ?? null,
    [matches, selectedMatchId],
  );

  const selectedGame = selectedMatch?.games.find((game) => game.id === selectedGameId) ?? null;
  const previewTeamNames = useMemo<Readonly<Partial<Record<1 | 2, string>>> | undefined>(() => {
    if (!selectedMatch) return undefined;
    const t1 = selectedMatch.teams.find((t) => t.teamNumber === 1)?.leader;
    const t2 = selectedMatch.teams.find((t) => t.teamNumber === 2)?.leader;
    return {
      1: t1 ? teamNameOf(t1.name) : "1팀",
      2: t2 ? teamNameOf(t2.name) : "2팀",
    };
  }, [selectedMatch]);
  const previewActiveHeroes = useMemo<ReadonlySet<Hero> | undefined>(() => {
    const games = target === "summary" ? (selectedMatch?.games ?? []) : selectedGame ? [selectedGame] : [];
    if (games.length === 0) return undefined;
    return new Set<Hero>(
      games.flatMap((game) =>
        game.teams.flatMap((team) => [...team.members.map((m) => m.hero), ...team.bans.map((b) => b.hero)]),
      ),
    );
  }, [selectedMatch, selectedGame, target]);
  const [promptScope, setPromptScope] = useState<"game" | "match">("game");
  const aiPrompt = useMemo(() => {
    if (!selectedMatch) return "";
    if (target === "draft") {
      const records = heroRecords ?? {};
      if (promptScope === "match") return buildMatchDraftFeedbackPrompt(selectedMatch, records);
      return selectedGame ? buildDraftFeedbackPrompt(selectedMatch, selectedGame, records) : "";
    }
    // 경기와 총평은 한 프롬프트다. 총평은 하루 전체 프롬프트에서만 나온다.
    if (promptScope === "match" || target === "summary") return buildMatchFeedbackPrompt(selectedMatch);
    return selectedGame ? buildReplayFeedbackPrompt(selectedMatch, selectedGame) : "";
  }, [target, promptScope, selectedMatch, selectedGame, heroRecords]);
  const effectiveScope = target === "summary" ? "match" : promptScope;
  const isWaitingRecords = target === "draft" && heroRecords === null;
  const [isPromptCopied, setIsPromptCopied] = useState<boolean>(false);

  const handleCopyPrompt = async () => {
    await navigator.clipboard.writeText(aiPrompt);
    setIsPromptCopied(true);
    setTimeout(() => setIsPromptCopied(false), 1500);
  };

  const savedText = savedTextOf(feedback, target, selectedGameId);
  const isDirty = draft !== savedText;
  const isLocked = !selectedMatch || loadedMatchId !== selectedMatch.id || saveResult.status === "saving";

  useEffect(() => {
    const run = async (): Promise<void> => {
      setIsLoadingMatches(true);
      try {
        const response = await fetch("/api/matches?take=80", { cache: "no-store" });
        const data: MatchHistoryItem[] | ApiErrorResponse = await response.json();
        if (!response.ok) {
          throw new Error("error" in data ? data.error : "내전 목록 조회에 실패했습니다.");
        }
        const linked = await resolveDeepLinkedMatch(data as MatchHistoryItem[]);
        setMatches(linked.matches);
        setSelectedMatchId(linked.matchId);
      } catch (err) {
        setSaveResult({ status: "error", message: err instanceof Error ? err.message : "알 수 없는 오류" });
      } finally {
        setIsLoadingMatches(false);
      }
    };

    void run();
  }, []);

  // 내전이 바뀌면 그 내전의 피드백을 불러오고 첫 판·경기 피드백을 선택한다.
  useEffect(() => {
    const firstGameId = selectedMatch?.games[0]?.id ?? "";
    setFeedback(null);
    setTarget("game");
    setLoadedMatchId(null);
    setSelectedGameId(firstGameId);
    setDraft("");
    setSaveResult({ status: "idle" });
    if (!selectedMatch) {
      return;
    }

    let cancelled = false;
    fetch(`/api/matches/${selectedMatch.id}/feedback`, { cache: "no-store" })
      .then(async (response) => {
        const data: MatchFeedback | ApiErrorResponse = await response.json();
        if (!response.ok || "error" in data) {
          throw new Error("error" in data ? data.error : "피드백 조회에 실패했습니다.");
        }
        if (!cancelled) {
          setFeedback(data);
          setDraft(savedTextOf(data, "game", firstGameId));
          setLoadedMatchId(selectedMatch.id);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setSaveResult({ status: "error", message: err instanceof Error ? err.message : "알 수 없는 오류" });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedMatch]);

  // 프롬프트용 선수 영웅 전적. 내전 날짜 이전 판만 센다.
  useEffect(() => {
    setHeroRecords(null);
    if (!selectedMatch) {
      return;
    }

    let cancelled = false;
    void fetchPlayerHeroRecords(selectedMatch).then((records) => {
      if (!cancelled) setHeroRecords(records);
    });

    return () => {
      cancelled = true;
    };
  }, [selectedMatch]);

  const confirmDiscard = (): boolean => !isDirty || window.confirm("저장하지 않은 변경이 있습니다. 버릴까요?");

  const handleSelectMatch = (matchId: string) => {
    if (confirmDiscard()) setSelectedMatchId(matchId);
  };

  const handleSelectGame = (gameId: string) => {
    if (gameId === selectedGameId || !confirmDiscard()) return;
    setSelectedGameId(gameId);
    setDraft(savedTextOf(feedback, target, gameId));
    setSaveResult({ status: "idle" });
  };

  const handleSelectTarget = (next: FeedbackTarget) => {
    if (next === target || !confirmDiscard()) return;
    setTarget(next);
    setDraft(savedTextOf(feedback, next, selectedGameId));
    setSaveResult({ status: "idle" });
  };

  const handleFile = async (file: File | undefined) => {
    if (file) setDraft(await file.text());
  };

  const handleSave = async (): Promise<void> => {
    if (!selectedMatch || (target !== "summary" && !selectedGameId)) {
      return;
    }

    setSaveResult({ status: "saving" });
    try {
      const response = await fetch(`/api/matches/${selectedMatch.id}/feedback`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target, gameId: target === "summary" ? undefined : selectedGameId, text: draft }),
      });
      const data: UpdateFeedbackResponse | ApiErrorResponse = await response.json();
      if (!response.ok || "error" in data) {
        throw new Error("error" in data ? data.error : "피드백 저장에 실패했습니다.");
      }

      setFeedback((prev) => (prev ? applySavedText(prev, data.target, data.gameId, data.text) : prev));
      setDraft(data.text ?? "");
      setSaveResult({
        status: "success",
        message: data.text === null ? "피드백이 삭제되었습니다." : "피드백이 저장되었습니다.",
      });
    } catch (err) {
      setSaveResult({ status: "error", message: err instanceof Error ? err.message : "알 수 없는 오류" });
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a12] text-white">
      <TopBar title="📝 피드백 입력" value="admin-feedback" />

      <main className="w-full px-6 py-8">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="bg-white/5 backdrop-blur-xl rounded-2xl p-6 border border-white/10">
            <div className="flex flex-col md:flex-row gap-4 md:items-end">
              <div className="space-y-2 w-full">
                <label htmlFor="feedback-match-select" className="text-sm font-medium text-gray-400">
                  내전 선택
                </label>
                <select
                  id="feedback-match-select"
                  value={selectedMatchId}
                  onChange={(event) => handleSelectMatch(event.target.value)}
                  className={INPUT_CLASS}
                  disabled={isLoadingMatches || saveResult.status === "saving"}
                >
                  <option value="" className="bg-[#1a1a2e]">
                    {isLoadingMatches ? "불러오는 중..." : "내전을 선택하세요"}
                  </option>
                  {filteredMatches.map((match) => (
                    <option key={match.id} value={match.id} className="bg-[#1a1a2e]">
                      {getMatchLabel(match)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2 w-full md:max-w-sm">
                <label htmlFor="feedback-match-search" className="text-sm font-medium text-gray-400">
                  검색(라벨)
                </label>
                <input
                  id="feedback-match-search"
                  value={matchSearchText}
                  onChange={(event) => setMatchSearchText(event.target.value)}
                  placeholder="예) 2026-12-15 / 저녁"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          {selectedMatch && (
            <div className="bg-white/5 backdrop-blur-xl rounded-2xl p-6 border border-white/10 space-y-4">
              <div role="radiogroup" aria-label="피드백 종류" className="flex flex-wrap gap-1.5">
                {TARGET_OPTIONS.map(([option, label]) => (
                  <button
                    type="button"
                    role="radio"
                    key={option}
                    aria-checked={target === option}
                    onClick={() => handleSelectTarget(option)}
                    disabled={isLocked}
                    className={`px-3 py-1.5 rounded-lg border text-sm font-bold ${
                      target === option
                        ? "border-cyan-400/50 bg-white/10 text-white"
                        : "border-white/10 text-gray-400 hover:bg-white/5"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div role="tablist" className="flex flex-wrap gap-2">
                {selectedMatch.games.map((game) => (
                  <button
                    type="button"
                    role="tab"
                    key={game.id}
                    aria-selected={game.id === selectedGameId}
                    onClick={() => handleSelectGame(game.id)}
                    disabled={isLocked || target === "summary"}
                    className={`px-3 py-2 rounded-lg border text-left transition-colors disabled:opacity-50 ${
                      game.id === selectedGameId
                        ? "bg-white/10 border-cyan-400/50 text-white"
                        : "bg-white/3 border-white/10 text-gray-400 hover:bg-white/5"
                    }`}
                  >
                    G{game.gameNumber} · {MAP_CATALOG[game.map].nameKo}
                    {feedback?.games[game.id] && " 📝"}
                  </button>
                ))}
              </div>

              {aiPrompt && (
                <details className="rounded-xl border border-white/10 bg-black/20 px-4 py-3">
                  <summary className="cursor-pointer text-sm font-bold text-gray-300">
                    🤖 AI 프롬프트{" "}
                    <span className="font-normal text-gray-500">
                      {target === "draft"
                        ? "— 밴픽: 명단, 밴픽 순서 읽는 법, 앞 판 밴·픽 요약, 선수 영웅 전적"
                        : "— 경기 + 총평: 팀장·실명 명단"}
                    </span>
                  </summary>
                  <div className="mt-3 space-y-2">
                    <div role="radiogroup" aria-label="프롬프트 범위" className="flex gap-1.5">
                      {(
                        [
                          ["game", `이 판만 (G${selectedGame?.gameNumber ?? "?"})`],
                          [
                            "match",
                            `하루 전체 (${selectedMatch.games.length}판, 판별 서브에이전트${target === "draft" ? "" : " + 총평"})`,
                          ],
                        ] as const
                      ).map(([scope, label]) => (
                        <button
                          type="button"
                          role="radio"
                          key={scope}
                          aria-checked={effectiveScope === scope}
                          onClick={() => setPromptScope(scope)}
                          disabled={target === "summary" && scope === "game"}
                          className={`px-2.5 py-1 rounded-lg border text-xs disabled:opacity-40 ${
                            effectiveScope === scope
                              ? "border-cyan-400/50 bg-white/10 text-white"
                              : "border-white/10 text-gray-400 hover:bg-white/5"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-gray-500">
                      {effectiveScope === "game" ? (
                        <>
                          복사한 프롬프트 뒤에 <code>npm run dump:replay -- 리플레이.StormReplay</code>로 뽑은 JSON을 붙여
                          AI에 넘기세요.
                        </>
                      ) : (
                        <>
                          그날 리플레이 폴더를 <code>npm run dump:replay -- 리플레이폴더</code>로 변환한 뒤, 생긴{" "}
                          <code>.raw.json</code> 파일을 전부 첨부하고 프롬프트를 붙여 넣으세요.
                        </>
                      )}
                    </p>
                    <textarea
                      aria-label="AI 프롬프트"
                      readOnly
                      value={aiPrompt}
                      rows={12}
                      className={`${INPUT_CLASS} font-mono text-xs`}
                    />
                    <button
                      type="button"
                      onClick={() => void handleCopyPrompt()}
                      disabled={isWaitingRecords}
                      className="px-3 py-1.5 rounded-lg border border-white/15 text-sm text-gray-300 hover:bg-white/5 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isWaitingRecords ? "선수 전적 불러오는 중…" : isPromptCopied ? "✅ 복사됨" : "프롬프트 복사"}
                    </button>
                  </div>
                </details>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <label
                  className={`px-3 py-1.5 rounded-lg border border-white/15 text-sm text-gray-300 ${
                    isLocked ? "opacity-50 cursor-not-allowed" : "hover:bg-white/5 cursor-pointer"
                  }`}
                >
                  .md 파일 불러오기
                  <input
                    type="file"
                    accept=".md,.markdown,text/markdown,text/plain"
                    className="sr-only"
                    disabled={isLocked}
                    onChange={(event) => {
                      void handleFile(event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setIsPreview((prev) => !prev)}
                  className="px-3 py-1.5 rounded-lg border border-white/15 text-sm text-gray-300 hover:bg-white/5"
                >
                  {isPreview ? "편집" : "미리보기"}
                </button>
                <span className="text-xs text-gray-500">
                  {draft.length.toLocaleString()} / 50,000자 · 비워서 저장하면 삭제됩니다.
                </span>
              </div>

              {isPreview ? (
                <div className="min-h-80 rounded-xl border border-white/10 bg-black/20 p-4">
                  {draft.trim() ? (
                    <FeedbackMarkdown
                      markdown={draft}
                      teamNames={previewTeamNames}
                      activeHeroes={previewActiveHeroes}
                      showParseWarnings
                    />
                  ) : (
                    <p className="text-gray-500">내용 없음</p>
                  )}
                </div>
              ) : (
                <textarea
                  aria-label="피드백 마크다운"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  rows={20}
                  disabled={isLocked}
                  placeholder={TARGET_PLACEHOLDER[target]}
                  className={`${INPUT_CLASS} font-mono text-sm`}
                />
              )}

              {saveResult.status !== "idle" && (
                <p
                  className={`p-3 rounded-xl border font-medium ${
                    saveResult.status === "success"
                      ? "bg-green-500/10 border-green-500/30 text-green-400"
                      : saveResult.status === "saving"
                        ? "bg-cyan-500/10 border-cyan-500/30 text-cyan-300"
                        : "bg-red-500/10 border-red-500/30 text-red-400"
                  }`}
                >
                  {saveResult.status === "saving"
                    ? "저장 중..."
                    : `${saveResult.status === "success" ? "✅" : "❌"} ${saveResult.message}`}
                </p>
              )}

              <button
                type="button"
                onClick={handleSave}
                disabled={isLocked || !isDirty}
                className="w-full px-6 py-4 rounded-xl text-white font-bold text-lg transition-all bg-gradient-to-r from-cyan-500 to-purple-600 hover:from-cyan-600 hover:to-purple-700 disabled:from-gray-600 disabled:to-gray-600 disabled:cursor-not-allowed"
              >
                {isDirty ? "피드백 저장하기" : "저장됨"}
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
