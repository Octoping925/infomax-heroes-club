import { TopBar } from "@/components/TopBar";
import { prisma } from "@/config/prisma";
import { BalancerClient } from "./BalancerClient";

export const dynamic = "force-dynamic";

export default async function AdminBalancerPage() {
  const [players, lastMatch] = await Promise.all([
    prisma.player.findMany({ where: { withdrawnAt: null }, select: { nickname: true }, orderBy: { nickname: "asc" } }),
    prisma.match.findFirst({
      orderBy: [{ playedAt: "desc" }, { createdAt: "desc" }],
      select: { teams: { select: { members: { select: { player: { select: { nickname: true } } } } } } },
    }),
  ]);
  const nicknames = players.map((p) => p.nickname).toSorted((a, b) => a.localeCompare(b, "ko"));
  const active = new Set(nicknames);
  const lastAttendees = (lastMatch?.teams ?? [])
    .flatMap((team) => team.members.map((m) => m.player.nickname))
    .filter((n) => active.has(n));

  return (
    <div className="min-h-screen bg-[#0a0a12] text-white">
      <TopBar title="⚖️ 팀 밸런서" value="admin-balancer" />
      <BalancerClient nicknames={nicknames} defaultSelected={lastAttendees} />
    </div>
  );
}
