"use client";

import { Suspense, useState } from "react";
import { MapPlayerWinRateChart } from "./MapPlayerWinRateChart";
import { GameMap } from "@/domain/hots/models/map";
import { MAP_CATALOG } from "@/domain/hots/constants";
import { Loading } from "@/components/Loading";
import { MapHeroWinRateChart } from "./MapHeroWinRateChart";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

/**
 * Stats 탭에서 보여주는 역대 match 전적
 */
export function MapStatTab() {
  const [selectedMap, setSelectedMap] = useState<GameMap>("AlteracPass");

  return (
    <div>
      <div className="flex flex-col gap-2 max-w-xs mb-8">
        <label className="text-sm font-semibold text-gray-400">
          <span>맵 선택</span>
          <NativeSelect
            value={selectedMap}
            onChange={(e) => setSelectedMap(e.target.value as GameMap)}
            className="ml-5"
          >
            {Object.values(GameMap).map((map) => (
              <NativeSelectOption key={map} value={map}>
                {MAP_CATALOG[map].nameKo}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
      </div>
      <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">플레이어별 승률</h3>
      <Suspense fallback={<Loading />}>
        <MapPlayerWinRateChart map={selectedMap} />
      </Suspense>
      <h3 className="mt-8 text-sm font-semibold text-gray-400 uppercase tracking-wider">영웅별 승률</h3>
      <Suspense fallback={<Loading />}>
        <MapHeroWinRateChart map={selectedMap} />
      </Suspense>
    </div>
  );
}
