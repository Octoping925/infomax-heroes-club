import { TopBar } from "@/components/TopBar";

// 캐시가 없는 첫 방문에도 링크를 누르자마자 화면이 바뀌도록 하는 자리표시.
export default function Loading() {
  return (
    <div className="min-h-screen bg-[#0a0a12] text-white">
      <TopBar title="📝 내전 피드백" value="match-history" />
      <main className="max-w-[1400px] mx-auto mt-5 px-3 md:px-6 pb-12 space-y-4" aria-busy="true">
        <div className="h-7 w-72 rounded-lg bg-white/5 animate-pulse" />
        <div className="flex gap-1.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-15 w-32 rounded-lg bg-white/5 animate-pulse" />
          ))}
        </div>
        <div className="h-96 rounded-xl border border-white/10 bg-white/3 animate-pulse" />
        <p className="sr-only">피드백을 불러오는 중…</p>
      </main>
    </div>
  );
}
