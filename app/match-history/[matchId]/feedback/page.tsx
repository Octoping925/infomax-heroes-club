import { notFound } from "next/navigation";
import { TopBar } from "@/components/TopBar";
import { getMatchFeedback } from "@/domain/hots/service/match/feedback";
import { getMatchHistory } from "@/domain/hots/service/match-service";
import { FeedbackView } from "./FeedbackView";

// 피드백은 관리자가 수시로 고치므로 요청마다 렌더링한다.
export const dynamic = "force-dynamic";

export default async function MatchFeedbackPage({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const [[match], feedback] = await Promise.all([getMatchHistory(1, { matchId }), getMatchFeedback(matchId)]);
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
