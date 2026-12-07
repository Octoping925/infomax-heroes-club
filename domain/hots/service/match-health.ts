import type { PrismaClient } from "@/generated/prisma/client";

export type MatchIssueKind =
  | "NO_VIDEO"
  | "MISSING_BANS"
  | "MISSING_STATS"
  | "MISSING_TALENTS"
  | "ZERO_LENGTH"
  | "WITHDRAWN_PLAYER";

export type MatchIssue = {
  readonly kind: MatchIssueKind;
  readonly count: number;
};

export type MatchHealthRow = {
  readonly id: string;
  readonly playedAt: Date;
  readonly youtubeUrl: string | null;
  readonly games: ReadonlyArray<{
    readonly gameNumber: number;
    readonly gameLength: number;
    readonly teams: ReadonlyArray<{
      readonly banCount: number;
      readonly members: ReadonlyArray<{
        readonly playerId: string;
        readonly heroDamage: number;
        readonly siegeDamage: number;
        readonly talentCount: number;
      }>;
    }>;
  }>;
};

/** 이슈 종류별 라벨과 고치러 가는 경로(없으면 null). matchId를 넘기면 보정 페이지가 해당 내전을 미리 선택한다. */
export const MATCH_ISSUE_META: Readonly<
  Record<
    MatchIssueKind,
    { readonly label: string; readonly unit: string; readonly fixPath: ((matchId: string) => string) | null }
  >
> = {
  NO_VIDEO: { label: "영상 없음", unit: "건", fixPath: (id) => `/admin/match/video?matchId=${id}` },
  MISSING_BANS: { label: "밴 누락", unit: "경기", fixPath: (id) => `/admin/match/bans?matchId=${id}` },
  MISSING_STATS: { label: "스탯 누락", unit: "명", fixPath: (id) => `/admin/match/stats?matchId=${id}` },
  MISSING_TALENTS: { label: "특성 누락", unit: "명", fixPath: () => "/admin/match/talents" },
  // 경기 시간을 고치는 화면이 없다. 리플레이로 다시 입력해야 한다.
  ZERO_LENGTH: { label: "경기 시간 0", unit: "경기", fixPath: null },
  WITHDRAWN_PLAYER: { label: "탈퇴 후 출전", unit: "명", fixPath: () => "/admin/players" },
};

const ISSUE_ORDER = Object.keys(MATCH_ISSUE_META) as MatchIssueKind[];

export function findMatchIssues(
  match: MatchHealthRow,
  withdrawnAtByPlayer: ReadonlyMap<string, Date | null>,
): MatchIssue[] {
  const counts = new Map<MatchIssueKind, number>();
  const add = (kind: MatchIssueKind, by = 1) => {
    if (by > 0) counts.set(kind, (counts.get(kind) ?? 0) + by);
  };

  if (!match.youtubeUrl) add("NO_VIDEO");

  const withdrawnPlayers = new Set<string>();
  for (const game of match.games) {
    if (game.gameLength === 0) add("ZERO_LENGTH");
    if (game.teams.some((team) => team.banCount === 0)) add("MISSING_BANS");

    const members = game.teams.flatMap((team) => team.members);
    add("MISSING_STATS", members.filter((m) => m.heroDamage === 0 && m.siegeDamage === 0).length);
    add("MISSING_TALENTS", members.filter((m) => m.talentCount === 0).length);

    for (const { playerId } of members) {
      const withdrawnAt = withdrawnAtByPlayer.get(playerId);
      if (withdrawnAt && match.playedAt >= withdrawnAt) withdrawnPlayers.add(playerId);
    }
  }
  add("WITHDRAWN_PLAYER", withdrawnPlayers.size);

  return ISSUE_ORDER.flatMap((kind) => (counts.has(kind) ? [{ kind, count: counts.get(kind)! }] : []));
}

export type MatchHealthSummary = {
  readonly id: string;
  readonly playedAt: Date;
  readonly type: "LUNCH" | "DINNER";
  readonly winnerTeamNumber: number | null;
  readonly gameCount: number;
  readonly issues: MatchIssue[];
};

export async function loadMatchHealth(
  prisma: PrismaClient,
  options: { readonly take?: number; readonly matchId?: string } = {},
): Promise<MatchHealthSummary[]> {
  const [matches, withdrawnPlayers] = await Promise.all([
    prisma.match.findMany({
      where: options.matchId ? { id: options.matchId } : undefined,
      take: options.take,
      orderBy: [{ playedAt: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        type: true,
        playedAt: true,
        winnerTeamNumber: true,
        youtubeUrl: true,
        games: {
          orderBy: { gameNumber: "asc" },
          select: {
            gameNumber: true,
            gameLength: true,
            teams: {
              select: {
                _count: { select: { bans: true } },
                members: {
                  select: {
                    playerId: true,
                    heroDamage: true,
                    siegeDamage: true,
                    _count: { select: { talents: true } },
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.player.findMany({ where: { withdrawnAt: { not: null } }, select: { id: true, withdrawnAt: true } }),
  ]);

  const withdrawnAtByPlayer = new Map(withdrawnPlayers.map((p) => [p.id, p.withdrawnAt]));

  return matches.map((match) => ({
    id: match.id,
    playedAt: match.playedAt,
    type: match.type,
    winnerTeamNumber: match.winnerTeamNumber,
    gameCount: match.games.length,
    issues: findMatchIssues(
      {
        id: match.id,
        playedAt: match.playedAt,
        youtubeUrl: match.youtubeUrl,
        games: match.games.map((game) => ({
          gameNumber: game.gameNumber,
          gameLength: game.gameLength,
          teams: game.teams.map((team) => ({
            banCount: team._count.bans,
            members: team.members.map((m) => ({
              playerId: m.playerId,
              heroDamage: m.heroDamage,
              siegeDamage: m.siegeDamage,
              talentCount: m._count.talents,
            })),
          })),
        })),
      },
      withdrawnAtByPlayer,
    ),
  }));
}
