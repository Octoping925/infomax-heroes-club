import { prisma } from "@/config/prisma";

export type PlayerSummary = {
  id: string;
  name: string;
  nickname: string;
  withdrawnAt?: Date | null;
};

export type PlayerMap = Map<string, PlayerSummary>;

export async function fetchPlayerMap(options?: { readonly includeWithdrawn?: boolean }): Promise<PlayerMap> {
  const includeWithdrawn = options?.includeWithdrawn ?? true;
  const players = await prisma.player.findMany({
    where: includeWithdrawn ? undefined : { withdrawnAt: null },
    select: {
      id: true,
      name: true,
      nickname: true,
      withdrawnAt: true,
    },
  });

  return new Map(players.map((p) => [p.id, p]));
}
