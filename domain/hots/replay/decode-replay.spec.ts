import { describe, expect, it } from "vitest";
import type { ParsedReplayRuntime } from "./parser/parser";
import { decodeReplayRuntime } from "./decode-replay";
import { normalizeDecodedReplay } from "./normalize-replay";

describe("decodeReplayRuntime", () => {
  it("decodes the protocol sections needed by the shared import contract", () => {
    const decoded = decodeReplayRuntime(createRuntime());
    const result = normalizeDecodedReplay(decoded);

    expect(result).toMatchObject({
      build: 94786,
      dateKey: "20250508",
      map: "CursedHollow",
      winnerSide: 0,
      game: {
        gameLength: 1_200,
        team1: { win: true, level: 20 },
        team2: { win: false, level: 19 },
      },
    });
    expect(result.game.team1.players[0]).toMatchObject({
      rawName: "player1",
      hero: "아바투르",
      kills: 1,
      deaths: 2,
      takedowns: 3,
      heroDamage: 12_000,
      dpm: 600,
      talents: ["AbathurPressurizedGlands"],
    });
  });

  it("assigns the overall ban/pick order from tracker events, counting skipped bans", () => {
    // 2026-04-22 블랙하트 항만 리플레이의 실제 밴픽 진행을 옮겨 왔다. 슬롯 5는 비어 있다.
    const ban = (team: 1 | 2, hero: string) => ({ _eventid: 13, _gameloop: 0, m_hero: hero, m_controllingTeam: team });
    const pick = (slot: number) => ({ _eventid: 14, _gameloop: 0, m_hero: "Abathur", m_controllingPlayer: slot });
    const result = normalizeDecodedReplay(
      decodeReplayRuntime(
        createRuntime({
          banAttributes: { 4023: "Garr", 4025: "Sylv", 4043: "DECK", 4028: "VALE", 4030: "Barb", 4045: "" },
          draftEvents: [
            ban(2, "Valeera"),
            ban(1, "Garrosh"),
            ban(2, "Barbarian"),
            ban(1, "Sylvanas"),
            pick(6),
            pick(1),
            pick(7),
            pick(4),
            pick(10),
            ban(1, "Deckard"),
            ban(2, "NONE"),
            pick(0),
            pick(2),
            pick(8),
            pick(9),
            pick(3),
          ],
        }),
      ),
    );

    expect(result.game.team1.banDraftOrders).toEqual([2, 4, 10]);
    expect(result.game.team2.banDraftOrders).toEqual([1, 3]);
    const pickOrder = (team: typeof result.game.team1) => team.players.map((player) => player.draftOrder);
    expect(pickOrder(result.game.team1)).toEqual([12, 6, 13, 16, 8]);
    expect(pickOrder(result.game.team2)).toEqual([5, 7, 14, 15, 9]);
  });

  it("omits draft order keys when the replay has no draft events", () => {
    // draft 토큰 직렬화는 undefined 값을 거부하므로 키가 아예 없어야 한다.
    const result = normalizeDecodedReplay(decodeReplayRuntime(createRuntime({ banAttributes: { 4023: "Garr" } })));

    expect(result.game.team1.bans).toEqual(["가로쉬"]);
    expect("banDraftOrders" in result.game.team1).toBe(false);
    expect(result.game.team1.players.some((player) => "draftOrder" in player)).toBe(false);
  });
});

function createRuntime(
  options: {
    readonly banAttributes?: Readonly<Record<number, string>>;
    readonly draftEvents?: ReadonlyArray<Record<string, unknown>>;
  } = {},
): ParsedReplayRuntime {
  const handles = Array.from({ length: 10 }, (_, index) => `3-Hero-1-${index + 1}`);
  const playerInitEvents = handles.map((handle, index) => ({
    _eventid: 10,
    m_eventName: "PlayerInit",
    m_intData: [{ m_value: index + 1 }],
    m_stringData: [{ m_value: "Human" }, { m_value: handle }],
  }));
  const talentEvents = handles.map((_, index) => ({
    _eventid: 10,
    m_eventName: "EndOfGameTalentChoices",
    m_intData: [{ m_value: index + 1 }],
    m_stringData: [
      { m_key: "Hero", m_value: "Abathur" },
      { m_key: "Result", m_value: index < 5 ? "Win" : "Loss" },
      { m_key: "Tier 1 Choice", m_value: "AbathurPressurizedGlands" },
    ],
  }));
  const score = (name: string, value: number) => ({
    m_name: name,
    m_values: handles.map(() => [{ m_value: value }]),
  });
  const levels = {
    m_name: "Level",
    m_values: handles.map((_, index) => [{ m_value: index < 5 ? 20 : 19 }]),
  };

  return {
    ok: true,
    build: 94786,
    protocolVersion: 94786,
    header: {
      m_version: { m_baseBuild: 94786 },
      m_elapsedGameLoops: 19_810,
    },
    readRawFile: () => Buffer.alloc(0),
    decodeDetails: () => ({
      m_timeUTC: (Date.parse("2025-05-07T15:30:00.000Z") + 11_644_473_600_000) * 10_000,
      m_title: "저주받은 골짜기",
      m_playerList: handles.map((_, index) => ({
        m_name: `player${index + 1}`,
        m_hero: "아바투르",
        m_teamId: index < 5 ? 0 : 1,
        m_workingSetSlotId: index < 5 ? index : index + 1,
        m_toon: {
          m_region: 3,
          m_programId: "Hero",
          m_realm: 1,
          m_id: index + 1,
        },
      })),
    }),
    decodeAttributesEvents: () => ({
      scopes: {
        16: Object.fromEntries(
          Object.entries(options.banAttributes ?? {}).map(([id, value]) => [id, [{ attrid: Number(id), value }]]),
        ),
      },
    }),
    decodeTrackerEvents: () => [
      ...(options.draftEvents ?? []),
      ...playerInitEvents,
      { _eventid: 10, m_eventName: "GatesOpen", _gameloop: 610 },
      {
        _eventid: 11,
        m_instanceList: [
          score("SoloKill", 1),
          score("Deaths", 2),
          score("Takedowns", 3),
          score("HeroDamage", 12_000),
          levels,
        ],
      },
      ...talentEvents,
    ],
  };
}
