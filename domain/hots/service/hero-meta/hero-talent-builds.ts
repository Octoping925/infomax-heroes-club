import { calculateConservativeWinRateScore } from "@/app/stats/utils/conservative-win-rate";
import { groupBy, sumBy } from "es-toolkit";
import { HERO_CATALOG } from "../../constants";
import type { Hero, TalentTier } from "../../models";

export const MIN_TALENT_BUILD_GAMES = 20;
export const MAX_TALENT_BUILDS_PER_HERO = 10;
export const TALENT_BUILD_STALE_MS = 120 * 3_600_000;

export type TalentBuildSort = "winRate" | "games";

export interface HeroMetaTalentSlot {
  readonly tier: TalentTier;
  readonly title: string;
  readonly talentName: string;
  readonly description: string;
  readonly hotkey: string | null;
  readonly cooldown: string | null;
  readonly sort: number | null;
  readonly icon: string | null;
}

export interface HeroMetaTalentSlotWithImage extends HeroMetaTalentSlot {
  readonly imagePath: string | null;
}

export interface HeroTalentBuildRecord {
  readonly games: number;
  readonly wins: number;
  readonly losses: number;
  readonly winRate: number;
  readonly buildCopyCode: string | null;
  readonly talents: ReadonlyArray<HeroMetaTalentSlot>;
}

/** 같은 1~16레벨 빌드에서 갈라지는 20레벨 특성 선택지 */
export interface FinalTalentOption<Slot extends HeroMetaTalentSlot = HeroMetaTalentSlot> {
  readonly talent: Slot;
  readonly games: number;
  readonly winRate: number;
  readonly buildCopyCode: string | null;
}

export interface MergedTalentBuild<Slot extends HeroMetaTalentSlot = HeroMetaTalentSlot>
  extends Omit<HeroTalentBuildRecord, "talents" | "buildCopyCode"> {
  /** 1~16레벨 특성 */
  readonly talents: ReadonlyArray<Slot>;
  /** 경기수 내림차순 */
  readonly finalTalents: ReadonlyArray<FinalTalentOption<Slot>>;
}

export interface HeroTalentBuildRow extends MergedTalentBuild<HeroMetaTalentSlotWithImage> {
  readonly conservativeWinRate: number;
  readonly isLowSample: boolean;
  readonly rank: number | null;
}

export interface ParsedAllHeroTalentBuilds {
  readonly buildsByHero: Partial<Record<Hero, HeroTalentBuildRecord[]>>;
  readonly erroredHeroes: Hero[];
  readonly unknownHeroes: string[];
}

const LEVEL_KEYS: ReadonlyArray<readonly [string, TalentTier]> = [
  ["level_one", 1],
  ["level_four", 4],
  ["level_seven", 7],
  ["level_ten", 10],
  ["level_thirteen", 13],
  ["level_sixteen", 16],
  ["level_twenty", 20],
];

const HERO_BY_NORMALIZED_NAME = new Map(Object.keys(HERO_CATALOG).map((name) => [normalizeName(name), name as Hero]));

function normalizeName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function numeric(value: unknown): number | null {
  if (typeof value !== "number" && (typeof value !== "string" || value.trim() === "")) return null;
  const result = Number(value);
  return Number.isFinite(result) && result >= 0 ? result : null;
}

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseSortIndex(value: unknown): number | null {
  const num = numeric(value);
  if (num === null || !Number.isInteger(num) || num < 1 || num > 9) return null;
  return num;
}

function parseTalentSlot(rawSlot: unknown, tier: TalentTier): HeroMetaTalentSlot | null {
  const slot = asRecord(rawSlot);
  if (!slot) return null;

  const title = nonEmptyString(slot.title);
  const talentName = nonEmptyString(slot.talent_name) ?? title;
  if (!title || !talentName) return null;

  return {
    tier,
    title,
    talentName,
    description: typeof slot.description === "string" ? slot.description.trim() : "",
    hotkey: nonEmptyString(slot.hotkey),
    cooldown: nonEmptyString(slot.cooldown),
    sort: parseSortIndex(slot.sort),
    icon: nonEmptyString(slot.icon),
  };
}

function formatBuildCopyCode(buildCopyName: string | null, talents: ReadonlyArray<HeroMetaTalentSlot>): string | null {
  if (!buildCopyName || talents.length !== LEVEL_KEYS.length) return null;
  if (talents.some((talent) => talent.sort === null)) return null;
  const digits = talents.map((talent) => String(talent.sort)).join("");
  return `[T${digits},${buildCopyName}]`;
}

function parseBuildRecord(rawBuild: unknown): HeroTalentBuildRecord | null {
  const item = asRecord(rawBuild);
  if (!item) return null;

  const talents: HeroMetaTalentSlot[] = [];
  for (const [key, tier] of LEVEL_KEYS) {
    const parsed = parseTalentSlot(item[key], tier);
    if (!parsed) return null;
    talents.push(parsed);
  }

  const buildData = asRecord(item.buildData);
  const rawWins = numeric(buildData?.wins ?? item.wins);
  const rawLosses = numeric(buildData?.losses ?? item.losses);
  const games =
    numeric(item.games_played) ??
    numeric(item.games) ??
    (rawWins !== null && rawLosses !== null ? rawWins + rawLosses : null);
  const rawWinRate = numeric(item.win_rate);

  if (games === null || (rawWins === null && rawWinRate === null)) return null;

  const wins = Math.min(games, rawWins ?? Math.round((games * rawWinRate!) / 100));
  const losses = Math.max(0, Math.min(games - wins, rawLosses ?? games - wins));
  const winRate = games === 0 ? 0 : Number((rawWinRate ?? (wins / games) * 100).toFixed(2));

  const heroMeta = asRecord(item.hero);
  const buildCopyName = nonEmptyString(heroMeta?.build_copy_name) ?? nonEmptyString(heroMeta?.name);

  return {
    games,
    wins,
    losses,
    winRate,
    buildCopyCode: formatBuildCopyCode(buildCopyName, talents),
    talents,
  };
}

