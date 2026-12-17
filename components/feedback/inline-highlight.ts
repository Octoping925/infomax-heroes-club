import { HERO_BY_KOREAN_NAME } from "@/domain/hots/constants/korean-name-lookups";
import type { Hero } from "@/domain/hots/models";

export type InlineToken =
  | { readonly kind: "text"; readonly value: string }
  | { readonly kind: "hero"; readonly value: string; readonly hero: Hero }
  | { readonly kind: "team"; readonly value: string; readonly teamNumber: 1 | 2 }
  | { readonly kind: "time"; readonly value: string };

export interface InlineHighlightContext {
  readonly teamNames?: Readonly<Partial<Record<1 | 2, string>>>;
  /** 해당 내전/경기에서 픽·밴된 영웅 목록. 1글자 영웅명(첸/초/갈/줄)의 본문 매칭 허용 판단에 쓴다. */
  readonly activeHeroes?: ReadonlySet<Hero>;
}

const WORD_CHAR_REGEX = /[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9]/;
const TIME_BOUNDARY_CHAR_REGEX = /[0-9:]/;

// 영웅명/팀명 바로 뒤에 붙어 자연스러운 한국어 조사·게임 접미사(긴 것 우선)
const ALLOWED_SUFFIX_REGEX =
  /^(?:에게서|에게도|에게는|한테도|한테는|에서도|에서는|으로는|으로도|까지도|부터는|보다는|처럼은|이라서|이라면|에서|으로|에게|한테|보다|처럼|까지|부터|이나|이랑|은|는|이|가|을|를|의|와|과|로|에|도|만|나|랑|픽|밴|궁)/;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isWordChar(ch: string | undefined): boolean {
  return ch !== undefined && WORD_CHAR_REGEX.test(ch);
}

/** 영웅명/팀명 매칭 직후 경계가 단어 끝(공백·문장부호)이거나 유효한 한국어 조사인지 판별한다. */
function isKoreanTokenEnd(text: string, endIndex: number): boolean {
  if (endIndex >= text.length) {
    return true;
  }
  const nextChar = text[endIndex];
  if (!isWordChar(nextChar)) {
    return true;
  }
  const suffixMatch = ALLOWED_SUFFIX_REGEX.exec(text.slice(endIndex));
  if (!suffixMatch) {
    return false;
  }
  const afterSuffix = text[endIndex + suffixMatch[0].length];
  return !isWordChar(afterSuffix);
}

const SORTED_HERO_ENTRIES: ReadonlyArray<readonly [string, Hero]> = Array.from(HERO_BY_KOREAN_NAME.entries()).toSorted(
  (a, b) => b[0].length - a[0].length,
);

const HERO_PATTERN_SOURCE = SORTED_HERO_ENTRIES.map(([name]) => escapeRegex(name)).join("|");
const TIME_PATTERN_SOURCE = "[0-5]?\\d:[0-5]\\d";

function buildMatcher(teamNames: ReadonlyArray<string>): RegExp {
  const parts: string[] = [];
  if (teamNames.length > 0) {
    parts.push(...teamNames.map(escapeRegex));
  }
  parts.push(TIME_PATTERN_SOURCE);
  if (HERO_PATTERN_SOURCE.length > 0) {
    parts.push(HERO_PATTERN_SOURCE);
  }
  return new RegExp(parts.join("|"), "g");
}

const DEFAULT_MATCHER = buildMatcher([]);

function isValidTimeMatch(text: string, start: number, end: number): boolean {
  const prev = start > 0 ? text[start - 1] : undefined;
  const next = end < text.length ? text[end] : undefined;
  if (prev !== undefined && TIME_BOUNDARY_CHAR_REGEX.test(prev)) {
    return false;
  }
  if (next !== undefined && TIME_BOUNDARY_CHAR_REGEX.test(next)) {
    return false;
  }
  return true;
}

function isValidHeroMatch(
  text: string,
  start: number,
  end: number,
  heroName: string,
  hero: Hero,
  activeHeroes?: ReadonlySet<Hero>,
): boolean {
  const prev = start > 0 ? text[start - 1] : undefined;
  const next = end < text.length ? text[end] : undefined;

  // 1글자 영웅명(첸/초/갈/줄)은 일반 한국어 오매칭 위험이 높아 괄호 표기 또는 실제 등장 영웅일 때만 허용한다.
  if (heroName.length === 1) {
    if (prev === "(" && next === ")") {
      return true;
    }
    if (!activeHeroes?.has(hero)) {
      return false;
    }
  }

  return !isWordChar(prev) && isKoreanTokenEnd(text, end);
}

/**
 * 일반 마크다운 텍스트를 영웅명·팀명·경기 시간 토큰으로 분해한다.
 */
export function tokenizeFeedbackInline(text: string, context: InlineHighlightContext = {}): InlineToken[] {
  if (!text) {
    return [];
  }

  const teamEntries: Array<readonly [string, 1 | 2]> = [];
  if (context.teamNames?.[1]?.trim()) {
    teamEntries.push([context.teamNames[1].trim(), 1]);
  }
  if (context.teamNames?.[2]?.trim()) {
    teamEntries.push([context.teamNames[2].trim(), 2]);
  }
  teamEntries.sort((a, b) => b[0].length - a[0].length);
  const teamByName = new Map<string, 1 | 2>(teamEntries);

  const matcher =
    teamEntries.length > 0 ? buildMatcher(teamEntries.map(([name]) => name)) : new RegExp(DEFAULT_MATCHER.source, "g");

  const tokens: InlineToken[] = [];
  let cursor = 0;

  for (const match of text.matchAll(matcher)) {
    const start = match.index;
    const matched = match[0];
    const end = start + matched.length;
    if (start < cursor) {
      continue;
    }

    let token: InlineToken | null = null;

    const teamNumber = teamByName.get(matched);
    if (teamNumber !== undefined) {
      const prev = start > 0 ? text[start - 1] : undefined;
      if (!isWordChar(prev) && isKoreanTokenEnd(text, end)) {
        token = { kind: "team", value: matched, teamNumber };
      }
    } else if (matched.includes(":")) {
      if (isValidTimeMatch(text, start, end)) {
        token = { kind: "time", value: matched };
      }
    } else {
      const hero = HERO_BY_KOREAN_NAME.get(matched);
      if (hero !== undefined && isValidHeroMatch(text, start, end, matched, hero, context.activeHeroes)) {
        token = { kind: "hero", value: matched, hero };
      }
    }

    if (token === null) {
      continue;
    }

    if (start > cursor) {
      tokens.push({ kind: "text", value: text.slice(cursor, start) });
    }
    tokens.push(token);
    cursor = end;
  }

  if (cursor < text.length) {
    tokens.push({ kind: "text", value: text.slice(cursor) });
  }

  return tokens;
}
