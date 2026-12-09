import { TopBar } from "@/components/TopBar";
import { getMatchHistory } from "@/domain/hots/service/match-service";
import { MatchHistory } from "./MatchHistory";

// 데이터 변경 시 revalidateMatchPages()로 즉시 갱신하고, 1시간마다 안전망으로 재생성한다.
export const revalidate = 3600;

export default async function MatchHistoryPage() {
  const matches = await getMatchHistory(200);

  return (
    <div className="min-h-screen bg-[#0a0a12] text-white">
      <TopBar title="📜 내전 전적" value="match-history" />
      <main className="max-w-[1400px] mx-auto mt-5 px-3 md:px-6 pb-12">
        <MatchHistory matches={matches} />
      </main>
    </div>
  );
}
