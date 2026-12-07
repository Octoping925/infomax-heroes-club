import Link from "next/link";
import { notFound } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { prisma } from "@/config/prisma";
import { loadMatchHealth, MATCH_ISSUE_META } from "@/domain/hots/service/match-health";
import { loadMatchResultSummary } from "@/domain/hots/service/match-result-summary";
import { formatMatchTitle } from "../../_components/MatchHealthList";
import { MatchActions } from "./MatchActions";

export const dynamic = "force-dynamic";

const EDIT_LINKS = [
  { label: "스탯·포지션", href: (id: string) => `/admin/match/stats?matchId=${id}` },
  { label: "밴", href: (id: string) => `/admin/match/bans?matchId=${id}` },
  { label: "유튜브 영상", href: (id: string) => `/admin/match/video?matchId=${id}` },
  { label: "특성 JSON", href: () => "/admin/match/talents" },
] as const;

function formatLength(seconds: number): string {
  if (seconds <= 0) return "-";
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export default async function AdminMatchDetailPage({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const [summary, [health]] = await Promise.all([
    loadMatchResultSummary(prisma, matchId),
    loadMatchHealth(prisma, { matchId }),
  ]);
  if (!summary || !health) notFound();

  const title = formatMatchTitle(health);

  return (
    <div className="min-h-screen bg-[#0a0a12] text-white">
      <TopBar title="🗂️ 내전 상세" value="admin-match-detail" />
      <main className="mx-auto w-full max-w-4xl space-y-8 px-4 py-8 sm:px-6">
        <div className="space-y-1">
          <Link href="/admin" className="text-xs text-cyan-300 hover:underline">
            ← 관리 홈
          </Link>
          <h2 className="text-xl font-bold">{title}</h2>
        </div>

        <section aria-labelledby="checklist-heading" className="space-y-3">
          <h3 id="checklist-heading" className="text-sm font-bold text-gray-300">
            입력 체크리스트
          </h3>
          {health.issues.length === 0 ? (
            <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
              빠진 항목이 없습니다.
            </p>
          ) : (
            <ul className="space-y-2">
              {health.issues.map((issue) => {
                const meta = MATCH_ISSUE_META[issue.kind];
                return (
                  <li
                    key={issue.kind}
                    className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm"
                  >
                    <span className="text-amber-200">
                      {meta.label} {issue.count}
                      {meta.unit}
                    </span>
                    {meta.fixPath ? (
                      <Link
                        href={meta.fixPath(matchId)}
                        className="text-xs font-semibold text-cyan-300 hover:underline"
                      >
                        고치러 가기 →
                      </Link>
                    ) : (
                      <span className="text-xs text-gray-400">리플레이로 다시 입력해야 합니다</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="edit-heading" className="space-y-3">
          <h3 id="edit-heading" className="text-sm font-bold text-gray-300">
            항목별 수정
          </h3>
          <nav className="flex flex-wrap gap-2">
            {EDIT_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href(matchId)}
                className="inline-flex min-h-10 items-center rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-gray-200 transition hover:bg-white/10"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </section>

        <section aria-labelledby="teams-heading" className="space-y-3">
          <h3 id="teams-heading" className="text-sm font-bold text-gray-300">
            팀 편성
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {summary.teams.map((team) => (
              <div key={team.teamNumber} className="rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-sm font-bold">
                  {team.teamNumber}팀{" "}
                  <span className="text-xs font-normal text-gray-400">👑 {team.leaderNickname}</span>
                </p>
                <p className="mt-1 text-sm text-gray-300">{team.memberNicknames.join(", ")}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="games-heading" className="space-y-3">
          <h3 id="games-heading" className="text-sm font-bold text-gray-300">
            경기
          </h3>
          <ul className="divide-y divide-white/10 rounded-xl border border-white/10 bg-white/5 text-sm">
            {summary.games.map((game) => (
              <li key={game.gameNumber} className="flex flex-wrap justify-between gap-2 px-4 py-2.5">
                <span>
                  {game.gameNumber}경기 · {game.mapName}
                </span>
                <span className="text-gray-400">
                  {game.winnerTeamNumber === null ? "무승부" : `${game.winnerTeamNumber}팀 승`} ·{" "}
                  {formatLength(game.gameLength)}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="actions-heading" className="space-y-3 border-t border-white/10 pt-6">
          <h3 id="actions-heading" className="text-sm font-bold text-gray-300">
            작업
          </h3>
          <MatchActions matchId={matchId} matchTitle={title} />
        </section>
      </main>
    </div>
  );
}
