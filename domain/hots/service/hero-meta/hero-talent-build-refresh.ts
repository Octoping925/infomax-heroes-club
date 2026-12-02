import type { HeroTalentBuildStore } from "../../repositories/hero-talent-build-snapshot";
import type { HeroMetaAudience } from "./hero-meta-filters";
import type { HeroMetaSourceResult } from "./hero-meta-loader";
import { parseAllHeroTalentBuilds } from "./hero-talent-builds";

export interface HeroTalentBuildSource {
  getLatestMajorSubPatch(): Promise<string>;
  fetchTalentBuilds(patch: string, audience: HeroMetaAudience): Promise<HeroMetaSourceResult>;
  pollJob(path: string): Promise<HeroMetaSourceResult>;
}

export interface HeroTalentBuildRefreshResult {
  readonly audience: HeroMetaAudience;
  readonly mode: "fetch" | "poll-only";
  readonly status: "ready" | "pending" | "failed" | "already-ran" | "no-pending";
  readonly patch: string | null;
  readonly heroes: number;
  readonly erroredHeroes: number;
  readonly error?: string;
}

function kstDate(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function retryAfterSeconds(result: Extract<HeroMetaSourceResult, { kind: "pending" }>): number {
  return Math.max(1, Math.ceil(result.retryAfterSeconds));
}

function statusOf(error: unknown): number | null {
  return typeof error === "object" && error !== null && "status" in error && typeof error.status === "number"
    ? error.status
    : null;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message.slice(0, 500) : "Heroes Profile 특성 빌드 수집에 실패했습니다.";
}

function sleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function refreshHeroTalentBuilds(deps: {
  readonly audience: HeroMetaAudience;
  readonly mode: "fetch" | "poll-only";
  readonly now: Date;
  readonly deadline: number;
  readonly store: HeroTalentBuildStore;
  readonly source: HeroTalentBuildSource;
}): Promise<HeroTalentBuildRefreshResult> {
  const { audience, mode, now, deadline, store, source } = deps;

  if (mode === "poll-only") {
    const existing = await store.getSnapshot(audience);
    if (!existing?.jobPath) {
      return {
        audience,
        mode,
        status: "no-pending",
        patch: existing?.patch ?? null,
        heroes: 0,
        erroredHeroes: 0,
      };
    }

    const claimed = await store.claimPoll(audience, now, new Date(Math.min(deadline, now.getTime() + 60_000)));
    if (!claimed) {
      return {
        audience,
        mode,
        status: "already-ran",
        patch: existing.pendingPatch ?? existing.patch,
        heroes: 0,
        erroredHeroes: 0,
      };
    }

    const snapshot = await store.getSnapshot(audience);
    if (!snapshot?.jobPath) {
      return {
        audience,
        mode,
        status: "no-pending",
        patch: snapshot?.patch ?? null,
        heroes: 0,
        erroredHeroes: 0,
      };
    }

    return pollPendingJob({
      audience,
      mode,
      patch: snapshot.pendingPatch ?? snapshot.patch ?? "unknown",
      jobPath: snapshot.jobPath,
      nextPollAt: snapshot.nextPollAt,
      deadline,
      store,
      source,
    });
  }

  const runDate = kstDate(now);
  const claimed = await store.claimRun(audience, runDate, now, new Date(Math.min(deadline, now.getTime() + 60_000)));
  if (!claimed) {
    return { audience, mode, status: "already-ran", patch: null, heroes: 0, erroredHeroes: 0 };
  }

  let patch: string;
  try {
    patch = await source.getLatestMajorSubPatch();
  } catch (error) {
    const message = errorMessage(error);
    await store.saveFailure(audience, message);
    return { audience, mode, status: "failed", patch: null, heroes: 0, erroredHeroes: 0, error: message };
  }

  const snapshot = await store.getSnapshot(audience);
  if (snapshot?.jobPath && snapshot.pendingPatch !== patch) {
    await store.savePending(audience, null, null, null);
  }

  let jobPath = snapshot?.pendingPatch === patch ? snapshot.jobPath : null;
  let retriedExpiredJob = false;

  if (jobPath && snapshot?.nextPollAt && snapshot.nextPollAt.getTime() > Date.now()) {
    const delay = snapshot.nextPollAt.getTime() - Date.now();
    if (Date.now() + delay >= deadline) {
      await store.savePending(audience, patch, jobPath, snapshot.nextPollAt);
      return { audience, mode, status: "pending", patch, heroes: 0, erroredHeroes: 0 };
    }
    await sleep(delay);
  }

  while (Date.now() < deadline) {
    try {
      const response = jobPath ? await source.pollJob(jobPath) : await source.fetchTalentBuilds(patch, audience);
      if (response.kind === "ready") {
        const parsed = parseAllHeroTalentBuilds(response.raw);
        const heroCount = Object.keys(parsed.buildsByHero).length;
        if (heroCount === 0) {
          throw new Error("Heroes Profile 응답에 저장할 수 있는 영웅 특성 빌드가 없습니다.");
        }
        await store.saveReady(audience, patch, parsed.buildsByHero, new Date());
        return {
          audience,
          mode,
          status: "ready",
          patch,
          heroes: heroCount,
          erroredHeroes: parsed.erroredHeroes.length,
        };
      }

      jobPath = response.jobPath;
      const nextPollAt = new Date(Date.now() + retryAfterSeconds(response) * 1000);
      await store.savePending(audience, patch, jobPath, nextPollAt);
      const delay = nextPollAt.getTime() - Date.now();
      if (Date.now() + delay >= deadline) {
        return { audience, mode, status: "pending", patch, heroes: 0, erroredHeroes: 0 };
      }
      await sleep(delay);
    } catch (error) {
      const status = statusOf(error);
      if (jobPath && !retriedExpiredJob && (status === 404 || status === 500)) {
        retriedExpiredJob = true;
        jobPath = null;
        await store.savePending(audience, null, null, null);
        continue;
      }
      const message = errorMessage(error);
      await store.saveFailure(audience, message);
      return { audience, mode, status: "failed", patch, heroes: 0, erroredHeroes: 0, error: message };
    }
  }

  await store.savePending(audience, patch, jobPath, new Date(Date.now() + 10_000));
  return { audience, mode, status: "pending", patch, heroes: 0, erroredHeroes: 0 };
}

async function pollPendingJob(deps: {
  readonly audience: HeroMetaAudience;
  readonly mode: "poll-only";
  readonly patch: string;
  readonly jobPath: string;
  readonly nextPollAt: Date | null;
  readonly deadline: number;
  readonly store: HeroTalentBuildStore;
  readonly source: HeroTalentBuildSource;
}): Promise<HeroTalentBuildRefreshResult> {
  const { audience, mode, patch, deadline, store, source } = deps;
  const jobPath = deps.jobPath;

  if (deps.nextPollAt && deps.nextPollAt.getTime() > Date.now()) {
    const delay = deps.nextPollAt.getTime() - Date.now();
    if (Date.now() + delay >= deadline) {
      await store.savePending(audience, patch, jobPath, deps.nextPollAt);
      return { audience, mode, status: "pending", patch, heroes: 0, erroredHeroes: 0 };
    }
    await sleep(delay);
  }

  while (Date.now() < deadline) {
    try {
      const response = await source.pollJob(jobPath);
      if (response.kind === "ready") {
        const parsed = parseAllHeroTalentBuilds(response.raw);
        const heroCount = Object.keys(parsed.buildsByHero).length;
        if (heroCount === 0) {
          throw new Error("Heroes Profile 응답에 저장할 수 있는 영웅 특성 빌드가 없습니다.");
        }
        await store.saveReady(audience, patch, parsed.buildsByHero, new Date());
        return {
          audience,
          mode,
          status: "ready",
          patch,
          heroes: heroCount,
          erroredHeroes: parsed.erroredHeroes.length,
        };
      }

      const nextPollAt = new Date(Date.now() + retryAfterSeconds(response) * 1000);
      await store.savePending(audience, patch, response.jobPath, nextPollAt);
      const delay = nextPollAt.getTime() - Date.now();
      if (Date.now() + delay >= deadline) {
        return { audience, mode, status: "pending", patch, heroes: 0, erroredHeroes: 0 };
      }
      await sleep(delay);
    } catch (error) {
      const status = statusOf(error);
      if (status === 404 || status === 500) {
        // 만료된 작업은 다음 예정 수집일에 새로 요청하도록 pending 상태만 정리하고 쿼터 호출은 하지 않는다.
        await store.savePending(audience, null, null, null);
      }
      const message = errorMessage(error);
      await store.saveFailure(audience, message);
      return { audience, mode, status: "failed", patch, heroes: 0, erroredHeroes: 0, error: message };
    }
  }

  await store.savePending(audience, patch, jobPath, new Date(Date.now() + 10_000));
  return { audience, mode, status: "pending", patch, heroes: 0, erroredHeroes: 0 };
}
