import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { prisma } from "@/config/prisma";
import { loadMatchHealth } from "@/domain/hots/service/match-health";
import { MatchHealthList } from "./_components/MatchHealthList";

export const dynamic = "force-dynamic";

const SECTIONS = [
  {
    title: "내전 전",
    links: [
      { href: "/admin/balancer", label: "팀 밸런서", desc: "참석자로 50:50 편성 추천" },
      { href: "/matchup", label: "매치업 프리뷰", desc: "예상 승률 확인·두레이 대진표 공지" },
      { href: "/admin/strategy", label: "전략 작전판", desc: "상대 조합·맵 메타 분석" },
    ],
  },
  {
    title: "내전 후",
    links: [
      { href: "/admin/match", label: "경기 입력", desc: "리플레이 업로드로 내전 생성" },
      { href: "/admin/health", label: "데이터 점검", desc: "누락 항목·메타 수집 상태" },
      { href: "/admin/match/talents", label: "특성 JSON", desc: "특성 일괄 보정" },
      { href: "/admin/match/feedback", label: "피드백", desc: "경기·밴픽·총평 마크다운 피드백 입력" },
    ],
  },
  {
    title: "운영",
    links: [{ href: "/admin/players", label: "멤버 관리", desc: "신규 멤버·탈퇴·출석 현황" }],
  },
] as const;

function formatKst(value: Date): string {
  return new Date(value.getTime() + 9 * 3_600_000).toISOString().slice(5, 16).replace("T", " ");
}

export default async function AdminHomePage() {
  const [recentMatches, auditLogs] = await Promise.all([
    loadMatchHealth(prisma, { take: 8 }),
    prisma.adminAuditLog.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  const pendingCount = recentMatches.filter((m) => m.issues.length > 0).length;

  return (
    <div className="min-h-screen bg-[#0a0a12] text-white">
      <TopBar title="🛠️ 관리" value="admin" />
      <main className="mx-auto w-full max-w-5xl space-y-10 px-4 py-8 sm:px-6">
        <div className="grid gap-6 md:grid-cols-3">
          {SECTIONS.map((section) => (
            <section key={section.title} aria-label={section.title} className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wide text-gray-400">{section.title}</h2>
              <ul className="space-y-2">
                {section.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="block rounded-xl border border-white/10 bg-white/5 px-4 py-3 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                    >
                      <span className="block text-sm font-semibold">{link.label}</span>
                      <span className="block text-xs text-gray-400">{link.desc}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <section aria-labelledby="recent-heading" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="recent-heading" className="text-lg font-bold">
              최근 내전
            </h2>
            <span className="text-xs text-gray-400">
              {pendingCount > 0 ? `${pendingCount}개 내전에 빠진 항목이 있습니다` : "최근 내전은 모두 입력 완료"}
            </span>
          </div>
          <MatchHealthList matches={recentMatches} />
        </section>

        <section aria-labelledby="audit-heading" className="space-y-3">
          <h2 id="audit-heading" className="text-lg font-bold">
            최근 관리자 요청
          </h2>
          {auditLogs.length === 0 ? (
            <p className="text-sm text-gray-400">기록이 없습니다.</p>
          ) : (
            <ul className="divide-y divide-white/[0.06] rounded-xl border border-white/10 bg-white/5 text-xs tabular-nums">
              {auditLogs.map((log) => (
                <li key={log.id} className="flex flex-wrap gap-x-3 gap-y-1 px-4 py-2.5">
                  <span className="text-gray-400">{formatKst(log.createdAt)}</span>
                  <span className="font-semibold text-cyan-300">{log.method}</span>
                  <span className="break-all text-gray-200">{log.path}</span>
                  <span className="ml-auto text-gray-400">{log.ip ?? "-"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
