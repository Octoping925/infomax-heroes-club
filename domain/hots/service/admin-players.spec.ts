import { describe, expect, it } from "vitest";
import { isLongInactive, toAdminPlayerListItems } from "./admin-players";

const NOW = new Date("2026-12-07T03:00:00.000Z");
const daysAgo = (days: number) => ({
  matchTeam: { match: { playedAt: new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000) } },
});

describe("월례 내전 기준 출석 계산", () => {
  it("최근 6개월(180일) 안의 참여만 센다", () => {
    const [item] = toAdminPlayerListItems(
      [
        {
          id: "p1",
          name: "가",
          nickname: "가",
          withdrawnAt: null,
          matchTeamMembers: [daysAgo(10), daysAgo(179), daysAgo(181)],
        },
      ],
      NOW,
    );
    expect(item.recentMatchCount).toBe(2);
    expect(item.daysSinceLastPlayed).toBe(10);
  });

  it("활동 멤버가 120일 이상 안 나왔거나 기록이 없으면 장기 미참여다", () => {
    expect(isLongInactive({ withdrawnAt: null, daysSinceLastPlayed: 119 })).toBe(false);
    expect(isLongInactive({ withdrawnAt: null, daysSinceLastPlayed: 120 })).toBe(true);
    expect(isLongInactive({ withdrawnAt: null, daysSinceLastPlayed: null })).toBe(true);
    expect(isLongInactive({ withdrawnAt: "2026-01-01T00:00:00.000Z", daysSinceLastPlayed: 300 })).toBe(false);
  });
});
