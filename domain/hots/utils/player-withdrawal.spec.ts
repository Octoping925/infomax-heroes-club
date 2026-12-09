import { describe, expect, it } from "vitest";
import {
  formatKoreanDateInput,
  getWithdrawnKoreanYear,
  isPlayerActiveOnDateKey,
  isPlayerVisibleForStatsYear,
  isPlayerWithdrawn,
  parseKoreanDateInput,
  parseWithdrawnAtInput,
} from "./player-withdrawal";

describe("player-withdrawal", () => {
  describe("isPlayerWithdrawn", () => {
    it("withdrawnAt이 없으면 활동 중으로 판단한다", () => {
      expect(isPlayerWithdrawn(null)).toBe(false);
      expect(isPlayerWithdrawn(undefined)).toBe(false);
    });

    it("유효한 날짜가 있으면 탈퇴로 판단한다", () => {
      expect(isPlayerWithdrawn("2026-06-01T00:00:00.000Z")).toBe(true);
      expect(isPlayerWithdrawn(new Date("2026-06-01T00:00:00.000Z"))).toBe(true);
    });
  });

  describe("getWithdrawnKoreanYear", () => {
    it("한국 시간(KST) 기준으로 탈퇴 연도를 계산한다", () => {
      // 2026-01-01 00:00:00 KST === 2025-12-31 15:00:00 UTC
      expect(getWithdrawnKoreanYear("2025-12-31T15:00:00.000Z")).toBe(2026);
      // 2025-12-31 23:59:59 KST === 2025-12-31 14:59:59 UTC
      expect(getWithdrawnKoreanYear("2025-12-31T14:59:59.000Z")).toBe(2025);
      expect(getWithdrawnKoreanYear(null)).toBeNull();
    });
  });

  describe("isPlayerVisibleForStatsYear", () => {
    it("활동 중인 유저는 모든 연도에 노출한다", () => {
      expect(isPlayerVisibleForStatsYear(null, 2024)).toBe(true);
      expect(isPlayerVisibleForStatsYear(null, 2025)).toBe(true);
      expect(isPlayerVisibleForStatsYear(null, 2026)).toBe(true);
      expect(isPlayerVisibleForStatsYear(null, null)).toBe(true);
    });

    it("2026년 1월에 탈퇴한 유저는 2026년까지 통계에 노출되고 2027년부터 숨긴다", () => {
      const withdrawnAt = parseKoreanDateInput("2026-01-15");
      expect(isPlayerVisibleForStatsYear(withdrawnAt, 2024)).toBe(true);
      expect(isPlayerVisibleForStatsYear(withdrawnAt, 2025)).toBe(true);
      expect(isPlayerVisibleForStatsYear(withdrawnAt, 2026)).toBe(true);
      expect(isPlayerVisibleForStatsYear(withdrawnAt, 2027)).toBe(false);
      expect(isPlayerVisibleForStatsYear(withdrawnAt, null)).toBe(false);
    });

    it("2025년에 탈퇴한 유저는 2025년까지 노출되고 2026년부터 숨긴다", () => {
      const withdrawnAt = parseKoreanDateInput("2025-08-01");
      expect(isPlayerVisibleForStatsYear(withdrawnAt, 2024)).toBe(true);
      expect(isPlayerVisibleForStatsYear(withdrawnAt, 2025)).toBe(true);
      expect(isPlayerVisibleForStatsYear(withdrawnAt, 2026)).toBe(false);
    });
  });

  describe("Korean date formatting and parsing", () => {
    it("YYYY-MM-DD를 한국 자정 기준 Date로 파싱하고 다시 동일 문자열로 포맷한다", () => {
      const parsed = parseKoreanDateInput("2026-01-01");
      expect(parsed).toEqual(new Date("2025-12-31T15:00:00.000Z"));
      expect(formatKoreanDateInput(parsed!)).toBe("2026-01-01");
    });

    it("존재하지 않는 달력 날짜는 거부한다", () => {
      expect(parseKoreanDateInput("2026-02-30")).toBeNull();
      expect(parseWithdrawnAtInput("2026-02-30")).toEqual({ ok: false });
    });

    it("parseWithdrawnAtInput은 null, YYYY-MM-DD, ISO 문자열을 처리하고 잘못된 입력을 거부한다", () => {
      expect(parseWithdrawnAtInput(null)).toEqual({ ok: true, value: null });
      expect(parseWithdrawnAtInput("2026-03-15")).toEqual({
        ok: true,
        value: new Date("2026-03-14T15:00:00.000Z"),
      });
      expect(parseWithdrawnAtInput("2026-03-15T00:00:00.000Z")).toEqual({
        ok: true,
        value: new Date("2026-03-15T00:00:00.000Z"),
      });
      expect(parseWithdrawnAtInput("")).toEqual({ ok: false });
      expect(parseWithdrawnAtInput("not-a-date")).toEqual({ ok: false });
      expect(parseWithdrawnAtInput(true)).toEqual({ ok: false });
    });
  });

  describe("isPlayerActiveOnDateKey", () => {
    it("탈퇴일(KST) 당일까지의 경기에는 활동 중으로, 이후 경기에는 탈퇴로 본다", () => {
      const withdrawnAt = parseKoreanDateInput("2026-03-15");
      expect(isPlayerActiveOnDateKey(null, "20991231")).toBe(true);
      expect(isPlayerActiveOnDateKey(withdrawnAt, "20250805")).toBe(true);
      expect(isPlayerActiveOnDateKey(withdrawnAt, "20260315")).toBe(true);
      expect(isPlayerActiveOnDateKey(withdrawnAt, "20260316")).toBe(false);
    });
  });
});
