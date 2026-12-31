"use client";

import { formatWinRate } from "@/utils/format-win-rate";
import { useContext } from "react";
import { useTeamComposerData } from "../hooks/useTeamComposerData";
import { SelectedPlayerContext } from "./StatsPage";
import { buildTeammateRows } from "./teammate-frequency";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function TeammateFrequencyTab() {
  const selectedPlayer = useContext(SelectedPlayerContext);
  const { data, error } = useTeamComposerData();
  const rows = selectedPlayer ? buildTeammateRows(selectedPlayer.id, data.players, data.pairs) : [];

  if (error) {
    return <p className="py-12 text-center text-red-400">❌ {error.message}</p>;
  }

  if (!selectedPlayer || rows.length === 0) {
    return <p className="py-12 text-center text-gray-400">함께 참가한 멤버 데이터가 없습니다.</p>;
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-400">
        두 사람이 함께 참가한 매치 중 같은 팀이었던 비율과, 같은 팀이었을 때의 승률입니다.
      </p>

      <div className="overflow-x-auto rounded-xl border border-white/10">
        <Table className="min-w-[720px]">
          <TableHeader className="bg-white/5 text-gray-300">
            <TableRow>
              <TableHead scope="col" className="px-4 py-3">
                다른 멤버
              </TableHead>
              <TableHead scope="col" className="px-4 py-3 text-right">
                같은 팀
              </TableHead>
              <TableHead scope="col" className="px-4 py-3 text-right">
                함께 참가
              </TableHead>
              <TableHead scope="col" className="px-4 py-3 text-right">
                같은 팀 비율
              </TableHead>
              <TableHead scope="col" className="px-4 py-3 text-right">
                같은 팀 전적
              </TableHead>
              <TableHead scope="col" className="px-4 py-3 text-right">
                같은 팀 승률
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.player.playerId} className="border-t border-white/10 hover:bg-white/[0.06]">
                <TableCell className="px-4 py-3 text-white">
                  <span className="font-medium">{row.player.playerName}</span>
                  <span className="ml-2 text-xs text-gray-400">{row.player.playerNickname}</span>
                </TableCell>
                <TableCell className="px-4 py-3 text-right text-gray-200">{row.sameTeamMatches}</TableCell>
                <TableCell className="px-4 py-3 text-right text-gray-200">{row.encounterMatches}</TableCell>
                <TableCell className="px-4 py-3 text-right font-medium text-cyan-300">
                  {row.sameTeamRate.toFixed(1)}%
                </TableCell>
                <TableCell className="px-4 py-3 text-right text-gray-200">
                  {row.sameTeamWins}승 {row.sameTeamLosses}패{row.sameTeamDraws > 0 ? ` ${row.sameTeamDraws}무` : ""}
                </TableCell>
                <TableCell className="px-4 py-3 text-right font-medium text-emerald-300">
                  {formatWinRate(row.sameTeamWinRate, 1)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
