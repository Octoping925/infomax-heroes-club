"use client";

import { useEffect, useMemo, useState } from "react";
import { HeroTierTable } from "@/components/HeroTierTable";
import type { Hero, HeroRole } from "@/domain/hots/models";
import { HERO_CATALOG, MAP_CATALOG } from "@/domain/hots/constants";
import type { HeroMetaAudience } from "@/domain/hots/service/hero-meta/hero-meta-filters";
import type { HeroMetaGrade, HeroMetaRow } from "@/domain/hots/service/hero-meta/hero-meta-tier";
import type { GameMap } from "@/domain/hots/models/map";
import { selectVisibleRows, type VisibleRowsSelection } from "./select-visible-rows";
import { selectHoneyPicks } from "./select-honey-picks";
import type { HeroMapRow } from "./rank-hero-maps";
import { Tier1, Tier2, Tier3, Tier4, Tier5, OpTier } from "@/components/tier";
import { Loading } from "@/components/Loading";

interface PageResult<Row extends HeroMetaRow = HeroMetaRow> {
  readonly status: "ready" | "pending" | "error";
  readonly rows: Row[];
  readonly updatedAt: string | null;
  readonly patch: string | null;
  readonly stale?: boolean;
  readonly maps?: ReadonlyArray<{ readonly id: GameMap; readonly name: string }>;
  readonly map?: GameMap | null;
  readonly error?: string;
}

const ROLES = [
  { value: "ALL", label: "전체 역할" },
  { value: "TANKER", label: "탱커" },
  { value: "OFFLANER", label: "투사" },
  { value: "MAIN_DEALER", label: "메인딜러" },
  { value: "SUB_DEALER", label: "서브딜러" },
  { value: "HEALER", label: "힐러" },
] as const satisfies ReadonlyArray<{ value: "ALL" | HeroRole; label: string }>;

const AUDIENCES = [
  { value: "all", label: "전체" },
  { value: "platinum_plus", label: "상위 티어 (플래티넘 이상)" },
] as const satisfies ReadonlyArray<{ value: HeroMetaAudience; label: string }>;

