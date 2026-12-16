import { revalidatePath } from "next/cache";

/**
 * 내전·선수 데이터가 바뀌면 ISR로 캐시된 공개 페이지를 무효화한다.
 * Route Handler에서 호출하면 다음 방문 시 페이지가 다시 렌더링된다.
 */
export function revalidateMatchPages(): void {
  revalidatePath("/stats");
  revalidatePath("/match-history");
  revalidatePath("/match-history/[matchId]/feedback", "page");
}
