import { describe, expect, it } from "vitest";
import { revalidatePath } from "next/cache";
import { revalidateMatchPages } from "./revalidate";

describe("revalidateMatchPages", () => {
  it("내전 데이터가 바뀌면 모든 피드백 페이지도 무효화한다", () => {
    revalidateMatchPages();

    expect(revalidatePath).toHaveBeenCalledWith("/match-history/[matchId]/feedback", "page");
  });
});
