import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getHeroBuilds = vi.fn();
vi.mock("@/config/prisma", () => ({ prisma: {} }));
vi.mock("@/domain/hots/repositories/hero-talent-build-snapshot", () => ({
  createHeroTalentBuildStore: () => ({ getHeroBuilds }),
}));

import { GET } from "./route";

const buildFixture = {
  games: 120,
  wins: 72,
  losses: 48,
  winRate: 60,
  buildCopyCode: "[T1221123,Abathur]",
  talents: [
    {
      tier: 1,
      title: "Pressurized Glands",
      talentName: "AbathurMasteryPressurizedGlands",
      description: "desc",
      hotkey: "W",
      cooldown: null,
      sort: 1,
      icon: null,
    },
    {
      tier: 4,
      title: "Adrenal Overload",
      talentName: "AbathurSymbioteAdrenalOverload",
      description: "desc",
      hotkey: "Q",
      cooldown: null,
      sort: 2,
      icon: null,
    },
    {
      tier: 7,
      title: "Networked Carapace",
      talentName: "AbathurSymbioteCarapaceNetworkedCarapace",
      description: "desc",
      hotkey: "E",
      cooldown: null,
      sort: 2,
      icon: null,
    },
    {
      tier: 10,
      title: "Ultimate Evolution",
      talentName: "AbathurHeroicAbilityUltimateEvolution",
      description: "desc",
      hotkey: "Heroic",
      cooldown: "70",
      sort: 1,
      icon: null,
    },
    {
      tier: 13,
      title: "Soma Transference",
      talentName: "AbathurSymbioteSomaTransference",
      description: "desc",
      hotkey: "W",
      cooldown: null,
      sort: 1,
      icon: null,
    },
    {
      tier: 16,
      title: "Adrenaline Boost",
      talentName: "AbathurSymbioteAdrenalineBoost",
      description: "desc",
      hotkey: "E",
      cooldown: null,
      sort: 2,
      icon: null,
    },
    {
      tier: 20,
      title: "Hivemind",
      talentName: "AbathurSymbioteHivemind",
      description: "desc",
      hotkey: "Q",
      cooldown: null,
      sort: 3,
      icon: null,
    },
  ],
};

describe("GET /api/tier/heroes/talents", () => {
  beforeEach(() => {
    getHeroBuilds.mockReset();
    getHeroBuilds.mockResolvedValue({
      snapshot: {
        patch: "2.55.17",
        fetchedAt: new Date(),
        jobPath: null,
        pendingPatch: null,
        nextPollAt: null,
      },
      heroBuilds: {
        patch: "2.55.17",
        fetchedAt: new Date(),
        builds: [buildFixture],
      },
    });
  });

  it("returns ranked builds with resolved local talent images and 120h stale check", async () => {
    const response = await GET(
      new NextRequest("http://localhost/api/tier/heroes/talents?audience=quick_match&hero=Abathur"),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.status).toBe("ready");
    expect(body.audience).toBe("quick_match");
    expect(body.hero).toBe("Abathur");
    expect(body.stale).toBe(false);
    expect(body.builds).toHaveLength(1);
    expect(body.builds[0].rank).toBe(1);
    expect(body.builds[0].finalTalents[0].buildCopyCode).toBe("[T1221123,Abathur]");
    expect(body.builds[0].talents[0].imagePath).toBe("/talents/abathur/PressurizedGlands.png");
  });

  it("returns pending when no snapshot has been stored yet", async () => {
    getHeroBuilds.mockResolvedValueOnce({ snapshot: null, heroBuilds: null });
    const response = await GET(new NextRequest("http://localhost/api/tier/heroes/talents?audience=all&hero=Abathur"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.status).toBe("pending");
    expect(body.builds).toEqual([]);
  });

  it("rejects missing or unknown heroes and invalid audiences", async () => {
    expect((await GET(new NextRequest("http://localhost/api/tier/heroes/talents?audience=all"))).status).toBe(400);
    expect((await GET(new NextRequest("http://localhost/api/tier/heroes/talents?audience=all&hero=Nope"))).status).toBe(
      400,
    );
    expect(
      (await GET(new NextRequest("http://localhost/api/tier/heroes/talents?audience=aram&hero=Abathur"))).status,
    ).toBe(400);
    expect(getHeroBuilds).not.toHaveBeenCalled();
  });
});
