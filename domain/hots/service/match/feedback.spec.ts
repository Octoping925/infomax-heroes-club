import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: { match: { findUnique: vi.fn() } },
}));

vi.mock("@/config/prisma", () => ({ prisma: mockPrisma }));

import { getMatchFeedback } from "./feedback";

describe("getMatchFeedback", () => {
  beforeEach(() => {
    mockPrisma.match.findUnique.mockReset();
  });

  it("null이 아닌 칸만 games에 담는다", async () => {
    mockPrisma.match.findUnique.mockResolvedValue({
      summary: "총평",
      games: [
        { id: "g1", feedback: "a", draftFeedback: null },
        { id: "g2", feedback: null, draftFeedback: null },
        { id: "g3", feedback: null, draftFeedback: "밴픽" },
      ],
    });

    await expect(getMatchFeedback("m1")).resolves.toEqual({
      summary: "총평",
      games: { g1: { feedback: "a" }, g3: { draftFeedback: "밴픽" } },
    });
  });

  it("내전이 없으면 null", async () => {
    mockPrisma.match.findUnique.mockResolvedValue(null);

    await expect(getMatchFeedback("nope")).resolves.toBeNull();
  });
});
