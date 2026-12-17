import { describe, expect, it } from "vitest";
import { parseStoredGameTimeline } from "./game-timeline";

describe("parseStoredGameTimeline", () => {
  it("유효한 타임라인 JSON을 파싱하고 알 수 없는 영웅 키는 생략한다", () => {
    const parsed = parseStoredGameTimeline({
      samples: [
        { seconds: 0, team1Level: 1, team2Level: 1, team1Xp: 0, team2Xp: 0 },
        { seconds: 60, team1Level: 3, team2Level: 2, team1Xp: 2400, team2Xp: 1900 },
      ],
      kills: [
        { seconds: 45, killerTeam: 1, victimHero: "Jaina" },
        { seconds: 50, killerTeam: 2, victimHero: "UnknownHero" },
      ],
    });

    expect(parsed).toEqual({
      samples: [
        { seconds: 0, team1Level: 1, team2Level: 1, team1Xp: 0, team2Xp: 0 },
        { seconds: 60, team1Level: 3, team2Level: 2, team1Xp: 2400, team2Xp: 1900 },
      ],
      kills: [
        { seconds: 45, killerTeam: 1, victimHero: "Jaina" },
        { seconds: 50, killerTeam: 2 },
      ],
    });
  });

  it("null이나 깨진 구조, 빈 배열 쌍은 null을 반환한다", () => {
    expect(parseStoredGameTimeline(null)).toBeNull();
    expect(parseStoredGameTimeline(undefined)).toBeNull();
    expect(parseStoredGameTimeline({ samples: [], kills: [] })).toBeNull();
    expect(parseStoredGameTimeline({ samples: [{ seconds: -1 }], kills: [] })).toBeNull();
    expect(parseStoredGameTimeline({ samples: [], kills: [{ seconds: 10, killerTeam: 3 }] })).toBeNull();
  });
});
