"use client";

import Link from "next/link";
import { type FormEvent, useMemo, useState } from "react";
import type { UpdatePlayerWithdrawalResponse } from "@/app/api/admin/players/[playerId]/route";
import {
  type AdminPlayerListItem,
  INACTIVE_AFTER_LABEL,
  isLongInactive,
  RECENT_WINDOW_LABEL,
} from "@/domain/hots/service/admin-players";
import {
  formatKoreanDateInput,
  getWithdrawnKoreanYear,
  isPlayerWithdrawn,
} from "@/domain/hots/utils/player-withdrawal";

type StatusFilter = "all" | "active" | "inactive" | "withdrawn";

interface Props {
  readonly initialPlayers: ReadonlyArray<AdminPlayerListItem>;
}

const FILTER_OPTIONS: ReadonlyArray<{ readonly id: StatusFilter; readonly label: string }> = [
  { id: "all", label: "전체" },
  { id: "active", label: "활동 중" },
  { id: "inactive", label: `${INACTIVE_AFTER_LABEL}+ 미참여` },
  { id: "withdrawn", label: "탈퇴" },
];

export function PlayerManagementClient({ initialPlayers }: Props) {
  const [players, setPlayers] = useState<AdminPlayerListItem[]>([...initialPlayers]);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [newName, setNewName] = useState("");
  const [newNickname, setNewNickname] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [dateDrafts, setDateDrafts] = useState<Record<string, string>>({});
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set());
  const [feedback, setFeedback] = useState<{ readonly type: "success" | "error"; readonly message: string } | null>(
    null,
  );

  const activeCount = useMemo(
    () => players.filter((player) => !isPlayerWithdrawn(player.withdrawnAt)).length,
    [players],
  );
  const withdrawnCount = players.length - activeCount;
  const inactiveCount = players.filter(isLongInactive).length;

  const visiblePlayers = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return players
      .filter((player) => {
        const withdrawn = isPlayerWithdrawn(player.withdrawnAt);
        if (filter === "active" && withdrawn) return false;
        if (filter === "inactive" && !isLongInactive(player)) return false;
        if (filter === "withdrawn" && !withdrawn) return false;
        if (!normalizedQuery) return true;
        return (
          player.name.toLowerCase().includes(normalizedQuery) || player.nickname.toLowerCase().includes(normalizedQuery)
        );
      })
      .toSorted((left, right) => {
        const leftWithdrawn = isPlayerWithdrawn(left.withdrawnAt);
        const rightWithdrawn = isPlayerWithdrawn(right.withdrawnAt);
        if (leftWithdrawn !== rightWithdrawn) {
          return leftWithdrawn ? 1 : -1;
        }
        return left.name.localeCompare(right.name, "ko");
      });
  }, [filter, players, query]);

  const handleAddPlayer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isAdding) return;

    const trimmedName = newName.trim();
    const trimmedNickname = newNickname.trim();
    if (!trimmedName || !trimmedNickname) {
      setFeedback({ type: "error", message: "이름과 닉네임을 모두 입력해 주세요." });
      return;
    }

    setIsAdding(true);
    setFeedback(null);

    try {
      const response = await fetch("/api/admin/players", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: trimmedName,
          nickname: trimmedNickname,
        }),
      });

      const data = (await response.json().catch(() => null)) as AdminPlayerListItem | { error?: string } | null;

      if (!response.ok || !data || !("id" in data)) {
        const message = data && "error" in data && data.error ? data.error : "멤버 추가에 실패했습니다.";
        throw new Error(message);
      }

      setPlayers((prev) => [...prev, data]);
      setNewName("");
      setNewNickname("");
      if (filter === "withdrawn") {
        setFilter("all");
      }
      setFeedback({
        type: "success",
        message: `${data.name} (${data.nickname})님을 새 멤버로 추가했습니다.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "멤버 추가에 실패했습니다.",
      });
    } finally {
      setIsAdding(false);
    }
  };

  const clearDateDraft = (playerId: string) => {
    setDateDrafts((prev) => {
      if (!(playerId in prev)) return prev;
      const next = { ...prev };
      delete next[playerId];
      return next;
    });
  };

  const updateWithdrawal = async (player: AdminPlayerListItem, nextWithdrawnAt: string | null) => {
    if (pendingIds.has(player.id)) return;

    setPendingIds((prev) => new Set(prev).add(player.id));
    setFeedback(null);

    try {
      const response = await fetch(`/api/admin/players/${encodeURIComponent(player.id)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ withdrawnAt: nextWithdrawnAt }),
      });

      const data = (await response.json().catch(() => null)) as
        | UpdatePlayerWithdrawalResponse
        | { error?: string }
        | null;

      if (!response.ok || !data || !("withdrawnAt" in data)) {
        const message = data && "error" in data && data.error ? data.error : "탈퇴 여부 저장에 실패했습니다.";
        throw new Error(message);
      }

      setPlayers((prev) =>
        prev.map((item) => (item.id === player.id ? { ...item, withdrawnAt: data.withdrawnAt } : item)),
      );
      clearDateDraft(player.id);
      const savedYear = getWithdrawnKoreanYear(data.withdrawnAt);
      setFeedback({
        type: "success",
        message:
          data.withdrawnAt !== null
            ? `${player.name} (${player.nickname})님을 탈퇴 처리했습니다. (${formatKoreanDateInput(data.withdrawnAt)} 기준 · ${savedYear !== null ? savedYear + 1 : ""}년부터 통계 드롭다운 미노출)`
            : `${player.name} (${player.nickname})님의 탈퇴 체크를 해제했습니다.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "탈퇴 여부 저장에 실패했습니다.",
      });
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(player.id);
        return next;
      });
    }
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 py-7 sm:py-10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">동호회 멤버 관리</h1>
          <p className="mt-2 text-sm leading-6 text-gray-400">
            탈퇴로 체크하면 즉시 팀 구성 후보에서 제외되고, 통계 드롭다운에서는 탈퇴 다음 해부터 제외됩니다. 탈퇴
            연도까지(예: 2026년 1월 탈퇴 시 2026년)의 통계에는 그대로 유지됩니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/strategy"
            className="inline-flex min-h-11 items-center rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-sm font-medium text-gray-200 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            전략 분석
          </Link>
          <Link
            href="/admin/match"
            className="inline-flex min-h-11 items-center rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-sm font-medium text-gray-200 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            경기 입력
          </Link>
        </div>
      </div>

      <section className="mt-6 rounded-[14px] border border-white/10 bg-white/[0.03] px-3 py-4 sm:px-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-bold text-white">신규 멤버 추가</h2>
          <p className="text-xs text-gray-400">실명과 게임 닉네임을 입력하면 바로 활동 멤버로 등록됩니다.</p>
        </div>
        <form onSubmit={(event) => void handleAddPlayer(event)} className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <label className="space-y-1">
            <span className="block text-xs font-medium text-gray-400">이름</span>
            <input
              type="text"
              value={newName}
              disabled={isAdding}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="예: 홍길동"
              required
              className="min-h-11 w-full rounded-md border border-white/15 bg-[#0a0a12] px-3 py-2 text-sm text-white placeholder:text-gray-500 focus:border-cyan-300 focus:outline-none disabled:opacity-50"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-xs font-medium text-gray-400">닉네임</span>
            <input
              type="text"
              value={newNickname}
              disabled={isAdding}
              onChange={(event) => setNewNickname(event.target.value)}
              placeholder="예: 길동"
              required
              className="min-h-11 w-full rounded-md border border-white/15 bg-[#0a0a12] px-3 py-2 text-sm text-white placeholder:text-gray-500 focus:border-cyan-300 focus:outline-none disabled:opacity-50"
            />
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={isAdding || !newName.trim() || !newNickname.trim()}
              className="min-h-11 w-full rounded-lg bg-cyan-500 px-5 py-2 text-sm font-semibold text-black transition hover:bg-cyan-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {isAdding ? "추가 중..." : "멤버 추가"}
            </button>
          </div>
        </form>
      </section>

      <section className="mt-6 rounded-[14px] border border-white/10 bg-white/[0.03] px-3 py-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
          <div className="inline-flex rounded-xl bg-white/5 p-1">
            {FILTER_OPTIONS.map((option) => {
              const count = {
                all: players.length,
                active: activeCount,
                inactive: inactiveCount,
                withdrawn: withdrawnCount,
              }[option.id];
              const isSelected = filter === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setFilter(option.id)}
                  className={`min-h-10 rounded-lg px-3.5 py-2 text-xs font-semibold tabular-nums transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                    isSelected ? "bg-cyan-500 text-black" : "text-gray-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {option.label} {count}
                </button>
              );
            })}
          </div>

          <label className="w-full sm:w-64">
            <span className="sr-only">이름 또는 닉네임 검색</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="이름 또는 닉네임 검색"
              className="min-h-11 w-full rounded-md border border-white/15 bg-[#0a0a12] px-3 py-2 text-sm text-white placeholder:text-gray-500 focus:border-cyan-300 focus:outline-none"
            />
          </label>
        </div>

        {feedback && (
          <div
            role="status"
            className={`mt-4 rounded-lg border px-3.5 py-2.5 text-sm ${
              feedback.type === "success"
                ? "border-cyan-300/40 bg-cyan-500/10 text-cyan-100"
                : "border-rose-300/40 bg-rose-500/10 text-rose-200"
            }`}
          >
            {feedback.message}
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs font-medium text-gray-400">
                <th scope="col" className="px-2 py-2.5 text-left">
                  이름
                </th>
                <th scope="col" className="px-2 py-2.5 text-left">
                  닉네임
                </th>
                <th scope="col" className="px-2 py-2.5 text-right">
                  참여 내전
                </th>
                <th scope="col" className="px-2 py-2.5 text-right">
                  최근 {RECENT_WINDOW_LABEL}
                </th>
                <th scope="col" className="px-2 py-2.5 text-right">
                  마지막 참여
                </th>
                <th scope="col" className="px-2 py-2.5 text-left">
                  상태
                </th>
                <th scope="col" className="px-2 py-2.5 text-right">
                  탈퇴 여부 / 탈퇴일
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] tabular-nums">
              {visiblePlayers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-2 py-10 text-center text-sm text-gray-400">
                    조건에 해당하는 멤버가 없습니다.
                  </td>
                </tr>
              ) : (
                visiblePlayers.map((player) => {
                  const isSaving = pendingIds.has(player.id);
                  const withdrawn = isPlayerWithdrawn(player.withdrawnAt);
                  const withdrawnYear = getWithdrawnKoreanYear(player.withdrawnAt);
                  const savedDate = player.withdrawnAt ? formatKoreanDateInput(player.withdrawnAt) : "";
                  const draftDate = dateDrafts[player.id] ?? savedDate;
                  const isDateDirty = draftDate !== savedDate;
                  const draftYear = /^\d{4}-\d{2}-\d{2}$/.test(draftDate) ? Number(draftDate.slice(0, 4)) : NaN;
                  const isDateValid = Number.isInteger(draftYear) && draftYear >= 2000 && draftYear <= 2100;

                  return (
                    <tr
                      key={player.id}
                      className={`transition-colors hover:bg-white/[0.05] ${withdrawn ? "opacity-75" : ""}`}
                    >
                      <td className="px-2 py-3 font-semibold text-white">{player.name}</td>
                      <td className="px-2 py-3 text-gray-300">{player.nickname}</td>
                      <td className="px-2 py-3 text-right text-gray-200">
                        {player.matchCount}
                        <span className="ml-0.5 text-xs text-gray-400">회</span>
                      </td>
                      <td className="px-2 py-3 text-right text-gray-200">
                        {player.recentMatchCount}
                        <span className="ml-0.5 text-xs text-gray-400">회</span>
                      </td>
                      <td
                        className={`px-2 py-3 text-right text-xs ${isLongInactive(player) ? "font-semibold text-amber-300" : "text-gray-400"}`}
                      >
                        {player.lastPlayedAt
                          ? `${formatKoreanDateInput(player.lastPlayedAt)} (${player.daysSinceLastPlayed}일 전)`
                          : "기록 없음"}
                      </td>
                      <td className="px-2 py-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            withdrawn
                              ? "border-rose-400/40 bg-rose-500/15 text-rose-200"
                              : "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                          }`}
                        >
                          {withdrawn && withdrawnYear !== null ? `${withdrawnYear}년 탈퇴` : "활동 중"}
                        </span>
                      </td>
                      <td className="px-2 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-2">
                          {withdrawn && (
                            <div className="inline-flex items-center gap-1.5">
                              <input
                                type="date"
                                min="2000-01-01"
                                max="2100-12-31"
                                value={draftDate}
                                disabled={isSaving}
                                aria-label={`${player.name} (${player.nickname}) 탈퇴일`}
                                onChange={(event) => {
                                  const nextDate = event.target.value;
                                  setDateDrafts((prev) => ({ ...prev, [player.id]: nextDate }));
                                }}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter" && isDateDirty && isDateValid) {
                                    event.preventDefault();
                                    void updateWithdrawal(player, draftDate);
                                  } else if (event.key === "Escape") {
                                    clearDateDraft(player.id);
                                  }
                                }}
                                className="min-h-10 rounded-md border border-white/15 bg-[#0a0a12] px-2.5 py-1 text-xs text-white focus:border-cyan-300 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                              />
                              {isDateDirty && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isSaving || !isDateValid}
                                    onClick={() => void updateWithdrawal(player, draftDate)}
                                    className="min-h-10 rounded-md bg-cyan-500 px-3 py-1 text-xs font-semibold text-black transition hover:bg-cyan-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    저장
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() => clearDateDraft(player.id)}
                                    className="min-h-10 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium text-gray-300 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    취소
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                          <label className="inline-flex min-h-11 cursor-pointer items-center justify-end gap-2 select-none">
                            <input
                              type="checkbox"
                              checked={withdrawn}
                              disabled={isSaving}
                              onChange={(event) => {
                                const nextWithdrawnAt = event.target.checked ? formatKoreanDateInput(new Date()) : null;
                                void updateWithdrawal(player, nextWithdrawnAt);
                              }}
                              aria-label={`${player.name} (${player.nickname}) 탈퇴 여부`}
                              className="h-4 w-4 accent-cyan-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
                            />
                            <span className="text-xs font-medium text-gray-300">
                              {isSaving ? "저장 중..." : withdrawn ? "탈퇴됨" : "탈퇴 체크"}
                            </span>
                          </label>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