function buildSignature(build: Pick<HeroTalentBuildRecord, "talents">): string {
  return build.talents.map((slot) => `${slot.tier}:${slot.talentName}`).join("|");
}

export function parseAllHeroTalentBuilds(raw: unknown): ParsedAllHeroTalentBuilds {
  const root = asRecord(raw);
  const payload = root && "data" in root ? asRecord(root.data) : root;
  if (!payload) {
    throw new Error("Heroes Profile 특성 빌드 응답 형식이 올바르지 않습니다.");
  }

  const buildsByHero: Partial<Record<Hero, HeroTalentBuildRecord[]>> = {};
  const erroredHeroes: Hero[] = [];
  const unknownHeroes: string[] = [];

  for (const [heroName, value] of Object.entries(payload)) {
    const hero = HERO_BY_NORMALIZED_NAME.get(normalizeName(heroName));
    if (!hero) {
      if (unknownHeroes.length < 20) unknownHeroes.push(heroName.slice(0, 80));
      continue;
    }

    const errorObject = asRecord(value);
    if (errorObject && "error" in errorObject) {
      erroredHeroes.push(hero);
      continue;
    }

    if (!Array.isArray(value)) {
      erroredHeroes.push(hero);
      continue;
    }

    const seen = new Set<string>();
    const builds: HeroTalentBuildRecord[] = [];
    for (const rawBuild of value) {
      const parsed = parseBuildRecord(rawBuild);
      if (!parsed) continue;
      const sig = buildSignature(parsed);
      if (seen.has(sig)) continue;
      seen.add(sig);
      builds.push(parsed);
      if (builds.length >= MAX_TALENT_BUILDS_PER_HERO) break;
    }

    buildsByHero[hero] = builds;
  }

  if (unknownHeroes.length > 0) {
    console.warn("Unmapped Heroes Profile talent-build hero names:", unknownHeroes);
  }
  if (erroredHeroes.length > 0) {
    console.warn("Heroes Profile talent-build partial hero errors:", erroredHeroes);
  }

  return { buildsByHero, erroredHeroes, unknownHeroes };
}

/** 20레벨 특성만 다른 빌드를 합친다. 승률은 원본 승률의 경기수 가중 평균이다. */
export function mergeBuildsByFinalTalent<Slot extends HeroMetaTalentSlot>(
  builds: ReadonlyArray<Omit<HeroTalentBuildRecord, "talents"> & { readonly talents: ReadonlyArray<Slot> }>,
): MergedTalentBuild<Slot>[] {
  const groups = groupBy(builds, (build) =>
    buildSignature({ talents: build.talents.filter((slot) => slot.tier !== 20) }),
  );

  return Object.values(groups).map((group) => {
    const games = sumBy(group, (build) => build.games);
    return {
      games,
      wins: sumBy(group, (build) => build.wins),
      losses: sumBy(group, (build) => build.losses),
      winRate: games === 0 ? 0 : Number((sumBy(group, (build) => build.winRate * build.games) / games).toFixed(2)),
      talents: group[0].talents.filter((slot) => slot.tier !== 20),
      finalTalents: group
        .flatMap((build) => {
          const talent = build.talents.find((slot) => slot.tier === 20);
          return talent
            ? [{ talent, games: build.games, winRate: build.winRate, buildCopyCode: build.buildCopyCode }]
            : [];
        })
        .sort((a, b) => b.games - a.games),
    };
  });
}

export function rankHeroTalentBuilds<T extends Omit<HeroTalentBuildRecord, "buildCopyCode">>(
  builds: ReadonlyArray<T>,
  sort: TalentBuildSort = "winRate",
): Array<T & { readonly conservativeWinRate: number; readonly isLowSample: boolean; readonly rank: number | null }> {
  const scored = builds.map((build) => {
    const conservativeWinRate = Number(
      calculateConservativeWinRateScore({
        totalGames: build.games,
        wins: build.wins,
        losses: build.losses,
        draws: 0,
        winRate: build.winRate,
      }).toFixed(2),
    );
    const isLowSample = build.games < MIN_TALENT_BUILD_GAMES;
    return {
      build,
      conservativeWinRate,
      isLowSample,
      signature: buildSignature(build),
    };
  });

  scored.sort((a, b) => {
    if (a.isLowSample !== b.isLowSample) {
      return a.isLowSample ? 1 : -1;
    }
    if (sort === "games") {
      return (
        b.build.games - a.build.games ||
        b.conservativeWinRate - a.conservativeWinRate ||
        b.build.winRate - a.build.winRate ||
        a.signature.localeCompare(b.signature)
      );
    }
    return (
      b.conservativeWinRate - a.conservativeWinRate ||
      b.build.winRate - a.build.winRate ||
      b.build.games - a.build.games ||
      a.signature.localeCompare(b.signature)
    );
  });

  let sufficientRank = 0;
  return scored.map((item) => ({
    ...item.build,
    conservativeWinRate: item.conservativeWinRate,
    isLowSample: item.isLowSample,
    rank: item.isLowSample ? null : ++sufficientRank,
  }));
}
