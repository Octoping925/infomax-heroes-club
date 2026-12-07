"use client";

import { useEffect, useState } from "react";
import { TopBar } from "@/components/TopBar";
import { Chip } from "@/components/Chip";
import { HERO_CATALOG } from "@/domain/hots/constants";
import { Hero, HeroRole, HeroRoleLabelMap } from "@/domain/hots/models";
import type { MatchHistoryItem } from "@/domain/hots/types/match-contract";
import { resolveDeepLinkedMatch } from "../deep-link";
import type { MatchStatsResponse } from "@/app/api/matches/[matchId]/stats/route";
import type { PlayerListItem } from "@/app/api/players/route";
import dayjs from "dayjs";
import { diffFields, type FieldChange, formatChangeMessage } from "../change-summary";

type EditableStatValue = number | "";

type MemberStatInput = {
  readonly playerId: string;
  readonly hero: Hero;
  readonly position: HeroRole;
  readonly heroDamage: EditableStatValue;
  readonly siegeDamage: EditableStatValue;
  readonly damageTaken: EditableStatValue;
  readonly healingDone: EditableStatValue;
};

const STAT_FIELD_LABELS: Record<keyof MemberStatInput, string> = {
  playerId: "플레이어",
  hero: "영웅",
  position: "포지션",
  heroDamage: "영웅 피해",
  siegeDamage: "공성 피해",
  damageTaken: "받은 피해",
  healingDone: "치유",
};

type SaveResult =
  | { readonly status: "idle" }
  | { readonly status: "saving" }
  | { readonly status: "success"; readonly message: string }
  | { readonly status: "error"; readonly message: string };

const DEFAULT_MEMBER_STATS: MemberStatInput = {
  playerId: "",
  hero: "Abathur",
  position: "TANKER",
  heroDamage: 0,
  siegeDamage: 0,
  damageTaken: 0,
  healingDone: 0,
};

function getMatchLabel(match: MatchHistoryItem): string {
  const playedAt = dayjs(match.playedAt).format("YYYY-MM-DD");
  const typeLabel = match.type === "LUNCH" ? "점심" : "저녁";
  const winnerLabel = match.winnerTeamNumber === null ? "무승부" : `${match.winnerTeamNumber}팀 승`;
  return `${playedAt} · ${typeLabel} · ${match.games.length}경기 · ${winnerLabel}`;
}

function getTeamMembersLabel(team: MatchStatsResponse["games"][number]["teams"][number]): string {
  const nicknames = team.members.map((m) => m.player.nickname).join(", ");
  return nicknames.length > 0 ? nicknames : "-";
}

function createStatMapFromResponse(response: MatchStatsResponse): Record<string, MemberStatInput> {
  const result: Record<string, MemberStatInput> = {};
  for (const game of response.games) {
    for (const team of game.teams) {
      for (const member of team.members) {
        result[member.id] = {
          playerId: member.player.id,
          hero: member.hero,
          position: member.position,
          heroDamage: member.heroDamage,
          siegeDamage: member.siegeDamage,
          damageTaken: member.damageTaken,
          healingDone: member.healingDone,
        };
      }
    }
  }
  return result;
}

function parseStatValue(input: string): EditableStatValue {
  if (input === "") return "";
  const parsed = Number(input);
  if (!Number.isFinite(parsed)) return "";
  return Math.max(0, Math.floor(parsed));
}

function normalizeStatValue(input: EditableStatValue): number {
  if (input === "") return 0;
  return input;
}

