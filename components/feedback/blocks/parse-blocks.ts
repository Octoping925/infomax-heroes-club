import { HERO_CATALOG } from "@/domain/hots/constants/hero-catalog";
import { HERO_BY_KOREAN_NAME } from "@/domain/hots/constants/korean-name-lookups";
import type { Hero } from "@/domain/hots/models";

export type CustomBlockLanguage = "timeline" | "compare" | "players";

export type TeamNumber = 1 | 2;
export type TeamNameMap = Readonly<Partial<Record<TeamNumber, string>>>;

export interface TimelineBlockItem {
  readonly time: string;
  readonly title: string;
  readonly detail?: string;
  readonly team?: TeamNumber;
  readonly tag?: string;
}

export interface CompareBlockMetric {
  readonly label: string;
  readonly team1: number;
  readonly team2: number;
  readonly max: number;
  readonly note?: string;
}

export interface PlayersBlockItem {
  readonly name: string;
  readonly heroLabel: string;
  readonly hero: Hero | null;
  readonly team?: TeamNumber;
  readonly good: ReadonlyArray<string>;
  readonly improve: ReadonlyArray<string>;
}

export type ParsedCustomBlock =
  | { readonly kind: "timeline"; readonly items: ReadonlyArray<TimelineBlockItem> }
  | { readonly kind: "compare"; readonly metrics: ReadonlyArray<CompareBlockMetric> }
  | { readonly kind: "players"; readonly items: ReadonlyArray<PlayersBlockItem> };

export type ParseBlockResult =
  | { readonly ok: true; readonly block: ParsedCustomBlock }
  | { readonly ok: false; readonly reason: string };

const CUSTOM_BLOCK_LANGUAGES = new Set<string>(["timeline", "compare", "players"]);

export function isCustomFeedbackBlockLanguage(language: string): language is CustomBlockLanguage {
  return CUSTOM_BLOCK_LANGUAGES.has(language.toLowerCase());
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function resolveTeamNumber(value: unknown, teamNames?: TeamNameMap): TeamNumber | undefined {
  if (value === 1 || value === "1") {
    return 1;
  }
  if (value === 2 || value === "2") {
    return 2;
  }
  const text = nonEmptyString(value);
  if (!text) {
    return undefined;
  }
  if (teamNames?.[1] && text === teamNames[1].trim()) {
    return 1;
  }
  if (teamNames?.[2] && text === teamNames[2].trim()) {
    return 2;
  }
  if (text === "1팀") {
    return 1;
  }
  if (text === "2팀") {
    return 2;
  }
  return undefined;
}

function resolveHero(heroInput: string): { readonly hero: Hero | null; readonly heroLabel: string } {
  const byKorean = HERO_BY_KOREAN_NAME.get(heroInput);
  if (byKorean) {
    return { hero: byKorean, heroLabel: HERO_CATALOG[byKorean].nameKo };
  }
  if (heroInput in HERO_CATALOG) {
    const hero = heroInput as Hero;
    return { hero, heroLabel: HERO_CATALOG[hero].nameKo };
  }
  return { hero: null, heroLabel: heroInput };
}

function parseStringList(value: unknown): string[] {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed ? [trimmed] : [];
  }
  if (Array.isArray(value)) {
    return value.flatMap((entry) => {
      const text = nonEmptyString(entry);
      return text ? [text] : [];
    });
  }
  return [];
}

function parseTimeline(raw: unknown, teamNames?: TeamNameMap): ParseBlockResult {
  const list = Array.isArray(raw) ? raw : isRecord(raw) && Array.isArray(raw.items) ? raw.items : null;
  if (!list || list.length === 0) {
    return { ok: false, reason: "timeline 블록은 1개 이상의 이벤트 배열이어야 합니다." };
  }

  const items: TimelineBlockItem[] = [];
  for (const entry of list) {
    if (!isRecord(entry)) {
      return { ok: false, reason: "timeline 항목은 객체여야 합니다." };
    }
    const time = nonEmptyString(entry.time) ?? nonEmptyString(entry.level);
    const title = nonEmptyString(entry.title) ?? nonEmptyString(entry.summary);
    if (!time || !title) {
      return { ok: false, reason: "timeline 항목마다 time(또는 level)과 title(또는 summary)이 필요합니다." };
    }
    const detail = nonEmptyString(entry.detail);
    const tag = nonEmptyString(entry.tag);
    const team = resolveTeamNumber(entry.team, teamNames);
    items.push({
      time,
      title,
      ...(detail ? { detail } : {}),
      ...(tag ? { tag } : {}),
      ...(team ? { team } : {}),
    });
  }

  return { ok: true, block: { kind: "timeline", items } };
}

