"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useConfirm } from "@/components/ConfirmProvider";

interface Props {
  readonly matchId: string;
  readonly matchTitle: string;
}

type Feedback = { readonly type: "success" | "error"; readonly message: string } | null;

export function MatchActions({ matchId, matchTitle }: Props) {
  const router = useRouter();
  const confirm = useConfirm();
  const [room, setRoom] = useState<"test" | "club">("test");
  const [pending, setPending] = useState<"announce" | "delete" | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const readError = async (response: Response) =>
    ((await response.json().catch(() => null)) as { error?: string } | null)?.error ?? `HTTP ${response.status}`;

  const handleAnnounce = async () => {
    if (
      room === "club" &&
      !(await confirm({ title: "동호회 두레이 방에 결과를 공지합니다. 진행할까요?", confirmLabel: "공지" }))
    ) {
      return;
    }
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
    const confirmed = await confirm({
      title: `"${matchTitle}" 내전을 삭제할까요?`,
      description: "모든 경기 기록이 함께 삭제되며 되돌릴 수 없습니다.",
      confirmLabel: "내전 삭제",
      destructive: true,
      requiredText: "삭제",
    });
    if (!confirmed) return;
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
        <NativeSelect
          id="announce-room"
          value={room}
          onChange={(event) => setRoom(event.target.value === "club" ? "club" : "test")}
          size="sm"
        >
          <NativeSelectOption value="test">테스트 방</NativeSelectOption>
          <NativeSelectOption value="club">동호회 방</NativeSelectOption>
        </NativeSelect>
        <Button onClick={handleAnnounce} disabled={pending !== null}>
          {pending === "announce" ? "보내는 중…" : "결과 공지"}
        </Button>
        <Button onClick={handleDelete} disabled={pending !== null} variant="destructive" className="ml-auto">
          {pending === "delete" ? "삭제 중…" : "내전 삭제"}
        </Button>
      </div>
      {feedback && (
        <p role="status" className={`text-xs ${feedback.type === "success" ? "text-emerald-300" : "text-red-300"}`}>
          {feedback.message}
        </p>
      )}
    </div>
  );
}
