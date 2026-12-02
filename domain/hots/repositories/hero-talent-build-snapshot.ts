import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type { Hero } from "../models";
import { isTalentTier } from "../models/talent";
import type { HeroMetaAudience } from "../service/hero-meta/hero-meta-filters";
import type { HeroMetaTalentSlot, HeroTalentBuildRecord } from "../service/hero-meta/hero-talent-builds";

export interface HeroTalentBuildSnapshotState {
  readonly patch: string | null;
  readonly fetchedAt: Date | null;
  readonly jobPath: string | null;
  readonly pendingPatch: string | null;
  readonly nextPollAt: Date | null;
}

export interface HeroTalentBuildHeroResult {
  readonly snapshot: HeroTalentBuildSnapshotState | null;
  readonly heroBuilds: {
    readonly patch: string;
    readonly builds: HeroTalentBuildRecord[];
    readonly fetchedAt: Date;
  } | null;
}

export interface HeroTalentBuildStore {
  getSnapshot(audience: HeroMetaAudience): Promise<HeroTalentBuildSnapshotState | null>;
  getHeroBuilds(audience: HeroMetaAudience, hero: Hero): Promise<HeroTalentBuildHeroResult>;
  claimRun(audience: HeroMetaAudience, runDate: string, now: Date, leaseUntil: Date): Promise<boolean>;
  claimPoll(audience: HeroMetaAudience, now: Date, leaseUntil: Date): Promise<boolean>;
  saveReady(
    audience: HeroMetaAudience,
    patch: string,
    buildsByHero: Partial<Record<Hero, HeroTalentBuildRecord[]>>,
    fetchedAt: Date,
  ): Promise<void>;
  savePending(
    audience: HeroMetaAudience,
    patch: string | null,
    jobPath: string | null,
    nextPollAt: Date | null,
  ): Promise<void>;
  saveFailure(audience: HeroMetaAudience, message: string): Promise<void>;
}

function readTalentSlot(raw: unknown): HeroMetaTalentSlot {
  if (typeof raw !== "object" || raw === null) {
    throw new Error("저장된 특성 슬롯 형식이 손상되었습니다.");
  }
  const slot = raw as Record<string, unknown>;
  if (
    typeof slot.tier !== "number" ||
    !isTalentTier(slot.tier) ||
    typeof slot.title !== "string" ||
    typeof slot.talentName !== "string" ||
    typeof slot.description !== "string" ||
    (slot.hotkey !== null && typeof slot.hotkey !== "string") ||
    (slot.cooldown !== null && typeof slot.cooldown !== "string") ||
    (slot.sort !== null && typeof slot.sort !== "number") ||
    (slot.icon !== null && typeof slot.icon !== "string")
  ) {
    throw new Error("저장된 특성 슬롯 형식이 손상되었습니다.");
  }

  return {
    tier: slot.tier,
    title: slot.title,
    talentName: slot.talentName,
    description: slot.description,
    hotkey: slot.hotkey,
    cooldown: slot.cooldown,
    sort: slot.sort,
    icon: slot.icon,
  };
}

function readBuilds(raw: unknown): HeroTalentBuildRecord[] {
  if (!Array.isArray(raw)) {
    throw new Error("저장된 특성 빌드 데이터가 손상되었습니다.");
  }
  return raw.map((value) => {
    if (typeof value !== "object" || value === null) {
      throw new Error("저장된 특성 빌드 데이터가 손상되었습니다.");
    }
    const row = value as Record<string, unknown>;
    if (
      ![row.games, row.wins, row.losses, row.winRate].every(
        (num) => typeof num === "number" && Number.isFinite(num),
      ) ||
      (row.buildCopyCode !== null && typeof row.buildCopyCode !== "string") ||
      !Array.isArray(row.talents)
    ) {
      throw new Error("저장된 특성 빌드 데이터가 손상되었습니다.");
    }
    return {
      games: row.games as number,
      wins: row.wins as number,
      losses: row.losses as number,
      winRate: row.winRate as number,
      buildCopyCode: row.buildCopyCode as string | null,
      talents: row.talents.map(readTalentSlot),
    };
  });
}

