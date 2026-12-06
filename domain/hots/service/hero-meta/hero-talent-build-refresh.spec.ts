import { describe, expect, it, vi } from "vitest";
import type { HeroTalentBuildStore } from "../../repositories/hero-talent-build-snapshot";
import { refreshHeroTalentBuilds, type HeroTalentBuildSource } from "./hero-talent-build-refresh";

const validRaw = {
  Abathur: [
    {
      hero: { name: "Abathur", build_copy_name: "Abathur" },
      level_one: { title: "Pressurized Glands", talent_name: "AbathurL1", description: "d", sort: "1" },
      level_four: { title: "Adrenal Overload", talent_name: "AbathurL4", description: "d", sort: "2" },
      level_seven: { title: "Networked Carapace", talent_name: "AbathurL7", description: "d", sort: "2" },
      level_ten: { title: "Ultimate Evolution", talent_name: "AbathurL10", description: "d", sort: "1" },
      level_thirteen: { title: "Soma Transference", talent_name: "AbathurL13", description: "d", sort: "1" },
      level_sixteen: { title: "Adrenaline Boost", talent_name: "AbathurL16", description: "d", sort: "2" },
      level_twenty: { title: "Hivemind", talent_name: "AbathurL20", description: "d", sort: "3" },
      games_played: 50,
      buildData: { wins: 30, losses: 20 },
      win_rate: 60,
    },
  ],
};

function setup(overrides?: {
  snapshot?: Awaited<ReturnType<HeroTalentBuildStore["getSnapshot"]>>;
  fetchResult?: Awaited<ReturnType<HeroTalentBuildSource["fetchTalentBuilds"]>>;
  pollResult?: Awaited<ReturnType<HeroTalentBuildSource["pollJob"]>>;
}) {
  const store: HeroTalentBuildStore = {
    getSnapshot: vi.fn(async () => overrides?.snapshot ?? null),
    getHeroBuilds: vi.fn(async () => ({ snapshot: null, heroBuilds: null })),
    claimRun: vi.fn(async () => true),
    claimPoll: vi.fn(async () => true),
    saveReady: vi.fn(async () => {}),
    savePending: vi.fn(async () => {}),
    saveFailure: vi.fn(async () => {}),
  };
  const source: HeroTalentBuildSource = {
    getLatestMajorSubPatch: vi.fn(async () => "2.55.17"),
    fetchTalentBuilds: vi.fn(async () => overrides?.fetchResult ?? { kind: "ready" as const, raw: validRaw }),
    pollJob: vi.fn(async () => overrides?.pollResult ?? { kind: "ready" as const, raw: validRaw }),
  };
  return { store, source };
}

describe("refreshHeroTalentBuilds", () => {
  it("fetches and persists talent builds for the requested audience in fetch mode", async () => {
    const deps = setup();
    const result = await refreshHeroTalentBuilds({
      audience: "quick_match",
      mode: "fetch",
      now: new Date("2026-12-03T00:00:00.000Z"),
      deadline: Date.now() + 10_000,
      ...deps,
    });

    expect(result).toEqual({
      audience: "quick_match",
      mode: "fetch",
      status: "ready",
      patch: "2.55.17",
      heroes: 1,
      erroredHeroes: 0,
    });
    expect(deps.source.fetchTalentBuilds).toHaveBeenCalledWith("2.55.17", "quick_match");
    expect(deps.store.saveReady).toHaveBeenCalledTimes(1);
  });

  it("does not call any Heroes Profile endpoint in poll-only mode when no job is pending", async () => {
    const deps = setup({
      snapshot: { patch: "2.55.17", fetchedAt: new Date(), jobPath: null, pendingPatch: null, nextPollAt: null },
    });
    const result = await refreshHeroTalentBuilds({
      audience: "all",
      mode: "poll-only",
      now: new Date("2026-12-03T00:20:00.000Z"),
      deadline: Date.now() + 10_000,
      ...deps,
    });

    expect(result.status).toBe("no-pending");
    expect(deps.source.getLatestMajorSubPatch).not.toHaveBeenCalled();
    expect(deps.source.fetchTalentBuilds).not.toHaveBeenCalled();
    expect(deps.source.pollJob).not.toHaveBeenCalled();
  });

  it("polls only the saved job path in poll-only mode without starting a new quota-consuming fetch", async () => {
    const deps = setup({
      snapshot: {
        patch: "2.55.16",
        fetchedAt: new Date("2026-11-30T00:00:00.000Z"),
        jobPath: "/jobs/talent-123",
        pendingPatch: "2.55.17",
        nextPollAt: null,
      },
    });

    const result = await refreshHeroTalentBuilds({
      audience: "platinum_plus",
      mode: "poll-only",
      now: new Date("2026-12-03T00:20:00.000Z"),
      deadline: Date.now() + 10_000,
      ...deps,
    });

    expect(result).toMatchObject({ status: "ready", patch: "2.55.17", heroes: 1 });
    expect(deps.source.fetchTalentBuilds).not.toHaveBeenCalled();
    expect(deps.source.pollJob).toHaveBeenCalledWith("/jobs/talent-123");
    expect(deps.store.saveReady).toHaveBeenCalledTimes(1);
  });

  it("clears expired job path in poll-only mode without triggering a new fetch", async () => {
    const deps = setup({
      snapshot: {
        patch: "2.55.16",
        fetchedAt: null,
        jobPath: "/jobs/expired",
        pendingPatch: "2.55.17",
        nextPollAt: null,
      },
    });
    vi.mocked(deps.source.pollJob).mockRejectedValueOnce(Object.assign(new Error("Not Found"), { status: 404 }));

    const result = await refreshHeroTalentBuilds({
      audience: "all",
      mode: "poll-only",
      now: new Date("2026-12-03T00:20:00.000Z"),
      deadline: Date.now() + 10_000,
      ...deps,
    });

    expect(result.status).toBe("failed");
    expect(deps.source.fetchTalentBuilds).not.toHaveBeenCalled();
    expect(deps.store.savePending).toHaveBeenCalledWith("all", null, null, null);
    expect(deps.store.saveFailure).toHaveBeenCalledTimes(1);
  });
});
