import { describe, expect, it } from "vitest";
import { filterTrackerEvents } from "./replay-raw-filter";

const born = (index: number, type: string, owner: number) => ({
  _event: "NNet.Replay.Tracker.SUnitBornEvent",
  _bits: 384,
  m_unitTagIndex: index,
  m_unitTagRecycle: 1,
  m_unitTypeName: Buffer.from(type), // 실제 디코더처럼 Buffer
  m_controlPlayerId: owner,
});
const died = (index: number) => ({
  _event: "NNet.Replay.Tracker.SUnitDiedEvent",
  m_unitTagIndex: index,
  m_unitTagRecycle: 1,
});
const stat = (name: string) => ({ _event: "NNet.Replay.Tracker.SStatGameEvent", m_eventName: Buffer.from(name) });

describe("filterTrackerEvents", () => {
  it("미니언·소환물·리젠 구슬 이벤트를 생성부터 사망까지 제거하고 영웅·건물·용병은 남긴다", () => {
    const result = filterTrackerEvents([
      born(1, "FootmanMinion", 11),
      born(2, "TinkerRockItTurret", 3),
      born(3, "HeroTinker", 3),
      born(4, "TownCannonTowerL2", 11),
      born(5, "MercGoblinSapperLaner", 15),
      died(1),
      died(2),
      died(3),
      died(4),
      { _event: "NNet.Replay.Tracker.SUnitPositionsEvent", m_items: [] },
      stat("RegenGlobePickedUp"),
      stat("PlayerDeath"),
    ]);

    expect(result.map((e) => String(e.m_unitTypeName ?? e.m_eventName ?? `died:${e.m_unitTagIndex}`))).toEqual([
      "HeroTinker",
      "TownCannonTowerL2",
      "MercGoblinSapperLaner",
      "died:3",
      "died:4",
      "PlayerDeath",
    ]);
    expect(result.every((e) => !("_bits" in e))).toBe(true);
  });
});