type TalentBuildPrismaClient = Pick<
  PrismaClient,
  "heroTalentBuildSnapshot" | "heroTalentBuildHero" | "$transaction"
>;

export function createHeroTalentBuildStore(client: TalentBuildPrismaClient): HeroTalentBuildStore {
  const snapshots = client.heroTalentBuildSnapshot;
  const heroBuilds = client.heroTalentBuildHero;

  return {
    async getSnapshot(audience) {
      const row = await snapshots.findUnique({ where: { key: audience } });
      if (!row) return null;
      return {
        patch: row.patch,
        fetchedAt: row.fetchedAt,
        jobPath: row.jobPath,
        pendingPatch: row.pendingPatch,
        nextPollAt: row.nextPollAt,
      };
    },

    async getHeroBuilds(audience, hero) {
      const [snapshotRow, heroRow] = await Promise.all([
        snapshots.findUnique({ where: { key: audience } }),
        heroBuilds.findUnique({ where: { audience_hero: { audience, hero } } }),
      ]);

      return {
        snapshot: snapshotRow
          ? {
              patch: snapshotRow.patch,
              fetchedAt: snapshotRow.fetchedAt,
              jobPath: snapshotRow.jobPath,
              pendingPatch: snapshotRow.pendingPatch,
              nextPollAt: snapshotRow.nextPollAt,
            }
          : null,
        heroBuilds: heroRow
          ? {
              patch: heroRow.patch,
              builds: readBuilds(heroRow.builds),
              fetchedAt: heroRow.fetchedAt,
            }
          : null,
      };
    },

    async claimRun(audience, runDate, now, leaseUntil) {
      await snapshots.upsert({ where: { key: audience }, create: { key: audience }, update: {} });
      const result = await snapshots.updateMany({
        where: {
          key: audience,
          AND: [
            { OR: [{ lastRunDate: null }, { lastRunDate: { lt: runDate } }] },
            { OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }] },
          ],
        },
        data: { lastRunDate: runDate, leaseUntil },
      });
      return result.count === 1;
    },

    async claimPoll(audience, now, leaseUntil) {
      const result = await snapshots.updateMany({
        where: {
          key: audience,
          jobPath: { not: null },
          OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }],
        },
        data: { leaseUntil },
      });
      return result.count === 1;
    },

    async saveReady(audience, patch, buildsByHero, fetchedAt) {
      const entries = Object.entries(buildsByHero) as Array<[Hero, HeroTalentBuildRecord[]]>;
      await client.$transaction([
        snapshots.upsert({
          where: { key: audience },
          create: {
            key: audience,
            patch,
            fetchedAt,
          },
          update: {
            patch,
            fetchedAt,
            jobPath: null,
            pendingPatch: null,
            nextPollAt: null,
            leaseUntil: null,
            lastError: null,
          },
        }),
        ...entries.map(([hero, builds]) =>
          heroBuilds.upsert({
            where: { audience_hero: { audience, hero } },
            create: {
              audience,
              hero,
              patch,
              builds: builds as unknown as Prisma.InputJsonValue,
              fetchedAt,
            },
            update: {
              patch,
              builds: builds as unknown as Prisma.InputJsonValue,
              fetchedAt,
            },
          }),
        ),
      ]);
    },

    async savePending(audience, patch, jobPath, nextPollAt) {
      await snapshots.upsert({
        where: { key: audience },
        create: { key: audience, pendingPatch: patch, jobPath, nextPollAt },
        update: { pendingPatch: patch, jobPath, nextPollAt, leaseUntil: null },
      });
    },

    async saveFailure(audience, message) {
      await snapshots.upsert({
        where: { key: audience },
        create: { key: audience, lastError: message },
        update: { lastError: message, leaseUntil: null },
      });
    },
  };
}
