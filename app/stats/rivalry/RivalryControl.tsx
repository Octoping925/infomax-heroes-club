import type { RivalryParams } from "@/config/query-keys";
import type { Dispatch, SetStateAction } from "react";
import { Card } from "@/components/ui/card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Toggle } from "@/components/ui/toggle";
import { Checkbox } from "@/components/ui/checkbox";

export type RivalryLabelFilter = "ALL" | "DESTINED_RIVAL" | "NEMESIS";

interface PlayerOption {
  readonly id: string;
  readonly nickname: string;
}

interface RivalryControlsProps {
  readonly params: RivalryParams;
  readonly setParams: Dispatch<SetStateAction<RivalryParams>>;
  readonly labelFilter: RivalryLabelFilter;
  readonly setLabelFilter: (value: RivalryLabelFilter) => void;
  readonly selectedPlayerId: string;
  readonly setSelectedPlayerId: (value: string) => void;
  readonly playerOptions: ReadonlyArray<PlayerOption>;
}

const MIN_MATCH_PRESETS = [3, 5, 10] as const;

const LABEL_FILTERS: ReadonlyArray<{ value: RivalryLabelFilter; label: string }> = [
  { value: "ALL", label: "전체 구도" },
  { value: "DESTINED_RIVAL", label: "숙명의 라이벌" },
  { value: "NEMESIS", label: "천적 관계" },
];

export function RivalryControls({
  params,
  setParams,
  labelFilter,
  setLabelFilter,
  selectedPlayerId,
  setSelectedPlayerId,
  playerOptions,
}: RivalryControlsProps) {
  return (
    <Card render={<section />} className="p-3.5 sm:p-4 space-y-3.5">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div
          className="grid w-full grid-cols-3 rounded-xl border border-white/10 bg-black/30 p-1 sm:inline-flex sm:w-auto"
          role="group"
          aria-label="라이벌 유형"
        >
          {LABEL_FILTERS.map((opt) => (
            <Toggle
              key={opt.value}
              pressed={labelFilter === opt.value}
              onPressedChange={() => setLabelFilter(opt.value)}
              className="px-2 sm:px-3.5 sm:text-sm"
            >
              {opt.label}
            </Toggle>
          ))}
        </div>

        <NativeSelect
          aria-label="특정 선수 라이벌 필터"
          value={selectedPlayerId}
          onChange={(event) => setSelectedPlayerId(event.target.value)}
          size="sm"
          className="w-full sm:w-auto sm:max-w-48"
        >
          <NativeSelectOption value="">전체 선수 ({playerOptions.length}명)</NativeSelectOption>
          {playerOptions.map((player) => (
            <NativeSelectOption key={player.id} value={player.id}>
              {player.nickname}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>

      <div className="flex flex-col gap-2.5 border-t border-white/10 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5">
          <span className="mr-1 shrink-0 text-xs font-medium text-gray-400">최소 맞대결</span>
          <div className="grid flex-1 grid-cols-3 gap-1.5 sm:flex sm:flex-none">
            {MIN_MATCH_PRESETS.map((preset) => (
              <Toggle
                key={preset}
                pressed={!params.includeInsufficientSample && params.minMatches === preset}
                onPressedChange={() =>
                  setParams((prev) => ({
                    ...prev,
                    minMatches: preset,
                    includeInsufficientSample: false,
                  }))
                }
                variant="outline"
                size="sm"
                className="tabular-nums"
              >
                {preset}회+
              </Toggle>
            ))}
          </div>
        </div>

        <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 select-none text-xs text-gray-300">
          <Checkbox
            checked={params.includeInsufficientSample}
            onCheckedChange={(checked) => setParams((prev) => ({ ...prev, includeInsufficientSample: checked }))}
          />
          <span>표본 부족(1~2회)도 포함</span>
        </label>
      </div>

      <p className="text-xs leading-relaxed text-gray-400">
        <span className="text-gray-200">내전 1건</span>을 1회 맞대결로 보고 맞대결 횟수 · 승률 균형(50:50) · 최근성 ·
        퍼포먼스 근접도로 라이벌 점수를 산출합니다.
      </p>
    </Card>
  );
}
