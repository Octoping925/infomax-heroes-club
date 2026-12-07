import { TopBar } from "@/components/TopBar";
import { prisma } from "@/config/prisma";
import type { AdminPlayerListItem } from "@/app/api/admin/players/route";
import { PlayerManagementClient } from "./PlayerManagementClient";

export const dynamic = "force-dynamic";

export default async function AdminPlayersPage() {
  const players = await prisma.player.findMany({
    select: {
      id: true,
      name: true,
      nickname: true,
      withdrawnAt: true,
      _count: {
        select: {
          matchTeamMembers: true,
        },
      },
    },
    orderBy: [{ name: "asc" }],
  });

  const initialPlayers: AdminPlayerListItem[] = players
    .map((player) => ({
      id: player.id,
      name: player.name,
      nickname: player.nickname,
      withdrawnAt: player.withdrawnAt ? player.withdrawnAt.toISOString() : null,
      matchCount: player._count.matchTeamMembers,
    }))
    .toSorted((left, right) => {
      const leftWithdrawn = left.withdrawnAt !== null;
      const rightWithdrawn = right.withdrawnAt !== null;
      if (leftWithdrawn !== rightWithdrawn) {
        return leftWithdrawn ? 1 : -1;
      }
      return left.name.localeCompare(right.name, "ko");
    });

  return (
    <div className="min-h-screen bg-[#0a0a12] text-white">
      <TopBar title="👥 동호회 멤버 관리" value="admin-players" />
      <PlayerManagementClient initialPlayers={initialPlayers} />
    </div>
  );
}