function clampScore(value: number, max: number): number {
  return Math.max(0, Math.min(max, value));
}

function parseCompare(raw: unknown): ParseBlockResult {
  const list = Array.isArray(raw) ? raw : isRecord(raw) && Array.isArray(raw.metrics) ? raw.metrics : null;
  if (!list || list.length === 0) {
    return { ok: false, reason: "compare 블록은 metrics 배열(1개 이상)이어야 합니다." };
  }

  const metrics: CompareBlockMetric[] = [];
  for (const entry of list) {
    if (!isRecord(entry)) {
      return { ok: false, reason: "compare 항목은 객체여야 합니다." };
    }
    const label = nonEmptyString(entry.label);
    const team1 = typeof entry.team1 === "number" && Number.isFinite(entry.team1) ? entry.team1 : null;
    const team2 = typeof entry.team2 === "number" && Number.isFinite(entry.team2) ? entry.team2 : null;
    if (!label || team1 === null || team2 === null) {
      return { ok: false, reason: "compare 항목마다 label, 숫자 team1·team2가 필요합니다." };
    }
    const rawMax = typeof entry.max === "number" && Number.isFinite(entry.max) && entry.max > 0 ? entry.max : 5;
    const max = Math.max(rawMax, team1, team2);
    const note = nonEmptyString(entry.note);
    metrics.push({
      label,
      team1: clampScore(team1, max),
      team2: clampScore(team2, max),
      max,
      ...(note ? { note } : {}),
    });
  }

  return { ok: true, block: { kind: "compare", metrics } };
}

function parsePlayers(raw: unknown, teamNames?: TeamNameMap): ParseBlockResult {
  const list = Array.isArray(raw) ? raw : isRecord(raw) && Array.isArray(raw.players) ? raw.players : null;
  if (!list || list.length === 0) {
    return { ok: false, reason: "players 블록은 1명 이상의 선수 배열이어야 합니다." };
  }

  const items: PlayersBlockItem[] = [];
  for (const entry of list) {
    if (!isRecord(entry)) {
      return { ok: false, reason: "players 항목은 객체여야 합니다." };
    }
    const name = nonEmptyString(entry.name);
    const heroRaw = nonEmptyString(entry.hero);
    if (!name || !heroRaw) {
      return { ok: false, reason: "players 항목마다 name과 hero가 필요합니다." };
    }
    const good = parseStringList(entry.good);
    const improve = parseStringList(entry.improve);
    if (good.length === 0 && improve.length === 0) {
      return { ok: false, reason: "players 항목마다 good 또는 improve 중 하나 이상이 필요합니다." };
    }
    const { hero, heroLabel } = resolveHero(heroRaw);
    const team = resolveTeamNumber(entry.team, teamNames);
    items.push({
      name,
      hero,
      heroLabel,
      ...(team ? { team } : {}),
      good,
      improve,
    });
  }

  return { ok: true, block: { kind: "players", items } };
}

/**
 * 마크다운 펜스 코드블록의 본문을 커스텀 시각화 블록으로 파싱한다.
 * JSON 문법 오류나 필수 필드 누락 시 예외를 던지지 않고 실패 결과를 반환해 코드블록 폴백을 허용한다.
 */
export function parseCustomFeedbackBlock(
  language: CustomBlockLanguage,
  source: string,
  teamNames?: TeamNameMap,
): ParseBlockResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch {
    return { ok: false, reason: "JSON 형식이 올바르지 않습니다." };
  }

  switch (language) {
    case "timeline":
      return parseTimeline(parsed, teamNames);
    case "compare":
      return parseCompare(parsed);
    case "players":
      return parsePlayers(parsed, teamNames);
  }
}
