CREATE TABLE "hero_talent_build_snapshots" (
    "key" TEXT NOT NULL,
    "patch" TEXT,
    "fetchedAt" TIMESTAMP(3),
    "jobPath" TEXT,
    "pendingPatch" TEXT,
    "nextPollAt" TIMESTAMP(3),
    "leaseUntil" TIMESTAMP(3),
    "lastRunDate" TEXT,
    "lastError" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hero_talent_build_snapshots_pkey" PRIMARY KEY ("key")
);

CREATE TABLE "hero_talent_build_heroes" (
    "audience" TEXT NOT NULL,
    "hero" "Hero" NOT NULL,
    "patch" TEXT NOT NULL,
    "builds" JSONB NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hero_talent_build_heroes_pkey" PRIMARY KEY ("audience","hero")
);

CREATE INDEX "hero_talent_build_heroes_hero_idx"
ON "hero_talent_build_heroes"("hero");

ALTER TABLE "hero_talent_build_heroes"
ADD CONSTRAINT "hero_talent_build_heroes_audience_fkey"
FOREIGN KEY ("audience") REFERENCES "hero_talent_build_snapshots"("key")
ON DELETE CASCADE ON UPDATE CASCADE;
