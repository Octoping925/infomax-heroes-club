import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CoachApiError } from "@/domain/hots/service/coach/resolvers";

const {
  mockGetCatalog,
  mockGetMatchupBrief,
  mockGetPlayerProfile,
  mockGetMapIntel,
  mockGetHeroIntel,
  mockGetDraftReviews,
} = vi.hoisted(() => ({
  mockGetCatalog: vi.fn(),
  mockGetMatchupBrief: vi.fn(),
  mockGetPlayerProfile: vi.fn(),
  mockGetMapIntel: vi.fn(),
  mockGetHeroIntel: vi.fn(),
  mockGetDraftReviews: vi.fn(),
}));

vi.mock("@/config/prisma", () => ({ prisma: {} }));
vi.mock("@/domain/hots/service/coach/catalog", () => ({ getCoachCatalog: mockGetCatalog }));
vi.mock("@/domain/hots/service/coach/matchup", () => ({ getCoachMatchupBrief: mockGetMatchupBrief }));
vi.mock("@/domain/hots/service/coach/player", () => ({ getCoachPlayerProfile: mockGetPlayerProfile }));
vi.mock("@/domain/hots/service/coach/map", () => ({ getCoachMapIntel: mockGetMapIntel }));
vi.mock("@/domain/hots/service/coach/hero", () => ({ getCoachHeroIntel: mockGetHeroIntel }));
vi.mock("@/domain/hots/service/coach/draft-reviews", () => ({ getCoachDraftReviews: mockGetDraftReviews }));

import { GET as getCatalog } from "./catalog/route";
import { GET as getDraftReviews } from "./draft-reviews/route";
import { GET as getHero } from "./heroes/[hero]/route";
import { GET as getMap } from "./maps/[map]/route";
import { GET as getMatchup, POST as postMatchup } from "./matchup/route";
import { GET as getPlayer } from "./players/[nickname]/route";

describe("/api/coach routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /api/coach/catalog는 year를 파싱하고 캐시 헤더와 함께 반환한다", async () => {
    mockGetCatalog.mockResolvedValue({ players: [], maps: [], heroes: [], roles: [] });
    const res = await getCatalog(new NextRequest("http://localhost:3000/api/coach/catalog?year=2026"));

    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toContain("public");
    expect(mockGetCatalog).toHaveBeenCalledWith({}, 2026);
  });

  it("GET /api/coach/matchup은 CSV 파라미터를 파싱한다", async () => {
    mockGetMatchupBrief.mockResolvedValue({ ok: true });
    const res = await getMatchup(
      new NextRequest("http://localhost:3000/api/coach/matchup?ally=Alpha,Beta&enemy=Gamma&maps=영전,신단"),
    );

    expect(res.status).toBe(200);
    expect(mockGetMatchupBrief).toHaveBeenCalledWith(
      {},
      { allyNicknames: ["Alpha", "Beta"], enemyNicknames: ["Gamma"], maps: ["영전", "신단"] },
    );
  });

  it("POST /api/coach/matchup은 JSON body를 파싱하고 CoachApiError를 상태 코드와 함께 반환한다", async () => {
    mockGetMatchupBrief.mockRejectedValue(new CoachApiError("잘못된 맵", 400, { availableMaps: [] }));
    const req = new NextRequest("http://localhost:3000/api/coach/matchup", {
      method: "POST",
      body: JSON.stringify({ ally: ["Alpha"], enemy: ["Beta"], maps: ["없는맵"] }),
    });
    const res = await postMatchup(req);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body).toEqual({ error: "잘못된 맵", details: { availableMaps: [] } });
  });

  it("GET /api/coach/players/[nickname]는 닉네임과 옵션을 전달한다", async () => {
    mockGetPlayerProfile.mockResolvedValue({ nickname: "Alpha" });
    const res = await getPlayer(
      new NextRequest("http://localhost:3000/api/coach/players/Alpha?map=영전&year=2026&recentLimit=5"),
      { params: Promise.resolve({ nickname: "Alpha" }) },
    );

    expect(res.status).toBe(200);
    expect(mockGetPlayerProfile).toHaveBeenCalledWith(
      {},
      { nickname: "Alpha", map: "영전", year: 2026, recentLimit: 5 },
    );
  });

  it("GET /api/coach/maps/[map]는 맵과 옵션을 전달한다", async () => {
    mockGetMapIntel.mockResolvedValue({ map: "SkyTemple" });
    const res = await getMap(
      new NextRequest("http://localhost:3000/api/coach/maps/하늘사원?minGames=2&recentDrafts=8"),
      { params: Promise.resolve({ map: "하늘사원" }) },
    );

    expect(res.status).toBe(200);
    expect(mockGetMapIntel).toHaveBeenCalledWith(
      {},
      { map: "하늘사원", year: undefined, minGames: 2, recentDrafts: 8 },
    );
  });

  it("GET /api/coach/heroes/[hero]는 영웅과 옵션을 전달한다", async () => {
    mockGetHeroIntel.mockResolvedValue({ hero: "Valla" });
    const res = await getHero(new NextRequest("http://localhost:3000/api/coach/heroes/발라?map=영전&minGames=3"), {
      params: Promise.resolve({ hero: "발라" }),
    });

    expect(res.status).toBe(200);
    expect(mockGetHeroIntel).toHaveBeenCalledWith({}, { hero: "발라", map: "영전", year: undefined, minGames: 3 });
  });

  it("GET /api/coach/draft-reviews는 필터를 전달한다", async () => {
    mockGetDraftReviews.mockResolvedValue({ count: 0, reviews: [] });
    const res = await getDraftReviews(
      new NextRequest("http://localhost:3000/api/coach/draft-reviews?map=신단&onlyWithFeedback=false&take=15"),
    );

    expect(res.status).toBe(200);
    expect(mockGetDraftReviews).toHaveBeenCalledWith(
      {},
      { map: "신단", player: null, hero: null, year: undefined, onlyWithFeedback: false, take: 15 },
    );
  });
});
