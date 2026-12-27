import type { HotsTipEntry } from "@/app/api/hots-tip/tips";
import { HERO_CATALOG } from "@/domain/hots/constants/hero-catalog";
import { MAP_CATALOG } from "@/domain/hots/constants/maps";
import { GLOSSARY_PHASES, type GlossaryEntry, type GlossaryLevel, type GlossaryPhase } from "./glossary-data";

export type GlossarySortMode = "priority" | "phase" | "ko";

export type MatchReason = "용어" | "초성" | "롤 용어" | "별칭" | "예시 콜" | "설명";

export interface GlossarySearchResult {
  readonly entry: GlossaryEntry;
  readonly score: number;
  readonly matchReason?: MatchReason;
  readonly matchedLabel?: string;
}

export interface HighlightSegment {
  readonly text: string;
  readonly highlighted: boolean;
}

const CHOSUNG_LIST = [
  "ㄱ",
  "ㄲ",
  "ㄴ",
  "ㄷ",
  "ㄸ",
  "ㄹ",
  "ㅁ",
  "ㅂ",
  "ㅃ",
  "ㅅ",
  "ㅆ",
  "ㅇ",
  "ㅈ",
  "ㅉ",
  "ㅊ",
  "ㅋ",
  "ㅌ",
  "ㅍ",
  "ㅎ",
] as const;

const HANGUL_SYLLABLE_START = 0xac00;
const HANGUL_SYLLABLE_END = 0xd7a3;
const CHOSUNG_ONLY_REGEX = /^[ㄱ-ㅎ\s]+$/;

const LEVEL_RANK: Readonly<Record<GlossaryLevel, number>> = {
  essential: 0,
  common: 1,
  advanced: 2,
};

const PHASE_RANK: ReadonlyMap<GlossaryPhase, number> = new Map(GLOSSARY_PHASES.map((phase, index) => [phase, index]));

export function normalizeQuery(value: string): string {
  return value.trim().toLowerCase();
}

function compactText(value: string): string {
  return value.replace(/\s+/g, "").toLowerCase();
}

/** 한글 음절을 초성으로 변환한다. 영문·숫자·공백·이미 초성인 문자는 유지한다. */
export function extractChosung(text: string): string {
  let result = "";
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code >= HANGUL_SYLLABLE_START && code <= HANGUL_SYLLABLE_END) {
      const chosungIndex = Math.floor((code - HANGUL_SYLLABLE_START) / 588);
      result += CHOSUNG_LIST[chosungIndex];
    } else {
      result += ch.toLowerCase();
    }
  }
  return result;
}

/** 쿼리가 한글 자음(초성)으로만 이루어져 있는지 판별한다. 예: "ㅈㄱㅈ", "ㄹㄷ", "ㄱㅋ" */
export function isChosungQuery(query: string): boolean {
  const trimmed = query.trim();
  return trimmed.length > 0 && CHOSUNG_ONLY_REGEX.test(trimmed);
}

function includesNormalized(target: string, query: string, compactQuery: string): boolean {
  const normalizedTarget = target.toLowerCase();
  return normalizedTarget.includes(query) || compactText(normalizedTarget).includes(compactQuery);
}

function includesChosung(target: string, compactChosungQuery: string): boolean {
  const targetChosung = extractChosung(target).replace(/[^ㄱ-ㅎa-z0-9]/g, "");
  return targetChosung.includes(compactChosungQuery);
}