function FilterSelect({
  label,
  value,
  choices,
  onChange,
}: {
  readonly label: string;
  readonly value: string;
  readonly choices: ReadonlyArray<{ value: string; label: string }>;
  readonly onChange: (value: string) => void;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-2 text-sm font-medium text-slate-300">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-white/20 bg-[#141925] px-3 py-2.5 text-white outline-none focus:border-cyan-300"
      >
        {choices.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function TierBadge({ tier, games }: { readonly tier: HeroMetaGrade | null; readonly games: number }) {
  if (!tier) return <span className="text-xs text-slate-400">{games < 100 ? "표본 부족" : "등급 보류"}</span>;

  if (tier === "OP") return <OpTier />;
  if (tier === "1티어") return <Tier1 />;
  if (tier === "2티어") return <Tier2 />;
  if (tier === "3티어") return <Tier3 />;
  if (tier === "4티어") return <Tier4 />;
  return <Tier5 />;
}

function formatRate(value: number | null): string {
  if (value === null) return "-";
  const rounded = Math.round((value + Number.EPSILON) * 10) / 10;
  return `${rounded.toFixed(1)}%`;
}

export function parsePageResult<Row extends HeroMetaRow = HeroMetaRow>(status: number, body: unknown): PageResult<Row> {
  const value = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  if (status >= 400) {
    throw new Error(typeof value.error === "string" ? value.error : "티어 정보를 불러오지 못했습니다.");
  }

  if (!Array.isArray(value.rows)) throw new Error("티어 정보 형식이 올바르지 않습니다.");
  return value as unknown as PageResult<Row>;
}

const HERO_CHOICES = (Object.keys(HERO_CATALOG) as Hero[])
  .map((hero) => ({ value: hero, label: HERO_CATALOG[hero].nameKo }))
  .sort((a, b) => a.label.localeCompare(b.label, "ko"));

const HERO_MAP_RANKING_ID = "hero-map-ranking";

function HeroMapRanking({
  audience,
  hero,
  onHeroChange,
}: {
  readonly audience: HeroMetaAudience;
  readonly hero: Hero | "";
  readonly onHeroChange: (hero: Hero | "") => void;
}) {
  const [result, setResult] = useState<{ readonly key: string; readonly value: PageResult<HeroMapRow> } | null>(null);
  const key = `${audience}:${hero}`;

  useEffect(() => {
    if (!hero) return;
    const controller = new AbortController();
    const requestKey = `${audience}:${hero}`;

    async function load() {
      try {
        const response = await fetch(`/api/tier/heroes?audience=${audience}&hero=${encodeURIComponent(hero)}`, {
          signal: controller.signal,
        });
        const value = parsePageResult<HeroMapRow>(response.status, await response.json());
        if (!controller.signal.aborted) setResult({ key: requestKey, value });
      } catch (error) {
        if (!controller.signal.aborted) {
          setResult({
            key: requestKey,
            value: {
              status: "error",
              rows: [],
              updatedAt: null,
              patch: null,
              error: error instanceof Error ? error.message : "맵 순위를 불러오지 못했습니다.",
            },
          });
        }
      }
    }
    void load();
    return () => controller.abort();
  }, [audience, hero]);

  const current = result?.key === key ? result.value : null;

  return (
    <section className="space-y-4 border-t border-white/10 pt-8" aria-label="영웅별 맵 순위">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h3 id={HERO_MAP_RANKING_ID} tabIndex={-1} className="scroll-mt-24 text-xl font-bold outline-none">
            영웅별 맵 순위
          </h3>
          <p className="mt-1 text-sm text-slate-400">각 맵에서 같은 역할 영웅들과 비교한 티어 순으로 맵을 나열합니다.</p>
        </div>
        <div className="w-full sm:w-56">
          <FilterSelect
            label="영웅"
            value={hero}
            onChange={(value) => onHeroChange(value as Hero | "")}
            choices={[{ value: "", label: "영웅 선택" }, ...HERO_CHOICES]}
          />
        </div>
      </div>

      {!hero && <p className="text-sm text-slate-400">영웅을 고르면 맵별 티어를 보여줍니다.</p>}
      {hero && current === null && <Loading />}
      {current?.updatedAt && (
        <p className="text-xs text-slate-400">
          패치 {current.patch} · 마지막 갱신{" "}
          {new Date(current.updatedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} KST{" "}
          {current.stale && "· 이전 저장 결과"}
        </p>
      )}
      {current?.status === "pending" && (
        <output className="block rounded-lg border border-cyan-400/30 bg-cyan-400/10 p-6 text-center text-cyan-100">
          맵별 데이터 준비 중입니다. 하루 한 번 통계를 수집합니다.
        </output>
      )}
      {current?.status === "error" && (
        <output className="block rounded-lg border border-rose-400/30 bg-rose-400/10 p-6 text-center text-rose-100">
          {current.error ?? "맵 순위를 불러오지 못했습니다."}
        </output>
      )}
      {current?.status === "ready" && current.rows.length === 0 && (
        <p className="rounded-lg border border-white/15 bg-white/5 p-6 text-center text-slate-300">
          이 영웅의 맵별 기록이 없습니다.
        </p>
      )}
      {current?.status === "ready" && current.rows.length > 0 && (
        <div className="rounded-[14px] border border-white/10 bg-white/3 px-2 py-3 sm:px-4">
          <table className="w-full text-sm lg:text-base">
            <thead className="text-xs text-gray-400 lg:text-sm">
              <tr>
                <th className="w-8 px-1 py-2 text-right font-medium sm:px-2">#</th>
                <th className="w-12 px-1 py-2 text-center font-medium">티어</th>
                <th className="px-1 py-2 text-left font-medium sm:px-2">맵</th>
                <th className="px-1 py-2 text-right font-medium sm:px-2">승률</th>
                <th className="px-1 py-2 text-right font-medium sm:px-2">픽률</th>
                <th className="px-1 py-2 text-right font-medium sm:px-2">밴률</th>
                <th className="px-1 py-2 text-right font-medium max-sm:hidden sm:px-2">티어 점수</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {current.rows.map((row, index) => (
                <tr key={row.map} className="border-t border-white/6">
                  <td className="px-1 py-2 text-right text-gray-400 sm:px-2">{index + 1}</td>
                  <td className="px-1 py-2">
                    <div className="flex justify-center whitespace-nowrap text-xs text-gray-400">
                      <TierBadge tier={row.tier} games={row.games} />
                    </div>
                  </td>
                  <td className="px-1 py-2 font-semibold text-white sm:px-2">{MAP_CATALOG[row.map].nameKo}</td>
                  <td className="whitespace-nowrap px-1 py-2 text-right sm:px-2">
                    <div className={`font-semibold ${row.winRate >= 50 ? "text-emerald-200" : "text-rose-200"}`}>
                      {formatRate(row.winRate)}
                    </div>
                    <div className="text-xs text-gray-400 lg:text-sm">{row.games.toLocaleString("ko-KR")}경기</div>
                  </td>
                  <td className="px-1 py-2 text-right text-gray-200 sm:px-2">{formatRate(row.pickRate)}</td>
                  <td className="px-1 py-2 text-right text-gray-200 sm:px-2">{formatRate(row.banRate)}</td>
                  <td className="px-1 py-2 text-right text-gray-200 max-sm:hidden sm:px-2">
                    {row.tierScore?.toFixed(1) ?? "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function TierPageClient() {
  const [audience, setAudience] = useState<HeroMetaAudience>("all");
  const [selectedMap, setSelectedMap] = useState<"ALL" | GameMap>("ALL");
  const [selection, setSelection] = useState<VisibleRowsSelection>({ role: "ALL", search: "", sort: "tier" });
  const [result, setResult] = useState<PageResult | null>(null);
  const [resultKey, setResultKey] = useState<string | null>(null);
  const [mapRankingHero, setMapRankingHero] = useState<Hero | "">("");
  const [availableMaps, setAvailableMaps] = useState<ReadonlyArray<{ readonly id: GameMap; readonly name: string }>>(
    [],
  );

  useEffect(() => {
    const controller = new AbortController();

    async function loadSnapshot() {
      try {
        const mapQuery = selectedMap === "ALL" ? "" : `&map=${encodeURIComponent(selectedMap)}`;
        const response = await fetch(`/api/tier/heroes?audience=${audience}${mapQuery}`, { signal: controller.signal });
        const body = await response.json();
        const next = parsePageResult(response.status, body);
        if (!controller.signal.aborted) {
          setResult(next);
          setAvailableMaps(next.maps ?? []);
          setResultKey(`${audience}:${selectedMap}`);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setResult({
            status: "error",
            rows: [],
            updatedAt: null,
            patch: null,
            error: error instanceof Error ? error.message : "티어 정보를 불러오지 못했습니다.",
          });
          setResultKey(`${audience}:${selectedMap}`);
        }
      }
    }
    void loadSnapshot();
    return () => controller.abort();
  }, [audience, selectedMap]);

  const currentResult = resultKey === `${audience}:${selectedMap}` ? result : null;
  const loading = currentResult === null;
  const rows = useMemo(() => selectVisibleRows(currentResult?.rows ?? [], selection), [currentResult, selection]);
  const honeyPicks = useMemo(() => selectHoneyPicks(currentResult?.rows ?? []), [currentResult]);

  function showMapRanking(hero: Hero) {
    setMapRankingHero(hero);
    const heading = document.getElementById(HERO_MAP_RANKING_ID);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    heading?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    heading?.focus({ preventScroll: true });
  }

  return (
    <>
      <section className="rounded-xl border border-white/15 bg-white/5 p-4 md:p-6" aria-label="통계 조건">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">통계 조건</h3>
            <p className="mt-1 text-sm text-slate-400">하루 한 번 저장한 폭풍 리그 통계를 표시합니다.</p>
          </div>
        </div>
        <div className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
          <FilterSelect
            label="플레이어 리그"
            value={audience}
            onChange={(value) => {
              setSelectedMap("ALL");
              setAudience(value as HeroMetaAudience);
            }}
            choices={AUDIENCES}
          />
          <FilterSelect
            label="맵"
            value={selectedMap}
            onChange={(value) => {
              setSelectedMap(value as "ALL" | GameMap);
            }}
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
            <p className="mt-1 text-sm text-slate-400">승률 중심 점수로 역할 안에서 비교합니다. 영웅을 누르면 맵별 순위를 볼 수 있습니다.</p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              영웅 검색
              <input
                value={selection.search}
                onChange={(event) => setSelection((current) => ({ ...current, search: event.target.value }))}
                placeholder="영웅 이름"
                className="rounded-lg border border-white/20 bg-[#141925] px-3 py-2 text-sm text-white outline-none focus:border-cyan-300"
              />
            </label>
            <FilterSelect
              label="정렬"
              value={selection.sort}
              onChange={(value) =>
                setSelection((current) => ({ ...current, sort: value as VisibleRowsSelection["sort"] }))
              }
              choices={[
                { value: "tier", label: "티어별 점수" },
                { value: "win", label: "승률" },
                { value: "pick", label: "픽률" },
              ]}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2" aria-label="역할 선택">
          {ROLES.map((role) => (
            <button
              key={role.value}
              type="button"
              onClick={() => setSelection((current) => ({ ...current, role: role.value }))}
              aria-pressed={selection.role === role.value}
              className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${selection.role === role.value ? "border-cyan-300/80 bg-cyan-300/20 text-cyan-100" : "border-white/20 bg-white/5 text-gray-200 hover:bg-white/10"}`}
            >
              {role.label}
            </button>
          ))}
        </div>

        {currentResult?.updatedAt && (
          <p className="text-xs text-slate-400">
            패치 {currentResult.patch} · 마지막 갱신{" "}
            {new Date(currentResult.updatedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} KST{" "}
            {currentResult.stale && "· 이전 저장 결과"}
          </p>
        )}
        {loading && <Loading />}
        {!loading && currentResult?.status === "pending" && (
          <output className="rounded-lg border border-cyan-400/30 bg-cyan-400/10 p-6 text-center text-cyan-100">
            데이터 준비 중입니다. 하루 한 번 통계를 수집합니다.
          </output>
        )}
        {!loading && currentResult?.status === "error" && (
          <output className="rounded-lg border border-rose-400/30 bg-rose-400/10 p-6 text-center text-rose-100">
            {currentResult.error ?? "티어 정보를 불러오지 못했습니다."}
          </output>
        )}
        {!loading && currentResult && currentResult.rows.length > 0 && (
          <>
            {rows.length > 0 ? (
              <HeroTierTable
                onHeroClick={showMapRanking}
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
        {!loading && currentResult?.status === "ready" && (
          <p className="text-xs text-slate-400">
            🐝 꿀픽: 200경기 이상인 영웅 중 같은 역할에서 보정 승률 상위 30%에 들고 밴율이 중간값 이하일 때 표시합니다.
            밴율 데이터가 없으면 픽률을 대신 비교합니다.
          </p>
        )}
      </section>

      <HeroMapRanking audience={audience} hero={mapRankingHero} onHeroChange={setMapRankingHero} />
    </>
  );
}
