import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { prisma } from "@/config/prisma";
import { loadMatchHealth, MATCH_ISSUE_META, type MatchIssueKind } from "@/domain/hots/service/match-health";
import { MatchHealthList } from "../_components/MatchHealthList";

export const dynamic = "force-dynamic";

const STALE_AFTER_HOURS = 48;
// 특성 빌드는 일·수요일에만 수집하므로(vercel.json) 최대 간격 4일 + 여유 1일
const TALENT_STALE_AFTER_HOURS = 120;
const ISSUE_KINDS = Object.keys(MATCH_ISSUE_META) as MatchIssueKind[];

type SyncRow = {
  readonly label: string;
  readonly patch: string | null;
  readonly fetchedAt: Date | null;
  readonly nextPollAt: Date | null;
  readonly lastError: string | null;
  readonly staleAfterHours: number;
};

/** 서버는 UTC로 돌기 때문에 KST로 직접 옮겨서 표시한다. */
function formatTime(value: Date | null): string {
  if (!value) return "-";
  return new Date(value.getTime() + 9 * 3_600_000).toISOString().slice(5, 16).replace("T", " ");
}

function isStale(row: SyncRow, now: Date): boolean {
  return !row.fetchedAt || now.getTime() - row.fetchedAt.getTime() > row.staleAfterHours * 3_600_000;
}

export default async function AdminHealthPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const [{ kind }, matches, metaSnapshots, talentSnapshots] = await Promise.all([
    searchParams,
    loadMatchHealth(prisma),
    prisma.heroMetaSnapshot.findMany({ orderBy: { key: "asc" } }),
    prisma.heroTalentBuildSnapshot.findMany({ orderBy: { key: "asc" } }),
  ]);
  const selectedKind = ISSUE_KINDS.find((k) => k === kind) ?? null;
  const now = new Date();

  const affectedByKind = new Map(
    ISSUE_KINDS.map((k) => [k, matches.filter((m) => m.issues.some((issue) => issue.kind === k)).length]),
  );
  const listed = matches.filter((m) =>
    selectedKind ? m.issues.some((issue) => issue.kind === selectedKind) : m.issues.length > 0,
  );

  const syncRows: SyncRow[] = [
    ...metaSnapshots.flatMap((s) => [
      {
        label: `영웅 통계 · ${s.key}`,
        patch: s.patch,
        fetchedAt: s.fetchedAt,
        nextPollAt: s.nextPollAt,
        lastError: s.lastError,
        staleAfterHours: STALE_AFTER_HOURS,
      },
      {
        label: `맵 통계 · ${s.key}`,
        patch: s.mapPatch,
        fetchedAt: s.mapFetchedAt,
        nextPollAt: s.mapNextPollAt,
        lastError: s.mapLastError,
        staleAfterHours: STALE_AFTER_HOURS,
      },
    ]),
    ...talentSnapshots.map((s) => ({
      label: `특성 빌드 · ${s.key}`,
      patch: s.patch,
      fetchedAt: s.fetchedAt,
      nextPollAt: s.nextPollAt,
      lastError: s.lastError,
      staleAfterHours: TALENT_STALE_AFTER_HOURS,
    })),
  ];

  return (
    <div className="min-h-screen bg-[#0a0a12] text-white">
      <TopBar title="🩺 데이터 점검" value="admin-health" />
      <main className="mx-auto w-full max-w-5xl space-y-10 px-4 py-8 sm:px-6">
        <section aria-labelledby="issues-heading" className="space-y-4">
          <div>
            <h2 id="issues-heading" className="text-lg font-bold">
              내전 데이터 누락
            </h2>
            <p className="mt-1 text-xs text-gray-400">
              전체 {matches.length}개 내전 중 문제가 있는 내전 수입니다. 예전 수동 입력 내전은 스탯·경기 시간이 비어
              있을 수 있습니다.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/health"
              aria-current={selectedKind === null ? "page" : undefined}
              className={`min-h-10 rounded-lg px-3 py-2 text-xs font-semibold ${selectedKind === null ? "bg-cyan-500 text-black" : "bg-white/5 text-gray-300 hover:bg-white/10"}`}
            >
              전체 {matches.filter((m) => m.issues.length > 0).length}
            </Link>
            {ISSUE_KINDS.map((k) => (
              <Link
                key={k}
                href={`/admin/health?kind=${k}`}
                aria-current={selectedKind === k ? "page" : undefined}
                className={`min-h-10 rounded-lg px-3 py-2 text-xs font-semibold ${selectedKind === k ? "bg-cyan-500 text-black" : "bg-white/5 text-gray-300 hover:bg-white/10"}`}
              >
                {MATCH_ISSUE_META[k].label} {affectedByKind.get(k)}
              </Link>
            ))}
          </div>
          <MatchHealthList matches={listed} emptyText="해당하는 내전이 없습니다." />
        </section>

        <section aria-labelledby="sync-heading" className="space-y-4">
          <div>
            <h2 id="sync-heading" className="text-lg font-bold">
              Heroes Profile 수집 상태
            </h2>
            <p className="mt-1 text-xs text-gray-400">
              /tier 페이지 데이터입니다. 마지막 수집이 {STALE_AFTER_HOURS}시간(특성 빌드는 {TALENT_STALE_AFTER_HOURS}
              시간)보다 오래됐거나 오류가 있으면 노란색으로 표시합니다.
            </p>
          </div>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left text-xs text-gray-400">
                  <th scope="col" className="px-3 py-2.5">
                    항목
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    패치
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    마지막 수집
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    다음 확인
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    오류
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] tabular-nums">
                {syncRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-gray-400">
                      수집 기록이 없습니다.
                    </td>
                  </tr>
                ) : (
                  syncRows.map((row) => {
                    const warn = isStale(row, now) || row.lastError !== null;
                    return (
                      <tr key={row.label} className={warn ? "bg-amber-500/10" : undefined}>
                        <td className="px-3 py-2.5 font-medium">{row.label}</td>
                        <td className="px-3 py-2.5 text-gray-300">{row.patch ?? "-"}</td>
                        <td className={`px-3 py-2.5 ${isStale(row, now) ? "text-amber-300" : "text-gray-300"}`}>
                          {formatTime(row.fetchedAt)}
                        </td>
                        <td className="px-3 py-2.5 text-gray-400">{formatTime(row.nextPollAt)}</td>
                        <td
                          className="max-w-xs truncate px-3 py-2.5 text-xs text-amber-300"
                          title={row.lastError ?? ""}
                        >
                          {row.lastError ?? ""}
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
    </div>
  );
}