/** 단일 용어가 검색어와 매칭되는지 판별하고 우선순위 점수와 매칭 사유를 반환한다. */
export function matchGlossaryEntry(entry: GlossaryEntry, rawQuery: string): GlossarySearchResult | null {
  const query = normalizeQuery(rawQuery);
  if (!query) {
    return { entry, score: 0 };
  }

  const compact = compactText(query);
  const chosungMode = isChosungQuery(query);
  const compactChosung = query.replace(/\s+/g, "");

  if (chosungMode) {
    if (includesChosung(entry.term, compactChosung)) {
      return { entry, score: 90, matchReason: "초성", matchedLabel: entry.term };
    }
    const matchedAlias = entry.aliases.find((alias) => includesChosung(alias, compactChosung));
    if (matchedAlias) {
      return { entry, score: 80, matchReason: "초성", matchedLabel: matchedAlias };
    }
    const matchedLol = entry.lolEquivalents?.find((lol) => includesChosung(lol, compactChosung));
    if (matchedLol) {
      return { entry, score: 75, matchReason: "롤 용어", matchedLabel: matchedLol };
    }
    if (includesChosung(entry.description, compactChosung)) {
      return { entry, score: 30, matchReason: "초성" };
    }
    return null;
  }

  const termLower = entry.term.toLowerCase();
  if (termLower === query || compactText(termLower) === compact) {
    return { entry, score: 120, matchReason: "용어", matchedLabel: entry.term };
  }
  if (termLower.startsWith(query) || compactText(termLower).startsWith(compact)) {
    return { entry, score: 105, matchReason: "용어", matchedLabel: entry.term };
  }
  if (includesNormalized(entry.term, query, compact)) {
    return { entry, score: 95, matchReason: "용어", matchedLabel: entry.term };
  }

  const exactAlias = entry.aliases.find((alias) => alias.toLowerCase() === query || compactText(alias) === compact);
  if (exactAlias) {
    return { entry, score: 100, matchReason: "별칭", matchedLabel: exactAlias };
  }

  const partialAlias = entry.aliases.find((alias) => includesNormalized(alias, query, compact));
  if (partialAlias) {
    return { entry, score: 85, matchReason: "별칭", matchedLabel: partialAlias };
  }

  const exactLol = entry.lolEquivalents?.find((lol) => lol.toLowerCase() === query || compactText(lol) === compact);
  if (exactLol) {
    return { entry, score: 92, matchReason: "롤 용어", matchedLabel: exactLol };
  }

  const partialLol = entry.lolEquivalents?.find((lol) => includesNormalized(lol, query, compact));
  if (partialLol) {
    return { entry, score: 80, matchReason: "롤 용어", matchedLabel: partialLol };
  }

  const matchedHero = entry.relatedHeroes?.find((hero) =>
    includesNormalized(HERO_CATALOG[hero].nameKo, query, compact),
  );
  if (matchedHero) {
    return { entry, score: 65, matchReason: "설명", matchedLabel: HERO_CATALOG[matchedHero].nameKo };
  }

  const matchedMap = entry.relatedMaps?.find((map) => includesNormalized(MAP_CATALOG[map].nameKo, query, compact));
  if (matchedMap) {
    return { entry, score: 65, matchReason: "설명", matchedLabel: MAP_CATALOG[matchedMap].nameKo };
  }

  if (
    includesNormalized(entry.description, query, compact) ||
    (entry.details && includesNormalized(entry.details, query, compact)) ||
    (entry.lolTrap && includesNormalized(entry.lolTrap, query, compact))
  ) {
    return { entry, score: 50, matchReason: "설명" };
  }

  const matchedCall = entry.exampleCalls?.find((call) => includesNormalized(call, query, compact));
  if (matchedCall) {
    return { entry, score: 40, matchReason: "예시 콜" };
  }

  if (entry.tags.some((tag) => includesNormalized(tag, query, compact))) {
    return { entry, score: 35, matchReason: "설명" };
  }

  return null;
}

export function compareGlossaryEntries(a: GlossaryEntry, b: GlossaryEntry, sortMode: GlossarySortMode): number {
  if (sortMode === "ko") {
    return a.term.localeCompare(b.term, "ko");
  }
  if (sortMode === "phase") {
    const phaseDiff = (PHASE_RANK.get(a.phase) ?? 99) - (PHASE_RANK.get(b.phase) ?? 99);
    if (phaseDiff !== 0) {
      return phaseDiff;
    }
    const levelDiff = LEVEL_RANK[a.level] - LEVEL_RANK[b.level];
    if (levelDiff !== 0) {
      return levelDiff;
    }
    return a.term.localeCompare(b.term, "ko");
  }
  // priority: 필수 12선 우선 -> 자주 씀 -> 심화, 같은 레벨 내에서는 경기 흐름 -> 가나다순
  const levelDiff = LEVEL_RANK[a.level] - LEVEL_RANK[b.level];
  if (levelDiff !== 0) {
    return levelDiff;
  }
  const phaseDiff = (PHASE_RANK.get(a.phase) ?? 99) - (PHASE_RANK.get(b.phase) ?? 99);
  if (phaseDiff !== 0) {
    return phaseDiff;
  }
  return a.term.localeCompare(b.term, "ko");
}

