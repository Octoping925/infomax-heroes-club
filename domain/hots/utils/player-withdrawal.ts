const KOREA_UTC_OFFSET_HOURS = 9;
const HOUR_IN_MS = 60 * 60 * 1000;
const DATE_INPUT_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function toDate(value: Date | string | null | undefined): Date | null {
  if (value === null || value === undefined) {
    return null;
  }

  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function isPlayerWithdrawn(withdrawnAt: Date | string | null | undefined): boolean {
  return toDate(withdrawnAt) !== null;
}

export function getWithdrawnKoreanYear(withdrawnAt: Date | string | null | undefined): number | null {
  const date = toDate(withdrawnAt);
  if (!date) {
    return null;
  }

  return new Date(date.getTime() + KOREA_UTC_OFFSET_HOURS * HOUR_IN_MS).getUTCFullYear();
}

/**
 * 선택한 통계 연도 드롭다운에 플레이어를 노출할지 판별한다.
 * - 활동 중인 멤버(withdrawnAt == null)는 항상 노출
 * - 탈퇴한 멤버는 탈퇴 연도까지의 통계 연도(selectedYear <= withdrawnYear)에서만 노출
 *   예: 2026년 1월 탈퇴 -> 2026년까지 통계 드롭다운에 표시, 2027년부터 미표시
 * 팀 구성(현재 시점)처럼 탈퇴 멤버를 바로 제외해야 하는 곳은 isPlayerWithdrawn을 사용한다.
 */
export function isPlayerVisibleForStatsYear(
  withdrawnAt: Date | string | null | undefined,
  selectedYear: number | null,
): boolean {
  const withdrawnYear = getWithdrawnKoreanYear(withdrawnAt);
  if (withdrawnYear === null) {
    return true;
  }

  if (selectedYear === null) {
    return false;
  }

  return selectedYear <= withdrawnYear;
}

/**
 * 특정 경기일(KST, "YYYYMMDD")에 플레이어가 활동 중이었는지 판별한다.
 * 탈퇴일 당일 경기까지는 활동 중으로 본다. 옛 리플레이 입력 시 탈퇴자 연결에 사용한다.
 */
export function isPlayerActiveOnDateKey(withdrawnAt: Date | string | null | undefined, dateKey: string): boolean {
  if (!isPlayerWithdrawn(withdrawnAt)) {
    return true;
  }

  return formatKoreanDateInput(withdrawnAt as Date | string).replaceAll("-", "") >= dateKey;
}

export function formatKoreanDateInput(value: Date | string): string {
  const date = toDate(value);
  if (!date) {
    return "";
  }

  const kst = new Date(date.getTime() + KOREA_UTC_OFFSET_HOURS * HOUR_IN_MS);
  const year = kst.getUTCFullYear();
  const month = String(kst.getUTCMonth() + 1).padStart(2, "0");
  const day = String(kst.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseKoreanDateInput(input: string): Date | null {
  const match = DATE_INPUT_PATTERN.exec(input.trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }

  return new Date(Date.UTC(year, month - 1, day, -KOREA_UTC_OFFSET_HOURS));
}

export function parseWithdrawnAtInput(
  input: unknown,
): { readonly ok: true; readonly value: Date | null } | { readonly ok: false } {
  if (input === null) {
    return { ok: true, value: null };
  }

  if (typeof input !== "string") {
    return { ok: false };
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false };
  }

  if (DATE_INPUT_PATTERN.test(trimmed)) {
    const parsedDate = parseKoreanDateInput(trimmed);
    return parsedDate ? { ok: true, value: parsedDate } : { ok: false };
  }

  const parsedIso = new Date(trimmed);
  if (Number.isNaN(parsedIso.getTime())) {
    return { ok: false };
  }

  return { ok: true, value: parsedIso };
}
