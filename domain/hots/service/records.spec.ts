import { describe, expect, it } from "vitest";
import { buildClubRecords, type RecordGameInput, type RecordMatchInput } from "./records";

describe("buildClubRecords", () => {
  it("extracts single-game records, deathless takedowns, durations, and win streaks", () => {
    const players = [
      { id: "p1", nickname: "alpha" },
      { id: "p2", nickname: "beta" },
    ];

    const matches: RecordMatchInput[] = [
      {
        id: "m1",
        playedAt: new Date("2026-03-01T03:00:00Z"),
        winnerTeamNumber: 1,
        teams: [
          { teamNumber: 1, members: [{ playerId: "p1" }] },
          { teamNumber: 2, members: [{ playerId: "p2" }] },
        ],
      },
      {
        id: "m2",
        playedAt: new Date("2026-03-02T03:00:00Z"),
        winnerTeamNumber: 1,
        teams: [
          { teamNumber: 1, members: [{ playerId: "p1" }] },
          { teamNumber: 2, members: [{ playerId: "p2" }] },
        ],
      },
      {
        id: "m3",
        playedAt: new Date("2026-03-03T03:00:00Z"),
        winnerTeamNumber: 1,
        teams: [
          { teamNumber: 1, members: [{ playerId: "p1" }] },
          { teamNumber: 2, members: [{ playerId: "p2" }] },
        ],
      },
    ];

    const games: RecordGameInput[] = [
      {
        id: "g1",
        matchId: "m1",
        gameNumber: 1,
        gameLength: 1500,
        map: "CursedHollow",
        playedAt: new Date("2026-03-01T03:00:00Z"),
        hasFeedback: true,
        teams: [
          {
            result: "WIN",
            members: [
              {
                id: "gm1",
                playerId: "p1",
                hero: "Valla",
                position: "MAIN_DEALER",
                kills: 14,
                deaths: 0,
                takedowns: 22,
                heroDamage: 120000,
                siegeDamage: 90000,
                damageTaken: 25000,
                healingDone: 0,
                experienceContribution: 15000,
                timeSpentDead: 0,
                timeCCdEnemyHeroes: 12,
                mercCampCaptures: 2,
                watchTowerCaptures: 1,
              },
            ],
          },
          {
            result: "LOSE",
            members: [
              {
                id: "gm2",
                playerId: "p2",
                hero: "Johanna",
                position: "TANKER",
                kills: 2,
                deaths: 5,
                takedowns: 8,
                heroDamage: 30000,
                siegeDamage: 50000,
                damageTaken: 140000,
                healingDone: 0,
                experienceContribution: 11000,
                timeSpentDead: 180,
                timeCCdEnemyHeroes: 65,
                mercCampCaptures: 1,
                watchTowerCaptures: 0,
              },
            ],
          },
        ],
      },
      {
        id: "g2",
        matchId: "m2",
        gameNumber: 1,
        gameLength: 620,
        map: "SkyTemple",
        playedAt: new Date("2026-03-02T03:00:00Z"),
        hasFeedback: false,
        teams: [
          {
            result: "WIN",
            members: [
              {
                id: "gm3",
                playerId: "p1",
                hero: "LiMing",
                position: "SUB_DEALER",
                kills: 8,
                deaths: 1,
                takedowns: 15,
                heroDamage: 80000,
                siegeDamage: 40000,
                damageTaken: 12000,
                healingDone: 0,
                experienceContribution: 9000,
                timeSpentDead: 25,
                timeCCdEnemyHeroes: 0,
                mercCampCaptures: 0,
                watchTowerCaptures: 0,
              },
            ],
          },
          {
            result: "LOSE",
            members: [
              {
                id: "gm4",
                playerId: "p2",
                hero: "Rehgar",
                position: "HEALER",
                kills: 1,
                deaths: 3,
                takedowns: 5,
                heroDamage: 15000,
                siegeDamage: 20000,
                damageTaken: 25000,
                healingDone: 95000,
                experienceContribution: 8000,
                timeSpentDead: 80,
                timeCCdEnemyHeroes: 10,
                mercCampCaptures: 3,
                watchTowerCaptures: 0,
              },
            ],
          },
        ],
      },
    ];

    const records = buildClubRecords({ players, matches, games });

    expect(records.singleGameRecords.find((c) => c.id === "kills")?.entries[0]).toMatchObject({
      playerNickname: "alpha",
      value: 14,
    });
    expect(records.singleGameRecords.find((c) => c.id === "deathlessTakedowns")?.entries).toHaveLength(1);
    expect(records.singleGameRecords.find((c) => c.id === "deathlessTakedowns")?.entries[0].value).toBe(22);
    expect(records.longestGames[0].gameLength).toBe(1500);
    expect(records.shortestGames[0].gameLength).toBe(620);
    expect(records.matchWinStreaks[0]).toMatchObject({
      playerNickname: "alpha",
      count: 3,
      isOngoing: true,
    });
    expect(records.mvpLeaders[0]).toMatchObject({
      playerNickname: "alpha",
      mvpCount: 2,
    });
  });
});