export default function MatchStatsPage() {
  const [matches, setMatches] = useState<MatchHistoryItem[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<string>("");
  const [selectedMatch, setSelectedMatch] = useState<MatchHistoryItem | null>(null);
  const [statsData, setStatsData] = useState<MatchStatsResponse | null>(null);
  const [statsByMemberId, setStatsByMemberId] = useState<Record<string, MemberStatInput>>({});
  // 저장 전 변경 확인용: 마지막으로 불러오거나 저장한 값
  const [baselineStats, setBaselineStats] = useState<Record<string, MemberStatInput>>({});
  const [baselineOrder, setBaselineOrder] = useState<ReadonlyArray<string>>([]);
  const [players, setPlayers] = useState<PlayerListItem[]>([]);
  const [saveResult, setSaveResult] = useState<SaveResult>({ status: "idle" });
  const [isLoadingMatches, setIsLoadingMatches] = useState<boolean>(false);
  const [isLoadingStats, setIsLoadingStats] = useState<boolean>(false);
  const [isLoadingPlayers, setIsLoadingPlayers] = useState<boolean>(false);
  const [matchSearchText, setMatchSearchText] = useState<string>("");

  const heroOptions = Object.keys(HERO_CATALOG).toSorted((a, b) =>
    HERO_CATALOG[a as Hero].nameKo.localeCompare(HERO_CATALOG[b as Hero].nameKo, "ko"),
  );

  const positionOptions: HeroRole[] = Object.values(HeroRole);

  const filteredMatches = (() => {
    const trimmed = matchSearchText.trim();
    if (!trimmed) return matches;
    return matches.filter((m) => getMatchLabel(m).includes(trimmed));
  })();

  useEffect(() => {
    const run = async (): Promise<void> => {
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
    const run = async (): Promise<void> => {
      setIsLoadingPlayers(true);
      try {
        const response = await fetch("/api/players", {
          cache: "no-store",
        });
        const data: PlayerListItem[] = await response.json();
        if (!response.ok) {
          throw new Error("플레이어 목록 조회에 실패했습니다.");
        }
        setPlayers(data);
      } catch (err) {
        const message = err instanceof Error ? err.message : "알 수 없는 오류";
        setSaveResult({ status: "error", message });
      } finally {
        setIsLoadingPlayers(false);
      }
    };

    void run();
  }, []);

  useEffect(() => {
    if (!selectedMatchId) {
      setSelectedMatch(null);
      setStatsData(null);
      setStatsByMemberId({});
      return;
    }

    const match = matches.find((m) => m.id === selectedMatchId) ?? null;
    setSelectedMatch(match);

    const run = async () => {
      setIsLoadingStats(true);
      setSaveResult({ status: "idle" });
      try {
        const response = await fetch(`/api/matches/${selectedMatchId}/stats`, {
          cache: "no-store",
        });
        const data: MatchStatsResponse | { error: string } = await response.json();
        if (!response.ok) {
          const message = "error" in data ? data.error : "전적 조회에 실패했습니다.";
          throw new Error(message);
        }

        const typed = data as MatchStatsResponse;
        setStatsData(typed);
        setStatsByMemberId(createStatMapFromResponse(typed));
        setBaselineStats(createStatMapFromResponse(typed));
        setBaselineOrder(typed.games.map((game) => game.id));
      } catch (err) {
        const message = err instanceof Error ? err.message : "알 수 없는 오류";
        setSaveResult({ status: "error", message });
      } finally {
        setIsLoadingStats(false);
      }
    };

    void run();
  }, [matches, selectedMatchId]);

  const handleStatChange = (memberId: string, field: keyof MemberStatInput, value: string) => {
    setStatsByMemberId((prev) => {
      const current = prev[memberId] ?? DEFAULT_MEMBER_STATS;
      const parsedValue = (() => {
        if (field === "hero") return value as Hero;
        if (field === "position") return value as HeroRole;
        if (field === "playerId") return value;
        return parseStatValue(value);
      })();
      return {
        ...prev,
        [memberId]: {
          ...current,
          [field]: parsedValue,
        },
      };
    });
  };

  const moveGame = (index: number, direction: -1 | 1) => {
    setStatsData((current) => {
      if (!current) return current;
      const target = index + direction;
      if (target < 0 || target >= current.games.length) return current;
      const games = [...current.games];
      [games[index], games[target]] = [games[target], games[index]];
      return { ...current, games: games.map((game, i) => ({ ...game, gameNumber: i + 1 })) };
    });
    setSaveResult({ status: "idle" });
  };

  const handleSave = async () => {
    if (!selectedMatch || !statsData) return;

    const memberLabels = new Map(
      statsData.games.flatMap((game) =>
        game.teams.flatMap((team) =>
          team.members.map((m) => [m.id, `${game.gameNumber}경기 ${m.player.nickname}`] as const),
        ),
      ),
    );
    const nicknameById = new Map(players.map((p) => [p.id, p.nickname]));
    const formatValue = (value: unknown): string => {
      const text = String(value);
      if (text in HERO_CATALOG) return HERO_CATALOG[text as Hero].nameKo;
      if (text in HeroRoleLabelMap) return HeroRoleLabelMap[text as HeroRole];
      return nicknameById.get(text) ?? text;
    };
    const changes: FieldChange[] = diffFields(
      baselineStats,
      statsByMemberId,
      (id, field) => `${memberLabels.get(id) ?? id} ${STAT_FIELD_LABELS[field]}`,
      formatValue,
    );
    const currentOrder = statsData.games.map((game) => game.id);
    if (currentOrder.join() !== baselineOrder.join()) {
      const numberOf = (ids: ReadonlyArray<string>) => ids.map((id) => baselineOrder.indexOf(id) + 1).join(",");
      changes.push({ label: "경기 순서", from: numberOf(baselineOrder), to: numberOf(currentOrder) });
    }
    const message = formatChangeMessage(changes);
    if (!message) {
      setSaveResult({ status: "error", message: "변경 사항이 없습니다." });
      return;
    }
    if (!window.confirm(message)) return;

    setSaveResult({ status: "saving" });

    try {
      const updates = statsData.games.flatMap((game) =>
        game.teams.flatMap((team) =>
          team.members.map((member) => {
            const stats = statsByMemberId[member.id] ?? DEFAULT_MEMBER_STATS;
            return {
              gameTeamMemberId: member.id,
              playerId: stats.playerId,
              hero: stats.hero,
              position: stats.position,
              heroDamage: normalizeStatValue(stats.heroDamage),
              siegeDamage: normalizeStatValue(stats.siegeDamage),
              damageTaken: normalizeStatValue(stats.damageTaken),
              healingDone: normalizeStatValue(stats.healingDone),
            };
          }),
        ),
      );

      const response = await fetch(`/api/matches/${selectedMatch.id}/stats`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates, gameOrder: statsData.games.map((game) => game.id) }),
      });

      const data: { success: true } | { error: string } = await response.json();
      if (!response.ok) {
        const message = "error" in data ? data.error : "저장에 실패했습니다.";
        throw new Error(message);
      }

      setBaselineStats(statsByMemberId);
      setBaselineOrder(currentOrder);
      setSaveResult({
        status: "success",
        message: "전적 정보가 저장되었습니다.",
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "알 수 없는 오류";
      setSaveResult({ status: "error", message });
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a12] text-white">
      <TopBar title="📊 내전 전적 입력/수정" value="match-stats" />

      <main className="w-full px-6 py-8">
        <div className="mx-auto space-y-6">
          <div className="bg-white/5 backdrop-blur-xl rounded-2xl p-6 border border-white/10 space-y-4">
            <div className="flex flex-col md:flex-row gap-4 md:items-end md:justify-between">
              <div className="space-y-2 w-full">
                <label htmlFor="stats-match-select" className="text-sm font-medium text-gray-400">
                  내전 선택
                </label>
                <select
                  id="stats-match-select"
                  value={selectedMatchId}
                  onChange={(e) => setSelectedMatchId(e.target.value)}
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50 transition-all"
                  disabled={isLoadingMatches}
                >
                  <option value="" className="bg-[#1a1a2e]">
                    {isLoadingMatches ? "불러오는 중..." : "내전을 선택하세요"}
                  </option>
                  {filteredMatches.map((m) => (
                    <option key={m.id} value={m.id} className="bg-[#1a1a2e]">
                      {getMatchLabel(m)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 w-full md:max-w-sm">
                <label htmlFor="stats-match-search" className="text-sm font-medium text-gray-400">
                  검색(라벨)
                </label>
                <input
                  id="stats-match-search"
                  value={matchSearchText}
                  onChange={(e) => setMatchSearchText(e.target.value)}
                  placeholder="예) 2025-12-12 / 점심 / 3경기"
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50 transition-all"
                />
              </div>
            </div>

            {selectedMatch && (
              <div className="text-sm text-gray-400">
                선택됨: <span className="text-gray-200">{getMatchLabel(selectedMatch)}</span>{" "}
                <span className="text-gray-600">(matchId: {selectedMatch.id})</span>
              </div>
            )}

            {(isLoadingStats || isLoadingMatches) && selectedMatchId && (
              <div className="text-sm text-gray-400 flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                전적 정보를 불러오는 중...
              </div>
            )}
          </div>

          {statsData?.games.map((game, index) => (
            <div key={game.id} className="bg-white/5 backdrop-blur-xl rounded-2xl p-6 border border-white/10 space-y-6">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-bold">{game.gameNumber}번째 경기</h2>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => moveGame(index, -1)}
                      disabled={index === 0 || saveResult.status === "saving"}
                      aria-label={`${game.gameNumber}번째 경기 위로 이동`}
                      className="px-3 py-1 rounded-lg border border-white/20 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => moveGame(index, 1)}
                      disabled={index === statsData.games.length - 1 || saveResult.status === "saving"}
                      aria-label={`${game.gameNumber}번째 경기 아래로 이동`}
                      className="px-3 py-1 rounded-lg border border-white/20 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      ↓
                    </button>
                  </div>
                  <Chip textSize="sm" className="px-3 py-1 bg-cyan-500/20 border border-cyan-500/30 rounded-full">
                    {game.map}
                  </Chip>
                </div>
                <div className="text-sm text-gray-400">
                  결과:{" "}
                  <span className="text-gray-200">
                    {game.teams[0]?.result === "DRAW"
                      ? "무승부"
                      : game.teams[0]?.result === "WIN"
                        ? "1팀 승리"
                        : "2팀 승리"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {game.teams.map((team) => (
                  <div key={team.id} className="bg-white/5 rounded-2xl border border-white/10 p-5 space-y-4">
                    <div className="space-y-1">
                      <div className="text-lg font-bold">{team.teamNumber}팀 전적</div>
                      <div className="text-xs text-gray-500">gameTeamId: {team.id}</div>
                    </div>

                    <div className="text-sm text-gray-400">
                      멤버: <span className="text-gray-200">{getTeamMembersLabel(team)}</span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-sm min-w-[520px]">
                        <thead>
                          <tr className="text-xs text-gray-300 tracking-tight border-b border-white/5">
                            <th className="pb-2 text-left font-semibold">플레이어</th>
                            <th className="pb-2 text-left font-semibold">영웅</th>
                            <th className="pb-2 text-left font-semibold">포지션</th>
                            <th className="pb-2 text-center font-semibold">가한 피해량</th>
                            <th className="pb-2 text-center font-semibold">공성 피해량</th>
                            <th className="pb-2 text-center font-semibold">받은 피해량</th>
                            <th className="pb-2 text-center font-semibold">힐량</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {team.members.map((member) => {
                            const stats = statsByMemberId[member.id] ?? DEFAULT_MEMBER_STATS;
                            const hasCurrentPlayerOption = players.some((player) => player.id === member.player.id);
                            return (
                              <tr key={member.id}>
                                <td className="py-2.5">
                                  <select
                                    value={stats.playerId}
                                    onChange={(e) => handleStatChange(member.id, "playerId", e.target.value)}
                                    disabled={isLoadingPlayers}
                                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50 disabled:opacity-60 disabled:cursor-not-allowed"
                                  >
                                    {players.length === 0 && !hasCurrentPlayerOption && (
                                      <option value="" className="bg-[#1a1a2e]">
                                        {isLoadingPlayers ? "불러오는 중..." : "플레이어 없음"}
                                      </option>
                                    )}
                                    {!hasCurrentPlayerOption && (
                                      <option value={member.player.id} className="bg-[#1a1a2e]">
                                        {member.player.nickname} ({member.player.name} · 탈퇴)
                                      </option>
                                    )}
                                    {players.map((player) => (
                                      <option key={player.id} value={player.id} className="bg-[#1a1a2e]">
                                        {player.nickname} ({player.name})
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td className="py-2.5">
                                  <select
                                    value={stats.hero}
                                    onChange={(e) => handleStatChange(member.id, "hero", e.target.value)}
                                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50"
                                  >
                                    {heroOptions.map((hero) => (
                                      <option key={hero} value={hero} className="bg-[#1a1a2e]">
                                        {HERO_CATALOG[hero as Hero]!.nameKo}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td className="py-2.5">
                                  <select
                                    value={stats.position}
                                    onChange={(e) => handleStatChange(member.id, "position", e.target.value)}
                                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50"
                                  >
                                    {positionOptions.map((position) => (
                                      <option key={position} value={position} className="bg-[#1a1a2e]">
                                        {HeroRoleLabelMap[position]}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td className="py-2.5">
                                  <input
                                    type="number"
                                    min={0}
                                    value={stats.heroDamage}
                                    onChange={(e) => handleStatChange(member.id, "heroDamage", e.target.value)}
                                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50"
                                  />
                                </td>
                                <td className="py-2.5">
                                  <input
                                    type="number"
                                    min={0}
                                    value={stats.siegeDamage}
                                    onChange={(e) => handleStatChange(member.id, "siegeDamage", e.target.value)}
                                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50"
                                  />
                                </td>
                                <td className="py-2.5">
                                  <input
                                    type="number"
                                    min={0}
                                    value={stats.damageTaken}
                                    onChange={(e) => handleStatChange(member.id, "damageTaken", e.target.value)}
                                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50"
                                  />
                                </td>
                                <td className="py-2.5">
                                  <input
                                    type="number"
                                    min={0}
                                    value={stats.healingDone}
                                    onChange={(e) => handleStatChange(member.id, "healingDone", e.target.value)}
                                    className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500/50"
                                  />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            </div>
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

              <button
                onClick={handleSave}
                disabled={saveResult.status === "saving" || isLoadingStats}
                className={`w-full px-6 py-4 rounded-xl text-white font-bold text-lg transition-all shadow-lg ${
                  saveResult.status === "saving" || isLoadingStats
                    ? "bg-gray-600 cursor-not-allowed"
                    : "bg-linear-to-r from-cyan-500 to-purple-600 hover:from-cyan-600 hover:to-purple-700 shadow-cyan-500/25"
                }`}
                type="button"
              >
                {saveResult.status === "saving" ? (
                  <span className="flex items-center justify-center gap-2">
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    저장 중...
                  </span>
                ) : (
                  "전적 저장하기"
                )}
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
