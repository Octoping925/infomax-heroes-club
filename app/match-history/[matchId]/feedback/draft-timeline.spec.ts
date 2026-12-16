import { describe, expect, it } from "vitest";
import type { Hero } from "@/domain/hots/models";
import type { MatchHistoryGameTeam } from "@/domain/hots/types/match-contract";
import { buildDraftPhases } from "./draft-timeline";

function team(
  teamNumber: number,
  bans: ReadonlyArray<[Hero, number | null]>,
  picks: ReadonlyArray<[Hero, number | null]>,
): MatchHistoryGameTeam {
  return {
    id: `t${teamNumber}`,
    teamNumber,
    result: "WIN",
    teamLevel: 20,
    bans: bans.map(([hero, draftOrder], index) => ({ hero, draftOrder, banOrder: index + 1 })),
    members: picks.map(([hero, draftOrder], index) => ({
      hero,
      draftOrder,
      id: `m${teamNumber}-${index}`,
      player: { id: `p${teamNumber}-${index}`, name: `선수${teamNumber}-${index}`, nickname: "" },
    })) as unknown as MatchHistoryGameTeam["members"],
  };
}

describe("buildDraftPhases", () => {
  it("lays out bans and picks in draft order, grouped by phase, with skipped bans as gaps", () => {
    // 2차 밴에서 2팀이 밴을 건너뛰어 11번이 비어 있다.
    const phases = buildDraftPhases([
      team(
        1,
        [
          ["Garrosh", 2],
          ["Sylvanas", 4],
          ["Deckard", 10],
        ],
        [
          ["Cassia", 12],
          ["Xul", 6],
          ["Lucio", 13],
          ["Diablo", 16],
          ["Illidan", 8],
        ],
      ),
      team(
        2,
        [
          ["Valeera", 1],
          ["Sonya", 3],
        ],
        [
          ["Tychus", 5],
          ["Falstad", 7],
          ["Anduin", 14],
          ["Tassadar", 15],
          ["Tyrael", 9],
        ],
      ),
    ]);

    expect(phases?.map((phase) => [phase.label, phase.steps.map((step) => step.order)])).toEqual([
      ["1차 밴", [1, 2, 3, 4]],
      ["1차 픽", [5, 6, 7, 8, 9]],
      ["2차 밴", [10, 11]],
      ["2차 픽", [12, 13, 14, 15, 16]],
    ]);
    expect(phases?.[2].steps[1]).toEqual({ kind: "skip", order: 11 });
    expect(phases?.[1].steps[0]).toEqual({
      kind: "pick",
      order: 5,
      teamNumber: 2,
      hero: "Tychus",
      playerName: "선수2-0",
    });
  });

  it("returns null when any ban or pick has no recorded order", () => {
    expect(buildDraftPhases([team(1, [["Garrosh", null]], [["Cassia", 5]])])).toBeNull();
    expect(buildDraftPhases([team(1, [["Garrosh", 1]], [["Cassia", null]])])).toBeNull();
  });
});
