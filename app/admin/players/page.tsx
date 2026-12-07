import { TopBar } from "@/components/TopBar";
import { prisma } from "@/config/prisma";
import { ADMIN_PLAYER_SELECT, toAdminPlayerListItems } from "@/domain/hots/service/admin-players";
import { PlayerManagementClient } from "./PlayerManagementClient";

export const dynamic = "force-dynamic";

export default async function AdminPlayersPage() {
  const players = await prisma.player.findMany({ select: ADMIN_PLAYER_SELECT, orderBy: [{ name: "asc" }] });
  const initialPlayers = toAdminPlayerListItems(players, new Date());

  return (
    <div className="min-h-screen bg-[#0a0a12] text-white">
      <TopBar title="👥 동호회 멤버 관리" value="admin-players" />
      <PlayerManagementClient initialPlayers={initialPlayers} />
    </div>
  );
}
