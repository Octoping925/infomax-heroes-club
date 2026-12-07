"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface Props {
  readonly matchId: string;
  readonly matchTitle: string;
}

type Feedback = { readonly type: "success" | "error"; readonly message: string } | null;

const buttonBase =
  "inline-flex min-h-10 items-center rounded-lg px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:cursor-not-allowed disabled:opacity-50";

export function MatchActions({ matchId, matchTitle }: Props) {
  const router = useRouter();
  const [room, setRoom] = useState<"test" | "club">("test");
  const [pending, setPending] = useState<"announce" | "delete" | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const readError = async (response: Response) =>
    ((await response.json().catch(() => null)) as { error?: string } | null)?.error ?? `HTTP ${response.status}`;

  const handleAnnounce = async () => {
    if (room === "club" && !window.confirm("동호회 두레이 방에 결과를 공지합니다. 진행할까요?")) return;
    setPending("announce");
    setFeedback(null);
    try {
      const response = await fetch("/api/admin/match-result-announce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matchId, room }),
      });
      if (!response.ok) throw new Error(await readError(response));
      setFeedback({
        type: "success",
        message: room === "club" ? "동호회 방에 공지했습니다." : "테스트 방에 보냈습니다.",
      });
    } catch (err) {
      setFeedback({ type: "error", message: err instanceof Error ? err.message : "공지에 실패했습니다." });
    } finally {
      setPending(null);
    }
  };

  const handleDelete = async () => {
    const typed = window.prompt(
      `"${matchTitle}" 내전과 모든 경기 기록을 삭제합니다. 되돌릴 수 없습니다.\n삭제하려면 "삭제"를 입력하세요.`,
    );
    if (typed !== "삭제") return;
    setPending("delete");
    setFeedback(null);
    try {
      const response = await fetch(`/api/matches/${matchId}`, { method: "DELETE" });
      if (!response.ok) throw new Error(await readError(response));
      router.push("/admin");
      router.refresh();
    } catch (err) {
      setFeedback({ type: "error", message: err instanceof Error ? err.message : "삭제에 실패했습니다." });
      setPending(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="announce-room" className="text-xs text-gray-400">
          두레이 결과 공지
        </label>
        <select
          id="announce-room"
          value={room}
          onChange={(event) => setRoom(event.target.value === "club" ? "club" : "test")}
          className="min-h-10 rounded-lg border border-white/10 bg-[#11111c] px-3 text-xs text-gray-100"
        >
          <option value="test">테스트 방</option>
          <option value="club">동호회 방</option>
        </select>
        <button
          type="button"
          onClick={handleAnnounce}
          disabled={pending !== null}
          className={`${buttonBase} bg-cyan-500 text-black hover:bg-cyan-400`}
        >
          {pending === "announce" ? "보내는 중…" : "결과 공지"}
        </button>
        <button
          type="button"
          onClick={handleDelete}
          disabled={pending !== null}
          className={`${buttonBase} ml-auto border border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20`}
        >
          {pending === "delete" ? "삭제 중…" : "내전 삭제"}
        </button>
      </div>
      {feedback && (
        <p role="status" className={`text-xs ${feedback.type === "success" ? "text-emerald-300" : "text-red-300"}`}>
          {feedback.message}
        </p>
      )}
    </div>
  );
}
