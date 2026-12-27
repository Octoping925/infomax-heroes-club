import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { createHeroTalentBuildStore } from "./hero-talent-build-snapshot";

describe("createHeroTalentBuildStore", () => {
  it("replaces only heroes included in buildsByHero so errored heroes keep prior rows", async () => {
    const snapshotUpsert = vi.fn((args: unknown) => ({ op: "snapshot", args }));
    const deleteMany = vi.fn((args: unknown) => ({ op: "delete", args }));
    const createMany = vi.fn((args: unknown) => ({ op: "create", args }));
    const $transaction = vi.fn(async (ops: unknown[]) => ops);

    const store = createHeroTalentBuildStore({
      heroTalentBuildSnapshot: {
        findUnique: vi.fn(),
        upsert: snapshotUpsert,
        updateMany: vi.fn(),
      },
      heroTalentBuildHero: {
        findUnique: vi.fn(),
        deleteMany,
        createMany,
      },
      $transaction,
    } as unknown as Pick<PrismaClient, "heroTalentBuildSnapshot" | "heroTalentBuildHero" | "$transaction">);

    const fetchedAt = new Date("2026-12-03T00:00:00.000Z");
    await store.saveReady("all", "2.55.17", { Abathur: [], Valla: [] }, fetchedAt);

    expect($transaction).toHaveBeenCalledTimes(1);
    expect(snapshotUpsert).toHaveBeenCalledTimes(1);
    expect($transaction.mock.calls[0]?.[0]).toHaveLength(3);
    expect(deleteMany).toHaveBeenCalledWith({ where: { audience: "all", hero: { in: ["Abathur", "Valla"] } } });
    expect(createMany).toHaveBeenCalledWith({
      data: [
        { audience: "all", hero: "Abathur", patch: "2.55.17", builds: [], fetchedAt },
        { audience: "all", hero: "Valla", patch: "2.55.17", builds: [], fetchedAt },
      ],
    });
  });

  it("claims poll only when a pending jobPath exists", async () => {
    const updateMany = vi.fn(async () => ({ count: 1 }));
    const store = createHeroTalentBuildStore({
      heroTalentBuildSnapshot: { findUnique: vi.fn(), upsert: vi.fn(), updateMany },
      heroTalentBuildHero: { findUnique: vi.fn(), upsert: vi.fn() },
      $transaction: vi.fn(),
    } as unknown as Pick<PrismaClient, "heroTalentBuildSnapshot" | "heroTalentBuildHero" | "$transaction">);

    const now = new Date("2026-12-03T00:00:00.000Z");
    const leaseUntil = new Date(now.getTime() + 60_000);

    expect(await store.claimPoll("quick_match", now, leaseUntil)).toBe(true);
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        key: "quick_match",
        jobPath: { not: null },
        OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }],
      },
      data: { leaseUntil },
    });
  });
});
