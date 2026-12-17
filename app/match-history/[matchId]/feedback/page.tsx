import { notFound } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { getMatchFeedback } from "@/domain/hots/service/match/feedback";
import { getMatchHistory } from "@/domain/hots/service/match-service";
import { FeedbackView } from "./FeedbackView";

// 처음 방문할 때 만들어 캐시한다(ISR). 정적 페이지라 전적의 링크가 미리 불러와 바로 열린다.
// 피드백 저장(PUT)과 내전 데이터 변경(revalidateMatchPages) 때 즉시 무효화하고, 1시간마다 안전망으로 재생성한다.
export const revalidate = 3600;

export function generateStaticParams(): Array<{ matchId: string }> {
  return [];
}

export default async function MatchFeedbackPage({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const [[match], feedback] = await Promise.all([
    getMatchHistory(1, { matchId, includeTimeline: true }),
    getMatchFeedback(matchId),
  ]);
  if (!match || !feedback) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-[#0a0a12] text-white">
      <TopBar title="📝 내전 피드백" value="match-history" />
      <main className="max-w-[1400px] mx-auto mt-5 px-3 md:px-6 pb-12">
        <FeedbackView match={match} feedback={feedback} />
      </main>
    </div>
  );
}
