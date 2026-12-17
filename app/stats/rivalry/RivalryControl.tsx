import type { RivalryParams } from "@/config/query-keys";
import type { Dispatch, SetStateAction } from "react";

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
    <section className="rounded-[14px] border border-white/10 bg-white/3 p-3.5 sm:p-4 space-y-3.5">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div
          className="grid w-full grid-cols-3 rounded-xl border border-white/10 bg-black/30 p-1 sm:inline-flex sm:w-auto"
          role="group"
          aria-label="라이벌 유형"
        >
          {LABEL_FILTERS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              aria-pressed={labelFilter === opt.value}
              onClick={() => setLabelFilter(opt.value)}
              className={`min-h-10 rounded-lg px-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:px-3.5 sm:text-sm ${
                labelFilter === opt.value ? "bg-cyan-500 text-black" : "text-gray-300 hover:text-white"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <select
          aria-label="특정 선수 라이벌 필터"
          value={selectedPlayerId}
          onChange={(event) => setSelectedPlayerId(event.target.value)}
          className="min-h-10 w-full rounded-lg border border-white/15 bg-[#0a0a12] px-3 text-xs font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:w-auto sm:max-w-48"
        >
          <option value="">전체 선수 ({playerOptions.length}명)</option>
          {playerOptions.map((player) => (
            <option key={player.id} value={player.id}>
              {player.nickname}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-2.5 border-t border-white/10 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5">
          <span className="mr-1 shrink-0 text-xs font-medium text-gray-400">최소 맞대결</span>
          <div className="grid flex-1 grid-cols-3 gap-1.5 sm:flex sm:flex-none">
            {MIN_MATCH_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                aria-pressed={!params.includeInsufficientSample && params.minMatches === preset}
                onClick={() =>
                  setParams((prev) => ({
                    ...prev,
                    minMatches: preset,
                    includeInsufficientSample: false,
                  }))
                }
                className={`min-h-9 rounded-lg border px-2.5 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                  !params.includeInsufficientSample && params.minMatches === preset
                    ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                    : "border-white/10 bg-white/4 text-gray-300 hover:bg-white/10"
                }`}
              >
                {preset}회+
              </button>
            ))}
          </div>
        </div>

        <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 select-none text-xs text-gray-300">
          <input
            type="checkbox"
            checked={params.includeInsufficientSample}
            onChange={(event) =>
              setParams((prev) => ({
                ...prev,
                includeInsufficientSample: event.target.checked,
              }))
            }
            className="h-4 w-4 accent-cyan-500"
          />
          <span>표본 부족(1~2회)도 포함</span>
        </label>
      </div>

      <p className="text-xs leading-relaxed text-gray-400">
        <span className="text-gray-200">내전 1건</span>을 1회 맞대결로 보고 맞대결 횟수 · 승률 균형(50:50) · 최근성 ·
        퍼포먼스 근접도로 라이벌 점수를 산출합니다.
      </p>
    </section>
  );
}
