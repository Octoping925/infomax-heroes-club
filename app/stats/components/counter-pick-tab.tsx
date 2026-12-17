"use client";

import { HERO_CATALOG, MAP_CATALOG } from "@/domain/hots/constants";
import { GameMap, type Hero, HeroRole, HeroRoleLabelMap } from "@/domain/hots/models";
import { formatNumber } from "@/utils/format";
import Image from "next/image";
import { useMemo, useState } from "react";
import { useHeroCounterPicks } from "../hooks/useHeroCounterPicks";
import { recommendDraftPicks } from "./draft-counter-logic";

interface CounterPickTabProps {
  readonly onSelectPlayer?: (playerId: string) => void;
}

type DraftSubTab = "simulator" | "catalog";
type DraftSide = "enemy" | "ally";
type CatalogDirection = "counters" | "strongAgainst";
type CatalogSort = "games" | "winRate" | "impact";

const MIN_GAME_PRESETS = [3, 5, 10, 20] as const;

const ROLE_OPTIONS: ReadonlyArray<{ value: HeroRole | "ALL"; label: string }> = [
  { value: "ALL", label: "전체" },
  { value: HeroRole.TANKER, label: HeroRoleLabelMap.TANKER },
  { value: HeroRole.OFFLANER, label: HeroRoleLabelMap.OFFLANER },
  { value: HeroRole.MAIN_DEALER, label: HeroRoleLabelMap.MAIN_DEALER },
  { value: HeroRole.SUB_DEALER, label: HeroRoleLabelMap.SUB_DEALER },
  { value: HeroRole.HEALER, label: HeroRoleLabelMap.HEALER },
];

const ROLE_SHORT_LABEL: Record<HeroRole, string> = {
  TANKER: "탱",
  OFFLANER: "투",
  MAIN_DEALER: "메딜",
  SUB_DEALER: "서딜",
  HEALER: "힐",
};

const ALL_HERO_OPTIONS = (Object.keys(HERO_CATALOG) as Hero[])
  .map((hero) => ({
    hero,
    nameKo: HERO_CATALOG[hero].nameKo,
    image: HERO_CATALOG[hero].image,
    role: HERO_CATALOG[hero].role,
  }))
  .toSorted((a, b) => a.nameKo.localeCompare(b.nameKo, "ko"));

const MAP_OPTIONS = Object.values(GameMap)
  .map((map) => ({ map, label: MAP_CATALOG[map].nameKo }))
  .toSorted((a, b) => a.label.localeCompare(b.label, "ko"));

