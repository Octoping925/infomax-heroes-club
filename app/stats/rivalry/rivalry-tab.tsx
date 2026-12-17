"use client";

import type { RivalryParams } from "@/config/query-keys";
import { useMemo, useState } from "react";
import { useRivalries } from "../hooks/useRivalries";
import { RivalryCard } from "./RivalryCard";
import { RivalryControls, type RivalryLabelFilter } from "./RivalryControl";

interface RivalryTabProps {
  readonly onSelectPlayer?: (playerId: string) => void;
  readonly onComparePlayers?: (playerAId: string, playerBId: string) => void;
}

const DEFAULT_PARAMS: RivalryParams = {
  minMatches: 3,
  limit: 100,
  takeMatches: 500,
  includeInsufficientSample: false,
};

const DISPLAY_LIMIT = 20;

export function RivalryTab({ onSelectPlayer, onComparePlayers }: RivalryTabProps) {
  const [params, setParams] = useState<RivalryParams>(DEFAULT_PARAMS);
  const [labelFilter, setLabelFilter] = useState<RivalryLabelFilter>("ALL");
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>("");
  const { data, error } = useRivalries(params);

  const playerOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of data.items) {
      map.set(item.playerA.playerId, item.playerA.playerNickname);
      map.set(item.playerB.playerId, item.playerB.playerNickname);
    }
    return Array.from(map.entries())
      .map(([id, nickname]) => ({ id, nickname }))
      .toSorted((a, b) => a.nickname.localeCompare(b.nickname));
  }, [data.items]);

  const effectiveSelectedPlayerId = playerOptions.some((p) => p.id === selectedPlayerId) ? selectedPlayerId : "";

  const filteredItems = useMemo(() => {
    return data.items.filter((card) => {
      if (labelFilter !== "ALL" && !card.labels.some((label) => label.type === labelFilter)) {
        return false;
      }
      if (
        effectiveSelectedPlayerId &&
        card.playerA.playerId !== effectiveSelectedPlayerId &&
        card.playerB.playerId !== effectiveSelectedPlayerId
      ) {
        return false;
      }
      return true;
    });
  }, [data.items, effectiveSelectedPlayerId, labelFilter]);

  const hottest = filteredItems[0] ?? null;
  const restItems = filteredItems.slice(1, DISPLAY_LIMIT + 1);

  if (error) {
    return (
      <div className="flex justify-center py-12">
        <p className="text-rose-300">❌ {error.message}</p>
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <RivalryControls
        params={params}
        setParams={setParams}
        labelFilter={labelFilter}
        setLabelFilter={setLabelFilter}
        selectedPlayerId={effectiveSelectedPlayerId}
        setSelectedPlayerId={setSelectedPlayerId}
        playerOptions={playerOptions}
      />

      {!hottest ? (
        <div className="rounded-[14px] border border-white/10 bg-white/3 py-12 text-center text-sm text-gray-400">
          조건에 맞는 라이벌 구도가 없습니다. 필터나 최소 맞대결 횟수를 조정해 보세요.
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h3 className="text-base font-bold text-white">가장 뜨거운 라이벌</h3>
              <span className="text-xs tabular-nums text-gray-400">총 {filteredItems.length}개 구도</span>
            </div>
            <RivalryCard
              card={hottest}
              variant="hottest"
              onSelectPlayer={onSelectPlayer}
              onComparePlayers={onComparePlayers}
            />
          </section>

          {restItems.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-base font-bold text-white">주요 라이벌 구도</h3>
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {restItems.map((card) => (
                  <RivalryCard
                    key={card.id}
                    card={card}
                    variant="normal"
                    onSelectPlayer={onSelectPlayer}
                    onComparePlayers={onComparePlayers}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </section>
  );
}
