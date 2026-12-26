"use client";

import { useEffect, useState } from "react";
import { HERO_CATALOG } from "@/domain/hots/constants";
import { TopBar } from "@/components/TopBar";
import { Chip } from "@/components/Chip";
import { Hero } from "@/domain/hots/models";
import type { MatchHistoryItem } from "@/domain/hots/types/match-contract";
import { resolveDeepLinkedMatch } from "../deep-link";
import dayjs from "dayjs";
import { compact, uniq } from "es-toolkit";
import { diffFields, formatChangeMessage } from "../change-summary";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useConfirm } from "@/components/ConfirmProvider";
import { Spinner } from "@/components/ui/spinner";

type MatchBansResponse = {
  matchId: string;
  games: {
    id: string;
    gameNumber: number;
    map: string;
    teams: {
      id: string; // gameTeamId
      teamNumber: number;
      bans: {
        banOrder: number;
        hero: Hero;
      }[];
    }[];
  }[];
};

type BanSlots = readonly [Hero | null, Hero | null, Hero | null];

type SaveResult =
  | { readonly status: "idle" }
  | { readonly status: "saving" }
  | { readonly status: "success"; readonly message: string }
  | { readonly status: "error"; readonly message: string };

const DEFAULT_BAN_SLOTS: BanSlots = [null, null, null] as const;

function createBanSlotsFromResponse(response: MatchBansResponse): Record<string, BanSlots> {
  const result: Record<string, BanSlots> = {};

  for (const game of response.games) {
    for (const team of game.teams) {
      const slots: (Hero | null)[] = [null, null, null];
      for (const ban of team.bans) {
        const index = ban.banOrder - 1;
        if (index >= 0 && index < 3) {
          slots[index] = ban.hero;
        }
      }
      result[team.id] = [slots[0], slots[1], slots[2]];
    }
  }

  return result;
}

function getMatchLabel(match: MatchHistoryItem): string {
  const playedAt = dayjs(match.playedAt).format("YYYY-MM-DD");
  const typeLabel = match.type === "LUNCH" ? "점심" : "저녁";
  const winnerLabel = match.winnerTeamNumber === null ? "무승부" : `${match.winnerTeamNumber}팀 승`;
  return `${playedAt} · ${typeLabel} · ${match.games.length}경기 · ${winnerLabel}`;
}

function getTeamMembersLabel(members: MatchHistoryItem["games"][number]["teams"][number]["members"]): string {
  if (members.length === 0) return "-";
  return members.map((m) => m.player.nickname).join(", ");
}

function validateTeamSlots(slots: BanSlots): string | null {
  const heroes = compact(slots);
  const uniqueHeroes = uniq(heroes);

  if (heroes.length !== uniqueHeroes.length) {
    return "동일 팀에서 같은 영웅을 중복 밴할 수 없습니다.";
  }
  return null;
}