export function CounterPickTab({ onSelectPlayer }: CounterPickTabProps) {
  const { data } = useHeroCounterPicks();
  const [subTab, setSubTab] = useState<DraftSubTab>("simulator");

  // 1. 드래프트 시뮬레이터 상태
  const [selectedMap, setSelectedMap] = useState<GameMap | "">("");
  const [enemyHeroes, setEnemyHeroes] = useState<Hero[]>([]);
  const [allyHeroes, setAllyHeroes] = useState<Hero[]>([]);
  const [activeSide, setActiveSide] = useState<DraftSide>("enemy");
  const [pickerQuery, setPickerQuery] = useState<string>("");
  const [simRoleFilter, setSimRoleFilter] = useState<HeroRole | "ALL">("ALL");

  // 2. 카운터 도감 상태
  const [minGames, setMinGames] = useState<number>(5);
  const [catalogQuery, setCatalogQuery] = useState<string>("");
  const [catalogRole, setCatalogRole] = useState<HeroRole | "ALL">("ALL");
  const [catalogDirection, setCatalogDirection] = useState<CatalogDirection>("counters");
  const [catalogSort, setCatalogSort] = useState<CatalogSort>("games");

  const pickedSet = useMemo(() => new Set<Hero>([...enemyHeroes, ...allyHeroes]), [allyHeroes, enemyHeroes]);

  const pickerCandidates = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    const base = q
      ? ALL_HERO_OPTIONS.filter(
          (item) => item.nameKo.toLowerCase().includes(q) || item.hero.toLowerCase().includes(q),
        )
      : data.heroes.slice(0, 15).map((h) => ({
          hero: h.hero,
          nameKo: HERO_CATALOG[h.hero].nameKo,
          image: HERO_CATALOG[h.hero].image,
          role: HERO_CATALOG[h.hero].role,
        }));
    return base.slice(0, 15);
  }, [data.heroes, pickerQuery]);

  const recommendations = useMemo(
    () =>
      recommendDraftPicks({
        data,
        selectedMap: selectedMap || null,
        enemyHeroes,
        allyHeroes,
        roleFilter: simRoleFilter,
        minHeroGames: 3,
        limit: 8,
      }),
    [allyHeroes, data, enemyHeroes, selectedMap, simRoleFilter],
  );

  const handleAddHero = (hero: Hero) => {
    if (pickedSet.has(hero)) return;
    if (activeSide === "enemy") {
      if (enemyHeroes.length >= 5) return;
      setEnemyHeroes((prev) => [...prev, hero]);
    } else {
      if (allyHeroes.length >= 4) return;
      setAllyHeroes((prev) => [...prev, hero]);
    }
    setPickerQuery("");
  };

  const catalogRows = useMemo(() => {
    const q = catalogQuery.trim().toLowerCase();
    return data.heroes
      .filter((row) => {
        if (row.totalGames < minGames) return false;
        const list = catalogDirection === "counters" ? row.counters : row.strongAgainst;
        if (list.length === 0) return false;
        if (catalogRole !== "ALL" && HERO_CATALOG[row.hero].role !== catalogRole) return false;
        if (!q) return true;
        const entry = HERO_CATALOG[row.hero];
        return entry.nameKo.toLowerCase().includes(q) || row.hero.toLowerCase().includes(q);
      })
      .toSorted((a, b) => {
        if (catalogSort === "winRate") return b.baseWinRate - a.baseWinRate || b.totalGames - a.totalGames;
        if (catalogSort === "impact") {
          const topA =
            catalogDirection === "counters"
              ? (a.counters[0]?.dropPercentPoint ?? 0)
              : Math.abs(a.strongAgainst[0]?.dropPercentPoint ?? 0);
          const topB =
            catalogDirection === "counters"
              ? (b.counters[0]?.dropPercentPoint ?? 0)
              : Math.abs(b.strongAgainst[0]?.dropPercentPoint ?? 0);
          return topB - topA || b.totalGames - a.totalGames;
        }
        return b.totalGames - a.totalGames || b.baseWinRate - a.baseWinRate;
      });
  }, [catalogDirection, catalogQuery, catalogRole, catalogSort, data.heroes, minGames]);

  const hasSimCriteria = Boolean(selectedMap || enemyHeroes.length > 0 || allyHeroes.length > 0);

  return (
    <div className="space-y-5">
      {/* 서브 탭: 한 화면에 하나의 작업만 집중 */}
      <div
        className="grid w-full grid-cols-2 rounded-xl border border-white/10 bg-white/3 p-1 sm:inline-flex sm:w-auto"
        role="tablist"
        aria-label="드래프트 도구 보기"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "simulator"}
          onClick={() => setSubTab("simulator")}
          className={`min-h-10 rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:px-4 sm:text-sm ${
            subTab === "simulator" ? "bg-cyan-500 text-black" : "text-gray-300 hover:text-white"
          }`}
        >
          조합 대응 시뮬레이터
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "catalog"}
          onClick={() => setSubTab("catalog")}
          className={`min-h-10 rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:px-4 sm:text-sm ${
            subTab === "catalog" ? "bg-cyan-500 text-black" : "text-gray-300 hover:text-white"
          }`}
        >
          영웅별 상성 도감
        </button>
      </div>

      {/* 1. 조합 대응 추천 시뮬레이터 */}
      {subTab === "simulator" && (
        <section className="rounded-[14px] border border-white/10 bg-white/3 p-3.5 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-white">조합 대응 추천 시뮬레이터</h3>
              <p className="mt-0.5 text-xs text-gray-400">
                맵과 상대·아군 픽을 고르면 내전 데이터 기반 카운터 · 시너지 · 장인을 추천합니다.
              </p>
            </div>
            {hasSimCriteria && (
              <button
                type="button"
                onClick={() => {
                  setSelectedMap("");
                  setEnemyHeroes([]);
                  setAllyHeroes([]);
                  setSimRoleFilter("ALL");
                }}
                className="min-h-9 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-medium text-gray-300 hover:bg-white/10 hover:text-white"
              >
                선택 초기화
              </button>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
            {/* 입력 패널 */}
            <div className="space-y-3.5 rounded-xl border border-white/10 bg-black/25 p-3.5">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="block text-xs font-medium text-gray-400">전장 (선택)</span>
                  <select
                    aria-label="전장 선택"
                    value={selectedMap}
                    onChange={(event) => setSelectedMap(event.target.value as GameMap | "")}
                    className="min-h-10 w-full rounded-lg border border-white/15 bg-[#0a0a12] px-3 text-xs font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                  >
                    <option value="">전장 무관</option>
                    {MAP_OPTIONS.map((opt) => (
                      <option key={opt.map} value={opt.map}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-1">
                  <span className="block text-xs font-medium text-gray-400">추가할 팀</span>
                  <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/10 bg-white/4 p-0.5">
                    <button
                      type="button"
                      aria-pressed={activeSide === "enemy"}
                      onClick={() => setActiveSide("enemy")}
                      className={`min-h-9 rounded-md text-xs font-semibold transition-colors ${
                        activeSide === "enemy" ? "bg-rose-500 text-white" : "text-gray-300 hover:text-white"
                      }`}
                    >
                      상대 ({enemyHeroes.length}/5)
                    </button>
                    <button
                      type="button"
                      aria-pressed={activeSide === "ally"}
                      onClick={() => setActiveSide("ally")}
                      className={`min-h-9 rounded-md text-xs font-semibold transition-colors ${
                        activeSide === "ally" ? "bg-cyan-500 text-black" : "text-gray-300 hover:text-white"
                      }`}
                    >
                      아군 ({allyHeroes.length}/4)
                    </button>
                  </div>
                </div>
              </div>

              {/* 선택된 상대/아군 슬롯 */}
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-lg border border-rose-400/20 bg-rose-500/5 p-2.5 space-y-1.5">
                  <p className="text-[11px] font-semibold text-rose-200">상대 팀 조합</p>
                  {enemyHeroes.length === 0 ? (
                    <p className="text-xs text-gray-500">상대 영웅을 선택하세요</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {enemyHeroes.map((hero) => (
                        <button
                          key={hero}
                          type="button"
                          onClick={() => setEnemyHeroes((prev) => prev.filter((h) => h !== hero))}
                          className="inline-flex items-center gap-1 rounded-full border border-rose-400/35 bg-rose-500/15 py-0.5 pl-1 pr-2 text-xs text-rose-100 hover:bg-rose-500/25"
                        >
                          <Image
                            src={HERO_CATALOG[hero].image}
                            alt={HERO_CATALOG[hero].nameKo}
                            width={18}
                            height={18}
                            className="h-4.5 w-4.5 rounded-full object-cover"
                          />
                          <span>{HERO_CATALOG[hero].nameKo}</span>
                          <span aria-hidden="true" className="text-rose-300">×</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-cyan-400/20 bg-cyan-500/5 p-2.5 space-y-1.5">
                  <p className="text-[11px] font-semibold text-cyan-200">아군 팀 조합</p>
                  {allyHeroes.length === 0 ? (
                    <p className="text-xs text-gray-500">아군 영웅을 선택하세요</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {allyHeroes.map((hero) => (
                        <button
                          key={hero}
                          type="button"
                          onClick={() => setAllyHeroes((prev) => prev.filter((h) => h !== hero))}
                          className="inline-flex items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/15 py-0.5 pl-1 pr-2 text-xs text-cyan-100 hover:bg-cyan-500/25"
                        >
                          <Image
                            src={HERO_CATALOG[hero].image}
                            alt={HERO_CATALOG[hero].nameKo}
                            width={18}
                            height={18}
                            className="h-4.5 w-4.5 rounded-full object-cover"
                          />
                          <span>{HERO_CATALOG[hero].nameKo}</span>
                          <span aria-hidden="true" className="text-cyan-300">×</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 영웅 빠른 검색 피커 (모바일 높이 제한) */}
              <div className="space-y-2">
                <input
                  type="search"
                  value={pickerQuery}
                  onChange={(event) => setPickerQuery(event.target.value)}
                  placeholder={`${activeSide === "enemy" ? "상대" : "아군"} 영웅 검색 (예: 디아블로, 발라)`}
                  aria-label="조합에 추가할 영웅 검색"
                  className="min-h-10 w-full rounded-lg border border-white/15 bg-[#0a0a12] px-3 text-xs text-white placeholder:text-gray-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                />
                <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto pr-1 sm:max-h-none">
                  {pickerCandidates.map((item) => {
                    const disabled = pickedSet.has(item.hero);
                    return (
                      <button
                        key={item.hero}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleAddHero(item.hero)}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-xs text-gray-200 transition hover:border-cyan-400/50 hover:bg-white/10 disabled:opacity-35"
                      >
                        <Image
                          src={item.image}
                          alt={item.nameKo}
                          width={18}
                          height={18}
                          className="h-4.5 w-4.5 rounded-full object-cover"
                        />
                        <span>{item.nameKo}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 추천 결과 패널 */}
            <div className="space-y-3 rounded-xl border border-white/10 bg-black/25 p-3.5">
              <div className="space-y-2 sm:flex sm:items-center sm:justify-between sm:space-y-0">
                <h4 className="text-sm font-bold text-white">추천 픽 TOP {recommendations.length || 8}</h4>
                <div className="flex gap-1 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
                  {ROLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={simRoleFilter === opt.value}
                      onClick={() => setSimRoleFilter(opt.value)}
                      className={`min-h-8 shrink-0 whitespace-nowrap rounded-md border px-2 text-[11px] font-semibold transition-colors ${
                        simRoleFilter === opt.value
                          ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                          : "border-white/10 bg-white/4 text-gray-400 hover:text-white"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {!hasSimCriteria ? (
                <div className="flex min-h-40 items-center justify-center rounded-lg border border-dashed border-white/15 p-5 text-center text-xs leading-relaxed text-gray-400">
                  전장이나 상대/아군 영웅을 1명 이상 고르면
                  <br />
                  내전 데이터 기준 최적의 대응 픽과 장인 선수를 추천합니다.
                </div>
              ) : recommendations.length === 0 ? (
                <div className="flex min-h-40 items-center justify-center rounded-lg border border-dashed border-white/15 p-5 text-center text-xs leading-relaxed text-gray-400">
                  선택한 조건과 맞물리는 3판 이상 내전 표본이 부족합니다. 역할 필터를 전체로 넓혀보세요.
                </div>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {recommendations.map((rec, idx) => {
                    const hero = rec.heroSummary;
                    const entry = HERO_CATALOG[hero.hero];
                    return (
                      <article
                        key={hero.hero}
                        className="flex flex-col gap-2 rounded-xl border border-white/10 bg-white/4 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="text-xs font-bold tabular-nums text-gray-400">#{idx + 1}</span>
                            <Image
                              src={entry.image}
                              alt={entry.nameKo}
                              width={32}
                              height={32}
                              className="h-8 w-8 shrink-0 rounded-full border border-white/20 object-cover"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-white">{entry.nameKo}</p>
                              <p className="text-[11px] tabular-nums text-gray-400">
                                {ROLE_SHORT_LABEL[entry.role]} · 기본 {formatNumber(hero.baseWinRate)}% ({hero.totalGames}판)
                              </p>
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                              rec.score >= 0
                                ? "border-cyan-400/35 bg-cyan-500/15 text-cyan-200"
                                : "border-rose-400/35 bg-rose-500/15 text-rose-200"
                            }`}
                          >
                            {rec.score >= 0 ? `+${rec.score}` : rec.score}점
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {rec.reasons.slice(0, 3).map((reason) => (
                            <span
                              key={`${reason.kind}-${reason.label}`}
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium tabular-nums ${
                                reason.positive
                                  ? "bg-emerald-500/15 text-emerald-200"
                                  : "bg-rose-500/15 text-rose-200"
                              }`}
                            >
                              {reason.label} {reason.valueText}
                            </span>
                          ))}
                        </div>

                        {hero.masters.length > 0 && (
                          <div className="mt-auto flex flex-wrap items-center gap-1 border-t border-white/8 pt-2 text-[11px] text-gray-400">
                            <span>장인</span>
                            {hero.masters.slice(0, 2).map((master) => (
                              <button
                                key={master.playerId}
                                type="button"
                                disabled={!onSelectPlayer}
                                onClick={() => onSelectPlayer?.(master.playerId)}
                                className="rounded bg-white/8 px-1.5 py-0.5 text-[10px] font-semibold text-gray-200 hover:bg-cyan-500/20 hover:text-cyan-100 disabled:cursor-default"
                              >
                                {master.playerNickname} {master.winRate}%
                              </button>
                            ))}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 2. 영웅별 상성 도감 */}
      {subTab === "catalog" && (
        <section className="space-y-4">
          <div className="rounded-[14px] border border-white/10 bg-white/3 p-3.5 sm:p-4 space-y-3.5">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-bold text-white">영웅별 상성 도감</h3>
                <p className="mt-0.5 text-xs text-gray-400">
                  카운터 당하는 상대와 반대로 잘 잡는 상대를 양방향으로 확인합니다.
                </p>
              </div>
              <div
                className="grid w-full grid-cols-2 rounded-xl border border-white/10 bg-black/30 p-1 sm:inline-flex sm:w-auto"
                role="group"
                aria-label="상성 방향"
              >
                <button
                  type="button"
                  aria-pressed={catalogDirection === "counters"}
                  onClick={() => setCatalogDirection("counters")}
                  className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition-colors ${
                    catalogDirection === "counters" ? "bg-rose-500 text-white" : "text-gray-300 hover:text-white"
                  }`}
                >
                  카운터 당하는 상대
                </button>
                <button
                  type="button"
                  aria-pressed={catalogDirection === "strongAgainst"}
                  onClick={() => setCatalogDirection("strongAgainst")}
                  className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition-colors ${
                    catalogDirection === "strongAgainst" ? "bg-emerald-500 text-black" : "text-gray-300 hover:text-white"
                  }`}
                >
                  잘 잡는 상대 (우세)
                </button>
              </div>
            </div>

            <div className="grid gap-2 border-t border-white/10 pt-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="search"
                value={catalogQuery}
                onChange={(event) => setCatalogQuery(event.target.value)}
                placeholder="영웅 검색 (예: 겐지, 리밍)"
                aria-label="도감 영웅 검색"
                className="min-h-10 w-full rounded-lg border border-white/15 bg-[#0a0a12] px-3 text-xs text-white placeholder:text-gray-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
              />

              <div className="grid grid-cols-2 gap-2 sm:contents">
                <select
                  aria-label="도감 포지션 필터"
                  value={catalogRole}
                  onChange={(event) => setCatalogRole(event.target.value as HeroRole | "ALL")}
                  className="min-h-10 w-full rounded-lg border border-white/15 bg-[#0a0a12] px-2.5 text-xs font-medium text-white sm:px-3"
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      포지션: {opt.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="도감 정렬"
                  value={catalogSort}
                  onChange={(event) => setCatalogSort(event.target.value as CatalogSort)}
                  className="min-h-10 w-full rounded-lg border border-white/15 bg-[#0a0a12] px-2.5 text-xs font-medium text-white sm:px-3"
                >
                  <option value="games">많이 픽된 순</option>
                  <option value="winRate">기본 승률 순</option>
                  <option value="impact">상성 격차 큰 순</option>
                </select>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {MIN_GAME_PRESETS.map((count) => (
                  <button
                    key={count}
                    type="button"
                    aria-pressed={minGames === count}
                    onClick={() => setMinGames(count)}
                    className={`min-h-10 rounded-lg border px-2 text-xs font-semibold tabular-nums transition-colors ${
                      minGames === count
                        ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                        : "border-white/10 bg-white/4 text-gray-300 hover:bg-white/10"
                    }`}
                  >
                    {count}+
                  </button>
                ))}
              </div>
            </div>
          </div>

          {catalogRows.length === 0 ? (
            <div className="rounded-[14px] border border-white/10 bg-white/3 py-12 text-center text-sm text-gray-400">
              조건에 맞는 영웅 상성 데이터가 없습니다.
            </div>
          ) : (
            <div className="space-y-3">
              {catalogRows.map((hero) => {
                const heroEntry = HERO_CATALOG[hero.hero];
                const list = catalogDirection === "counters" ? hero.counters : hero.strongAgainst;
                const isCounterView = catalogDirection === "counters";

                return (
                  <article
                    key={hero.hero}
                    className="rounded-[14px] border border-white/10 bg-white/3 p-3.5 sm:p-4 space-y-3"
                  >
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3">
                        <Image
                          src={heroEntry.image}
                          alt={heroEntry.nameKo}
                          width={38}
                          height={38}
                          className="h-9.5 w-9.5 shrink-0 rounded-full border border-white/20 object-cover"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-white">{heroEntry.nameKo}</span>
                            <span className="rounded bg-white/8 px-1.5 py-0.5 text-[10px] font-medium text-gray-300">
                              {ROLE_SHORT_LABEL[heroEntry.role]}
                            </span>
                            <span
                              className={`text-sm font-bold tabular-nums ${
                                hero.baseWinRate >= 50 ? "text-emerald-300" : "text-rose-300"
                              }`}
                            >
                              기본 {formatNumber(hero.baseWinRate)}%
                            </span>
                          </div>
                          <p className="text-xs tabular-nums text-gray-400">
                            {hero.totalGames}판 ({hero.wins}승 {hero.losses}패) · 밴 {hero.banCount}회
                          </p>
                        </div>
                      </div>

                      {hero.masters.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-gray-400">
                          <span>장인</span>
                          {hero.masters.map((master) => (
                            <button
                              key={master.playerId}
                              type="button"
                              disabled={!onSelectPlayer}
                              onClick={() => onSelectPlayer?.(master.playerId)}
                              className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-gray-200 hover:border-cyan-400/50 hover:text-cyan-200 disabled:cursor-default"
                            >
                              {master.playerNickname} {master.winRate}%
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {list.map((item) => {
                        const opponentEntry = HERO_CATALOG[item.opponentHero];
                        const delta = isCounterView ? -item.dropPercentPoint : Math.abs(item.dropPercentPoint);
                        return (
                          <div
                            key={`${hero.hero}-${item.opponentHero}`}
                            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                              isCounterView
                                ? "border-rose-400/25 bg-rose-500/8"
                                : "border-emerald-400/25 bg-emerald-500/8"
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <Image
                                src={opponentEntry.image}
                                alt={opponentEntry.nameKo}
                                width={30}
                                height={30}
                                className="h-7.5 w-7.5 shrink-0 rounded-full border border-white/20 object-cover"
                              />
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-white">{opponentEntry.nameKo}</p>
                                <p className="text-[11px] tabular-nums text-gray-300">
                                  {item.wins}승 {item.losses}패 ({item.games}판)
                                </p>
                              </div>
                            </div>
                            <div className="shrink-0 text-right tabular-nums">
                              <p
                                className={`text-sm font-bold ${
                                  isCounterView ? "text-rose-200" : "text-emerald-200"
                                }`}
                              >
                                {delta >= 0 ? `+${formatNumber(delta)}` : formatNumber(delta)}%p
                              </p>
                              <p className="text-[11px] text-gray-400">승률 {formatNumber(item.winRate)}%</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
