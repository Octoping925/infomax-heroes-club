import { HeroTierTable } from "@/components/HeroTierTable";
import { Loading } from "@/components/Loading";
import type { GameMap, Hero, HeroRole } from "@/domain/hots/models";
import type { HeroMetaAudience } from "@/domain/hots/service/hero-meta/hero-meta-filters";
import type { HeroMetaRow } from "@/domain/hots/service/hero-meta/hero-meta-tier";
import type { VisibleRowsSelection } from "../select-visible-rows";
import { AUDIENCES, FilterSelect, formatRate, type PageResult, SnapshotMeta, TierBadge } from "./tier-shared";

const ROLES = [
  { value: "ALL", label: "전체 역할" },
  { value: "TANKER", label: "탱커" },
  { value: "OFFLANER", label: "투사" },
  { value: "MAIN_DEALER", label: "메인딜러" },
  { value: "SUB_DEALER", label: "서브딜러" },
  { value: "HEALER", label: "힐러" },
] as const satisfies ReadonlyArray<{ value: "ALL" | HeroRole; label: string }>;

interface HeroTierTabProps {
  readonly audience: HeroMetaAudience;
  readonly onAudienceChange: (audience: HeroMetaAudience) => void;
  readonly selectedMap: "ALL" | GameMap;
  readonly onMapChange: (map: "ALL" | GameMap) => void;
  readonly availableMaps: ReadonlyArray<{ readonly id: GameMap; readonly name: string }>;
  readonly selection: VisibleRowsSelection;
  readonly onSelectionChange: (updater: (current: VisibleRowsSelection) => VisibleRowsSelection) => void;
  readonly result: PageResult | null;
  readonly rows: ReadonlyArray<HeroMetaRow>;
  readonly honeyPicks: ReadonlySet<Hero>;
  readonly onHeroClick: (hero: Hero) => void;
}

export function HeroTierTab({
  audience,
  onAudienceChange,
  selectedMap,
  onMapChange,
  availableMaps,
  selection,
  onSelectionChange,
  result,
  rows,
  honeyPicks,
  onHeroClick,
}: HeroTierTabProps) {
  const loading = result === null;

  return (
    <div role="tabpanel" id="tier-panel-list" aria-labelledby="tier-tab-list" className="space-y-8">
      <section className="rounded-xl border border-white/15 bg-white/5 p-4 md:p-6" aria-label="통계 조건">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">통계 조건</h3>
            <p className="mt-1 text-sm text-slate-400">하루 한 번 저장한 폭풍 리그·빠른 대전 통계를 표시합니다.</p>
          </div>
        </div>
        <div className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
          <FilterSelect
            label="모드 · 리그"
            value={audience}
            onChange={(value) => onAudienceChange(value as HeroMetaAudience)}
            choices={AUDIENCES}
          />
          <FilterSelect
            label="맵"
            value={selectedMap}
            onChange={(value) => onMapChange(value as "ALL" | GameMap)}
            choices={[
              { value: "ALL", label: "전체 맵" },
              ...availableMaps.map((map) => ({ value: map.id, label: map.name })),
            ]}
          />
        </div>
      </section>

      <section className="space-y-4" aria-label="영웅 티어리스트">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold">영웅 티어리스트</h3>
            <p className="mt-1 text-sm text-slate-400">
              승률 중심 점수로 역할 안에서 비교합니다. 영웅을 누르면 영웅 상세 탭으로 이동합니다.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              영웅 검색
              <input
                value={selection.search}
                onChange={(event) => onSelectionChange((current) => ({ ...current, search: event.target.value }))}
                placeholder="영웅 이름"
                className="rounded-lg border border-white/20 bg-[#141925] px-3 py-2 text-sm text-white outline-none focus:border-cyan-300"
              />
            </label>
            <FilterSelect
              label="정렬"
              value={selection.sort}
              onChange={(value) =>
                onSelectionChange((current) => ({ ...current, sort: value as VisibleRowsSelection["sort"] }))
              }
              choices={[
                { value: "tier", label: "티어별 점수" },
                { value: "win", label: "승률" },
                { value: "pick", label: "픽률" },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="역할 선택">
          {ROLES.map((role) => (
            <button
              key={role.value}
              type="button"
              onClick={() => onSelectionChange((current) => ({ ...current, role: role.value }))}
              aria-pressed={selection.role === role.value}
              className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${selection.role === role.value ? "border-cyan-300/80 bg-cyan-300/20 text-cyan-100" : "border-white/20 bg-white/5 text-gray-200 hover:bg-white/10"}`}
            >
              {role.label}
            </button>
          ))}
        </div>

        {result && <SnapshotMeta patch={result.patch} updatedAt={result.updatedAt} stale={result.stale} />}
        {loading && <Loading />}
        {!loading && result.status === "pending" && (
          <output className="block rounded-lg border border-cyan-400/30 bg-cyan-400/10 p-6 text-center text-cyan-100">
            데이터 준비 중입니다. 하루 한 번 통계를 수집합니다.
          </output>
        )}
        {!loading && result.status === "error" && (
          <output className="block rounded-lg border border-rose-400/30 bg-rose-400/10 p-6 text-center text-rose-100">
            {result.error ?? "티어 정보를 불러오지 못했습니다."}
          </output>
        )}
        {!loading && result.rows.length > 0 && (
          <>
            {rows.length > 0 ? (
              <HeroTierTable
                onHeroClick={onHeroClick}
                rows={rows.map((row, index) => ({
                  hero: row.hero,
                  rank: index + 1,
                  tier: <TierBadge tier={row.tier} games={row.games} />,
                  isHoneyPick: honeyPicks.has(row.hero),
                  winRate: row.winRate,
                  win: formatRate(row.winRate),
                  pick: formatRate(row.pickRate),
                  ban: formatRate(row.banRate),
                  games: row.games.toLocaleString("ko-KR"),
                  score: row.tierScore?.toFixed(1) ?? "-",
                }))}
              />
            ) : (
              <p className="rounded-lg border border-white/15 bg-white/5 p-6 text-center text-slate-300">
                검색 조건에 맞는 영웅이 없습니다.
              </p>
            )}
          </>
        )}
        {!loading && result.status === "ready" && (
          <p className="text-xs text-slate-400">
            🐝 꿀픽: 200경기 이상인 영웅 중 같은 역할에서 보정 승률 상위 30%에 들고 밴율이 중간값 이하일 때 표시합니다.
            밴율 데이터가 없으면 픽률을 대신 비교합니다.
          </p>
        )}
      </section>
    </div>
  );
}
