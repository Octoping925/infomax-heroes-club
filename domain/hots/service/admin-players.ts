export type AdminPlayerListItem = {
  readonly id: string;
  readonly name: string;
  readonly nickname: string;
  readonly withdrawnAt: string | null;
  readonly matchCount: number;
  readonly lastPlayedAt: string | null;
  readonly recentMatchCount: number; // 최근 RECENT_WINDOW_DAYS일 참여 내전 수
  readonly daysSinceLastPlayed: number | null; // 서버 기준으로 계산해 하이드레이션 차이를 피한다
};

// 내전이 한 달에 한 번 정도라 기간을 월 단위로 잡는다.
/** 활동 멤버가 이 기간 이상 내전에 안 나오면 장기 미참여로 본다. 약 4개월 = 월례 내전 3번 연속 불참. */
export const INACTIVE_AFTER_DAYS = 120;
export const INACTIVE_AFTER_LABEL = "4개월";

export function isLongInactive(player: Pick<AdminPlayerListItem, "withdrawnAt" | "daysSinceLastPlayed">): boolean {
  return player.withdrawnAt === null && (player.daysSinceLastPlayed ?? Infinity) >= INACTIVE_AFTER_DAYS;
}

/** 최근 참여 수를 세는 기간. 약 6개월 = 월례 내전 6번. */
export const RECENT_WINDOW_DAYS = 180;
export const RECENT_WINDOW_LABEL = "6개월";
const DAY_MS = 24 * 60 * 60 * 1000;

export const ADMIN_PLAYER_SELECT = {
  id: true,
  name: true,
  nickname: true,
  withdrawnAt: true,
  matchTeamMembers: { select: { matchTeam: { select: { match: { select: { playedAt: true } } } } } },
} as const;

type AdminPlayerRow = {
  readonly id: string;
  readonly name: string;
  readonly nickname: string;
  readonly withdrawnAt: Date | null;
  readonly matchTeamMembers: ReadonlyArray<{ readonly matchTeam: { readonly match: { readonly playedAt: Date } } }>;
};

/** 활동 멤버 먼저, 이름순. 참여 내전 수·마지막 참여일·최근 참여 수를 함께 계산한다. */
export function toAdminPlayerListItems(rows: ReadonlyArray<AdminPlayerRow>, now: Date): AdminPlayerListItem[] {
  const recentSince = now.getTime() - RECENT_WINDOW_DAYS * DAY_MS;
  return rows
    .map((player) => {
      const playedTimes = player.matchTeamMembers.map((m) => m.matchTeam.match.playedAt.getTime());
      const last = playedTimes.length > 0 ? Math.max(...playedTimes) : null;
      return {
        id: player.id,
        name: player.name,
        nickname: player.nickname,
        withdrawnAt: player.withdrawnAt ? player.withdrawnAt.toISOString() : null,
        matchCount: playedTimes.length,
        lastPlayedAt: last === null ? null : new Date(last).toISOString(),
        recentMatchCount: playedTimes.filter((time) => time >= recentSince).length,
        daysSinceLastPlayed: last === null ? null : Math.floor((now.getTime() - last) / DAY_MS),
      };
    })
    .toSorted((left, right) => {
      const leftWithdrawn = left.withdrawnAt !== null;
      const rightWithdrawn = right.withdrawnAt !== null;
      if (leftWithdrawn !== rightWithdrawn) {
        return leftWithdrawn ? 1 : -1;
      }
      return left.name.localeCompare(right.name, "ko");
    });
}
