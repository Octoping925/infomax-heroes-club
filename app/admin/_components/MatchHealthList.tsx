import Link from "next/link";
import { formatKoreanDateInput } from "@/domain/hots/utils/player-withdrawal";
import { MATCH_ISSUE_META, type MatchHealthSummary } from "@/domain/hots/service/match-health";

interface Props {
  readonly matches: ReadonlyArray<MatchHealthSummary>;
  readonly emptyText?: string;
}

export function formatMatchTitle(
  match: Pick<MatchHealthSummary, "playedAt" | "type" | "gameCount" | "winnerTeamNumber">,
) {
  const typeLabel = match.type === "LUNCH" ? "점심" : "저녁";
  const winnerLabel = match.winnerTeamNumber === null ? "무승부" : `${match.winnerTeamNumber}팀 승`;
  return `${formatKoreanDateInput(match.playedAt)} · ${typeLabel} · ${match.gameCount}경기 · ${winnerLabel}`;
}

export function MatchHealthList({ matches, emptyText = "등록된 내전이 없습니다." }: Props) {
  if (matches.length === 0) {
    return <p className="rounded-xl border border-white/10 bg-white/5 px-4 py-6 text-sm text-gray-400">{emptyText}</p>;
  }

  return (
    <ul className="divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10 bg-white/5">
      {matches.map((match) => (
        <li key={match.id}>
          <Link
            href={`/admin/match/${match.id}`}
            className="flex flex-col gap-2 px-4 py-3 transition hover:bg-white/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cyan-300 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="text-sm font-semibold text-gray-100">{formatMatchTitle(match)}</span>
            <span className="flex flex-wrap gap-1.5">
              {match.issues.length === 0 ? (
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-300">
                  입력 완료
                </span>
              ) : (
                match.issues.map((issue) => (
                  <span
                    key={issue.kind}
                    className="rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-300"
                  >
                    {MATCH_ISSUE_META[issue.kind].label} {issue.count}
                    {MATCH_ISSUE_META[issue.kind].unit}
                  </span>
                ))
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