export function searchAndSortGlossary(
  entries: readonly GlossaryEntry[],
  rawQuery: string,
  sortMode: GlossarySortMode,
): GlossarySearchResult[] {
  const query = normalizeQuery(rawQuery);
  if (!query) {
    return entries.toSorted((a, b) => compareGlossaryEntries(a, b, sortMode)).map((entry) => ({ entry, score: 0 }));
  }

  const matched: GlossarySearchResult[] = [];
  for (const entry of entries) {
    const result = matchGlossaryEntry(entry, query);
    if (result) {
      matched.push(result);
    }
  }

  return matched.toSorted((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    return compareGlossaryEntries(a.entry, b.entry, sortMode);
  });
}

/** 실전 팁 60선 검색 (텍스트·초성·연결 영웅·연결 전장) */
export function matchesTipEntry(tip: HotsTipEntry, rawQuery: string): boolean {
  const query = normalizeQuery(rawQuery);
  if (!query) {
    return true;
  }
  const compact = compactText(query);
  const heroNames = (tip.heroes ?? []).map((hero) => HERO_CATALOG[hero].nameKo);
  const mapNames = (tip.maps ?? []).map((map) => MAP_CATALOG[map].nameKo);
  const haystack = [tip.text, tip.category, ...heroNames, ...mapNames].join(" ");

  if (isChosungQuery(query)) {
    return includesChosung(haystack, query.replace(/\s+/g, ""));
  }

  return includesNormalized(haystack, query, compact);
}

/** 두레이 채팅창에 붙여넣기 좋은 1줄 요약 + 딥링크 텍스트를 만든다. */
export function formatDoorayShareText(entry: GlossaryEntry, origin: string): string {
  const baseUrl = origin ? `${origin.replace(/\/$/, "")}/glossary#${entry.id}` : `/glossary#${entry.id}`;
  const example = entry.exampleCalls?.[0] ? ` (예: "${entry.exampleCalls[0]}")` : "";
  const lolHint = entry.lolEquivalents?.length ? ` [롤: ${entry.lolEquivalents.slice(0, 2).join("/")}]` : "";
  return `📚 [${entry.term}]${lolHint} ${entry.description}${example} — ${baseUrl}`;
}

export function formatEntryDeepLink(entryId: string, origin: string): string {
  return origin ? `${origin.replace(/\/$/, "")}/glossary#${entryId}` : `/glossary#${entryId}`;
}

/** 검색어를 텍스트 내에서 안전하게 강조하기 위해 세그먼트로 분리한다. */
export function splitHighlightSegments(text: string, rawQuery: string): HighlightSegment[] {
  const query = normalizeQuery(rawQuery);
  if (!query || isChosungQuery(query)) {
    return [{ text, highlighted: false }];
  }

  const lowerText = text.toLowerCase();
  const segments: HighlightSegment[] = [];
  let cursor = 0;

  while (cursor < text.length) {
    const matchIndex = lowerText.indexOf(query, cursor);
    if (matchIndex === -1) {
      segments.push({ text: text.slice(cursor), highlighted: false });
      break;
    }
    if (matchIndex > cursor) {
      segments.push({ text: text.slice(cursor, matchIndex), highlighted: false });
    }
    segments.push({
      text: text.slice(matchIndex, matchIndex + query.length),
      highlighted: true,
    });
    cursor = matchIndex + query.length;
  }

  return segments.length > 0 ? segments : [{ text, highlighted: false }];
}
