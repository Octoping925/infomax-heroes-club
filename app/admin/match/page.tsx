import Link from "next/link";
import { fetchPlayerMap } from "@/app/api/stats/utils/player";
import { TopBar } from "@/components/TopBar";
import ManualJsonForm from "./ManualJsonForm";
import ReplayImportForm from "./ReplayImportForm";

export const dynamic = "force-dynamic";

export default async function MatchInputPage() {
  const players = Array.from((await fetchPlayerMap({ includeWithdrawn: false })).values())
    .map(({ id, name, nickname }) => ({ id, name, nickname }))
    .toSorted((a, b) => a.nickname.localeCompare(b.nickname, "ko"));

  return (
    <div className="min-h-screen bg-[#0a0a12] text-white">
      <TopBar title="📝 내전 경기 입력" value="match" />
      <main className="mx-auto w-full max-w-6xl space-y-10 px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Link
            href="/admin/players"
            className="inline-flex min-h-10 items-center rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-gray-200 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            멤버 관리 (탈퇴 설정)
          </Link>
          <Link
            href="/admin/strategy"
            className="inline-flex min-h-10 items-center rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-gray-200 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            관리자 전략 분석
          </Link>
        </div>
        <ReplayImportForm players={players} />
        <ManualJsonForm players={players} />
      </main>
    </div>
  );
}
