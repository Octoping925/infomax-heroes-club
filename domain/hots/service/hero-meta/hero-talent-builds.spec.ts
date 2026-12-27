import { describe, expect, it } from "vitest";
import {
  mergeBuildsByFinalTalent,
  parseAllHeroTalentBuilds,
  rankHeroTalentBuilds,
  type HeroTalentBuildRecord,
} from "./hero-talent-builds";

function makeRawSlot(tierTitle: string, talentName: string, sort: number) {
  return {
    title: tierTitle,
    talent_name: talentName,
    description: `${tierTitle} description`,
    hotkey: "Q",
    cooldown: "10",
    sort: String(sort),
    icon: `${talentName}.png`,
  };
}

function makeRawBuild(
  overrides: Partial<{ games: number; wins: number; losses: number; winRate: number; suffix: string }> = {},
) {
  const games = overrides.games ?? 50;
  const wins = overrides.wins ?? 30;
  const losses = overrides.losses ?? games - wins;
  const winRate = overrides.winRate ?? Number(((wins / games) * 100).toFixed(2));
  const suffix = overrides.suffix ?? "A";
  return {
    hero: { name: "Abathur", build_copy_name: "Abathur" },
    level_one: makeRawSlot(`L1 ${suffix}`, `AbathurL1${suffix}`, 1),
    level_four: makeRawSlot(`L4 ${suffix}`, `AbathurL4${suffix}`, 2),
    level_seven: makeRawSlot(`L7 ${suffix}`, `AbathurL7${suffix}`, 3),
    level_ten: makeRawSlot(`L10 ${suffix}`, `AbathurL10${suffix}`, 1),
    level_thirteen: makeRawSlot(`L13 ${suffix}`, `AbathurL13${suffix}`, 2),
    level_sixteen: makeRawSlot(`L16 ${suffix}`, `AbathurL16${suffix}`, 3),
    level_twenty: makeRawSlot(`L20 ${suffix}`, `AbathurL20${suffix}`, 4),
    games_played: games,
    buildData: { wins, losses },
    win_rate: winRate,
  };
}

describe("parseAllHeroTalentBuilds", () => {
  it("parses complete builds, generates in-game copy codes, and caps at 10 builds per hero", () => {
    const raw = {
      Abathur: Array.from({ length: 12 }, (_, index) =>
        makeRawBuild({ suffix: String(index + 1), games: 100 - index }),
      ),
      Lúcio: [makeRawBuild({ suffix: "Lucio", games: 40, wins: 22 })],
      Anduin: { error: "Query timed out" },
      UnknownHero: [makeRawBuild()],
    };

    const parsed = parseAllHeroTalentBuilds(raw);

    expect(parsed.buildsByHero.Abathur).toHaveLength(10);
    expect(parsed.buildsByHero.Abathur?.[0]?.buildCopyCode).toBe("[T1231234,Abathur]");
    expect(parsed.buildsByHero.Lucio).toHaveLength(1);
    expect(parsed.buildsByHero.Anduin).toBeUndefined();
    expect(parsed.erroredHeroes).toEqual(["Anduin"]);
    expect(parsed.unknownHeroes).toEqual(["UnknownHero"]);
  });

  it("supports responses wrapped in a data property and deduplicates identical builds", () => {
    const duplicate = makeRawBuild({ suffix: "Dup", games: 80, wins: 48 });
    const parsed = parseAllHeroTalentBuilds({ data: { Jaina: [duplicate, duplicate] } });
    expect(parsed.buildsByHero.Jaina).toHaveLength(1);
  });
});

describe("rankHeroTalentBuilds", () => {
  const sampleBuilds: HeroTalentBuildRecord[] = [
    {
      games: 10,
      wins: 10,
      losses: 0,
      winRate: 100,
      buildCopyCode: "[T1111111,Abathur]",
      talents: [1, 4, 7, 10, 13, 16, 20].map((tier) => ({
        tier: tier as 1 | 4 | 7 | 10 | 13 | 16 | 20,
        title: `Low ${tier}`,
        talentName: `Low${tier}`,
        description: "",
        hotkey: null,
        cooldown: null,
        sort: 1,
        icon: null,
      })),
    },
    {
      games: 200,
      wins: 116,
      losses: 84,
      winRate: 58,
      buildCopyCode: "[T2222222,Abathur]",
      talents: [1, 4, 7, 10, 13, 16, 20].map((tier) => ({
        tier: tier as 1 | 4 | 7 | 10 | 13 | 16 | 20,
        title: `Solid ${tier}`,
        talentName: `Solid${tier}`,
        description: "",
        hotkey: null,
        cooldown: null,
        sort: 2,
        icon: null,
      })),
    },
    {
      games: 30,
      wins: 18,
      losses: 12,
      winRate: 60,
      buildCopyCode: "[T3333333,Abathur]",
      talents: [1, 4, 7, 10, 13, 16, 20].map((tier) => ({
        tier: tier as 1 | 4 | 7 | 10 | 13 | 16 | 20,
        title: `Small ${tier}`,
        talentName: `Small${tier}`,
        description: "",
        hotkey: null,
        cooldown: null,
        sort: 3,
        icon: null,
      })),
    },
  ];

  it("ranks sufficient-sample builds by conservative win rate and pushes <20 game builds to the bottom unranked", () => {
    const ranked = rankHeroTalentBuilds(sampleBuilds, "winRate");

    expect(ranked.map((b) => b.games)).toEqual([200, 30, 10]);
    expect(ranked.map((b) => b.rank)).toEqual([1, 2, null]);
    expect(ranked.map((b) => b.isLowSample)).toEqual([false, false, true]);
  });

  it("supports sorting by games while keeping low-sample builds unranked at the bottom", () => {
    const ranked = rankHeroTalentBuilds(sampleBuilds, "games");

    expect(ranked.map((b) => b.games)).toEqual([200, 30, 10]);
    expect(ranked.map((b) => b.rank)).toEqual([1, 2, null]);
  });
});

describe("mergeBuildsByFinalTalent", () => {
  it("merges builds that differ only at level 20 and keeps each final talent's own stats and copy code", () => {
    const withFinal = (final: string, sort: number, games: number, wins: number) => ({
      ...makeRawBuild({ suffix: "A", games, wins }),
      level_twenty: makeRawSlot(final, final, sort),
    });
    const { buildsByHero } = parseAllHeroTalentBuilds({
      Abathur: [
        withFinal("X", 1, 15, 9),
        withFinal("Y", 2, 45, 18),
        makeRawBuild({ suffix: "B", games: 30, wins: 15 }),
      ],
    });

    const merged = mergeBuildsByFinalTalent(buildsByHero.Abathur ?? []);

    expect(merged).toHaveLength(2);
    expect(merged[0]).toMatchObject({ games: 60, wins: 27, losses: 33, winRate: 45 });
    expect(merged[0].talents.map((slot) => slot.tier)).toEqual([1, 4, 7, 10, 13, 16]);
    expect(merged[0].finalTalents.map((option) => [option.talent.title, option.games, option.buildCopyCode])).toEqual([
      ["Y", 45, "[T1231232,Abathur]"],
      ["X", 15, "[T1231231,Abathur]"],
    ]);
    expect(merged[1].finalTalents).toHaveLength(1);
  });
});