export default function MatchBansPage() {
  const [matches, setMatches] = useState<MatchHistoryItem[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<string>("");
  const [selectedMatch, setSelectedMatch] = useState<MatchHistoryItem | null>(null);
  const [banSlotsByGameTeamId, setBanSlotsByGameTeamId] = useState<Record<string, BanSlots>>({});
  // 저장 전 변경 확인용: 마지막으로 불러오거나 저장한 밴
  const [baselineSlots, setBaselineSlots] = useState<Record<string, BanSlots>>({});
  const confirm = useConfirm();
  const [saveResult, setSaveResult] = useState<SaveResult>({ status: "idle" });
  const [isLoadingMatches, setIsLoadingMatches] = useState<boolean>(false);
  const [isLoadingBans, setIsLoadingBans] = useState<boolean>(false);
  const [matchSearchText, setMatchSearchText] = useState<string>("");

  const heroOptions = Object.entries(HERO_CATALOG).toSorted((a, b) => a[1].nameKo.localeCompare(b[1].nameKo, "ko"));

  const filteredMatches = (() => {
    const trimmed = matchSearchText.trim();
    if (!trimmed) return matches;
    return matches.filter((m) => getMatchLabel(m).includes(trimmed));
  })();

  useEffect(() => {
    const run = async () => {
      setIsLoadingMatches(true);
      try {
        const response = await fetch("/api/matches?take=80", {
          cache: "no-store",
        });
        const data: MatchHistoryItem[] = await response.json();
        if (!response.ok) {
          throw new Error("내전 목록 조회에 실패했습니다.");
        }
        const linked = await resolveDeepLinkedMatch(data);
        setMatches(linked.matches);
        setSelectedMatchId(linked.matchId);
      } catch (err) {
        const message = err instanceof Error ? err.message : "알 수 없는 오류";
        setSaveResult({ status: "error", message });
      } finally {
        setIsLoadingMatches(false);
      }
    };

    void run();
  }, []);

  useEffect(() => {
    if (!selectedMatchId) {
      setSelectedMatch(null);
      setBanSlotsByGameTeamId({});
      return;
    }

    const match = matches.find((m) => m.id === selectedMatchId) ?? null;
    setSelectedMatch(match);

    const run = async () => {
      setIsLoadingBans(true);
      setSaveResult({ status: "idle" });
      try {
        const response = await fetch(`/api/matches/${selectedMatchId}/bans`, {
          cache: "no-store",
        });
        const data: MatchBansResponse | { error: string } = await response.json();
        if (!response.ok) {
          const message = "error" in data ? data.error : "밴 조회에 실패했습니다.";
          throw new Error(message);
        }

        const nextMap = createBanSlotsFromResponse(data as MatchBansResponse);
        setBanSlotsByGameTeamId(nextMap);
        setBaselineSlots(nextMap);
      } catch (err) {
        const message = err instanceof Error ? err.message : "알 수 없는 오류";
        setSaveResult({ status: "error", message });
      } finally {
        setIsLoadingBans(false);
      }
    };

    run();
  }, [matches, selectedMatchId]);

  const handleChangeBanSlot = (gameTeamId: string, index: 0 | 1 | 2, hero: Hero | null) => {
    setBanSlotsByGameTeamId((prev) => {
      const current = prev[gameTeamId] ?? DEFAULT_BAN_SLOTS;
      const next: [Hero | null, Hero | null, Hero | null] = [current[0], current[1], current[2]];
      next[index] = hero;
      return { ...prev, [gameTeamId]: next };
    });
  };

  const handleClearTeamBans = (gameTeamId: string) => {
    setBanSlotsByGameTeamId((prev) => ({
      ...prev,
      [gameTeamId]: DEFAULT_BAN_SLOTS,
    }));
  };

  const handleSave = async () => {
    if (!selectedMatch) return;

    // 클라이언트 중복 밴 방지(서버에서도 검증함)
    for (const game of selectedMatch.games) {
      for (const team of game.teams) {
        const slots = banSlotsByGameTeamId[team.id] ?? DEFAULT_BAN_SLOTS;
        const error = validateTeamSlots(slots);
        if (error) {
          setSaveResult({
            status: "error",
            message: `${game.gameNumber}경기 ${team.teamNumber}팀: ${error}`,
          });
          return;
        }
      }
    }

    const toBanFields = (slotsById: Record<string, BanSlots>) =>
      Object.fromEntries(
        Object.entries(slotsById).map(([id, slots]) => [id, { 밴1: slots[0], 밴2: slots[1], 밴3: slots[2] }]),
      );
    const teamLabels = new Map(
      selectedMatch.games.flatMap((game) =>
        game.teams.map((team) => [team.id, `${game.gameNumber}경기 ${team.teamNumber}팀`] as const),
      ),
    );
    const changeSummary = formatChangeMessage(
      diffFields(
        toBanFields(baselineSlots),
        toBanFields(banSlotsByGameTeamId),
        (id, field) => `${teamLabels.get(id) ?? id} ${field}`,
        (value) => HERO_CATALOG[value as Hero]?.nameKo ?? String(value),
      ),
    );
    if (!changeSummary) {
      setSaveResult({ status: "error", message: "변경 사항이 없습니다." });
      return;
    }
    if (!(await confirm({ ...changeSummary, confirmLabel: "저장" }))) return;

    setSaveResult({ status: "saving" });

    try {
      const updates = selectedMatch.games.flatMap((game) =>
        game.teams.map((team) => {
          const slots = banSlotsByGameTeamId[team.id] ?? DEFAULT_BAN_SLOTS;
          return {
            gameTeamId: team.id,
            bans: [
              { banOrder: 1 as const, hero: slots[0] },
              { banOrder: 2 as const, hero: slots[1] },
              { banOrder: 3 as const, hero: slots[2] },
            ],
          };
        }),
      );

      const response = await fetch(`/api/matches/${selectedMatch.id}/bans`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      });

      const data: { success: true } | { error: string } = await response.json();
      if (!response.ok) {
        const message = "error" in data ? data.error : "저장에 실패했습니다.";
        throw new Error(message);
      }

      setBaselineSlots(banSlotsByGameTeamId);
      setSaveResult({
        status: "success",
        message: "밴 정보가 저장되었습니다.",
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "알 수 없는 오류";
      setSaveResult({ status: "error", message });
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a12] text-white">
      <TopBar title="🚫 내전 밴 입력/수정" value="bans" />

      <main className="w-full px-6 py-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <Card className="p-6 space-y-4">
            <div className="flex flex-col md:flex-row gap-4 md:items-end md:justify-between">
              <div className="space-y-2 w-full">
                <label htmlFor="bans-match-select" className="text-sm font-medium text-gray-400">
                  내전 선택
                </label>
                <NativeSelect
                  id="bans-match-select"
                  value={selectedMatchId}
                  onChange={(e) => setSelectedMatchId(e.target.value)}
                  className="w-full"
                  disabled={isLoadingMatches}
                >
                  <NativeSelectOption value="">
                    {isLoadingMatches ? "불러오는 중..." : "내전을 선택하세요"}
                  </NativeSelectOption>
                  {filteredMatches.map((m) => (
                    <NativeSelectOption key={m.id} value={m.id}>
                      {getMatchLabel(m)}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>

              <div className="space-y-2 w-full md:max-w-sm">
                <label htmlFor="bans-match-search" className="text-sm font-medium text-gray-400">
                  검색(라벨)
                </label>
                <Input
                  id="bans-match-search"
                  value={matchSearchText}
                  onChange={(e) => setMatchSearchText(e.target.value)}
                  placeholder="예) 2025-12-12 / 점심 / 3경기"
                />
              </div>
            </div>

            {selectedMatch && (
              <div className="text-sm text-gray-400">
                선택됨: <span className="text-gray-200">{getMatchLabel(selectedMatch)}</span>{" "}
                <span className="text-gray-600">(matchId: {selectedMatch.id})</span>
              </div>
            )}

            {(isLoadingBans || isLoadingMatches) && selectedMatchId && (
              <div className="text-sm text-gray-400 flex items-center gap-2">
                <Spinner className="size-4" />밴 정보를 불러오는 중...
              </div>
            )}
          </Card>

          {selectedMatch?.games?.map((game) => (
            <Card key={game.id} className="p-6 space-y-6">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-bold">{game.gameNumber}번째 경기</h2>
                  <Chip textSize="sm" className="px-3 py-1 bg-cyan-500/20 border border-cyan-500/30 rounded-full">
                    {game.map}
                  </Chip>
                </div>
                <div className="text-sm text-gray-400">
                  승리:{" "}
                  <span className="text-gray-200">
                    {game.winnerTeamNumber === null ? "무승부" : `${game.winnerTeamNumber}팀`}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {game.teams.map((team) => {
                  const slots = banSlotsByGameTeamId[team.id] ?? DEFAULT_BAN_SLOTS;
                  const teamError = validateTeamSlots(slots);

                  return (
                    <div key={team.id} className="bg-white/5 rounded-2xl border border-white/10 p-5 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="space-y-1">
                          <div className="text-lg font-bold">{team.teamNumber}팀 밴</div>
                          <div className="text-xs text-gray-500">gameTeamId: {team.id}</div>
                        </div>
                        <Button onClick={() => handleClearTeamBans(team.id)} variant="outline" size="sm">
                          비우기
                        </Button>
                      </div>

                      <div className="text-sm text-gray-400">
                        멤버: <span className="text-gray-200">{getTeamMembersLabel(team.members)}</span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {([0, 1, 2] as const).map((i) => {
                          const value = slots[i];

                          return (
                            <div key={i} className="space-y-2">
                              <label htmlFor={`ban-slot-${team.id}-${i}`} className="text-xs text-gray-500">
                                {i + 1}밴
                              </label>
                              <NativeSelect
                                id={`ban-slot-${team.id}-${i}`}
                                value={value ?? ""}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  handleChangeBanSlot(team.id, i, v === "" ? null : (v as Hero));
                                }}
                                className="w-full"
                              >
                                <NativeSelectOption value="">선택 안 함</NativeSelectOption>
                                {heroOptions.map(([key, value]) => (
                                  <NativeSelectOption key={key} value={key}>
                                    {value.nameKo}
                                  </NativeSelectOption>
                                ))}
                              </NativeSelect>
                            </div>
                          );
                        })}
                      </div>

                      {teamError && (
                        <div className="p-3 rounded-xl border bg-red-500/10 border-red-500/30 text-red-400 text-sm">
                          {teamError}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}

          {selectedMatch && (
            <div className="space-y-4">
              {saveResult.status !== "idle" && saveResult.status !== "saving" && (
                <div
                  className={`p-4 rounded-xl border ${
                    saveResult.status === "success"
                      ? "bg-green-500/10 border-green-500/30 text-green-400"
                      : "bg-red-500/10 border-red-500/30 text-red-400"
                  }`}
                >
                  <p className="font-medium">
                    {saveResult.status === "success" ? "✅ " : "❌ "}
                    {saveResult.message}
                  </p>
                </div>
              )}

              <Button onClick={handleSave} disabled={saveResult.status === "saving" || isLoadingBans} size="xl">
                {saveResult.status === "saving" ? (
                  <span className="flex items-center justify-center gap-2">
                    <Spinner className="size-5" />
                    저장 중...
                  </span>
                ) : (
                  "밴 저장하기"
                )}
              </Button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
