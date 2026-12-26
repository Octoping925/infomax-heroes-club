"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { HERO_CATALOG } from "@/domain/hots/constants";
import type { GameMap, Hero } from "@/domain/hots/models";
import type { HeroMetaAudience } from "@/domain/hots/service/hero-meta/hero-meta-filters";
import type { HeroMapRow } from "./rank-hero-maps";
import { selectHoneyPicks } from "./select-honey-picks";
import { selectVisibleRows, type VisibleRowsSelection } from "./select-visible-rows";
import { HeroDetailTab } from "./components/HeroDetailTab";
import { HeroTierTab } from "./components/HeroTierTab";
import {
  parsePageResult,
  parseTalentBuildsResult,
  type PageResult,
  type TalentBuildsPageResult,
} from "./components/tier-shared";
import { type TierTab, useTierTabState } from "./tier-hash";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export { parsePageResult };

const TABS = [
  { id: "tier", label: "영웅 티어" },
  { id: "hero", label: "영웅 상세" },
] as const satisfies ReadonlyArray<{ readonly id: TierTab; readonly label: string }>;

interface TierPageClientProps {
  readonly initialTab?: TierTab;
  readonly initialHero?: Hero | "";
}

export function TierPageClient({ initialTab = "tier", initialHero = "" }: TierPageClientProps) {
  const { activeTab, selectedHero, setActiveTab, selectHero } = useTierTabState(initialTab, initialHero);
  const [audience, setAudience] = useState<HeroMetaAudience>("all");
  const [selectedMap, setSelectedMap] = useState<"ALL" | GameMap>("ALL");
  const [selection, setSelection] = useState<VisibleRowsSelection>({ role: "ALL", search: "", sort: "tier" });
  const [tierCache, setTierCache] = useState<Record<string, PageResult>>({});
  const [heroMapCache, setHeroMapCache] = useState<Record<string, PageResult<HeroMapRow>>>({});
  const [heroTalentCache, setHeroTalentCache] = useState<Record<string, TalentBuildsPageResult>>({});
  const [availableMapsByAudience, setAvailableMapsByAudience] = useState<
    Partial<Record<HeroMetaAudience, ReadonlyArray<{ readonly id: GameMap; readonly name: string }>>>
  >({});

  const tabListRef = useRef<HTMLDivElement | null>(null);

  const tierKey = `${audience}:${selectedMap}`;
  const currentTierResult = tierCache[tierKey] ?? null;
  const hasValidTierResult = currentTierResult !== null && currentTierResult.status !== "error";

  useEffect(() => {
    if (hasValidTierResult) return;
    const controller = new AbortController();

    async function loadSnapshot() {
      try {
        const mapQuery = selectedMap === "ALL" ? "" : `&map=${encodeURIComponent(selectedMap)}`;
        const response = await fetch(`/api/tier/heroes?audience=${audience}${mapQuery}`, { signal: controller.signal });
        const body = await response.json();
        const next = parsePageResult(response.status, body);
        if (!controller.signal.aborted) {
          setTierCache((prev) => ({ ...prev, [tierKey]: next }));
          if (next.maps) {
            setAvailableMapsByAudience((prev) => ({ ...prev, [audience]: next.maps }));
          }
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setTierCache((prev) => ({
            ...prev,
            [tierKey]: {
              status: "error",
              rows: [],
              updatedAt: null,
              patch: null,
              error: error instanceof Error ? error.message : "티어 정보를 불러오지 못했습니다.",
            },
          }));
        }
      }
    }
    void loadSnapshot();
    return () => controller.abort();
  }, [audience, selectedMap, tierKey, hasValidTierResult]);

  const heroMapKey = selectedHero ? `${audience}:${selectedHero}` : null;
  const currentHeroMapResult = heroMapKey ? (heroMapCache[heroMapKey] ?? null) : null;
  const hasValidHeroMapResult = currentHeroMapResult !== null && currentHeroMapResult.status !== "error";

  useEffect(() => {
    if (activeTab !== "hero" || !selectedHero || !heroMapKey || hasValidHeroMapResult) return;
    const controller = new AbortController();

    async function loadHeroMaps() {
      try {
        const response = await fetch(`/api/tier/heroes?audience=${audience}&hero=${encodeURIComponent(selectedHero)}`, {
          signal: controller.signal,
        });
        const next = parsePageResult<HeroMapRow>(response.status, await response.json());
        if (!controller.signal.aborted) {
          setHeroMapCache((prev) => ({ ...prev, [heroMapKey!]: next }));
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setHeroMapCache((prev) => ({
            ...prev,
            [heroMapKey!]: {
              status: "error",
              rows: [],
              updatedAt: null,
              patch: null,
              error: error instanceof Error ? error.message : "맵 순위를 불러오지 못했습니다.",
            },
          }));
        }
      }
    }
    void loadHeroMaps();
    return () => controller.abort();
  }, [activeTab, audience, selectedHero, heroMapKey, hasValidHeroMapResult]);

  const currentHeroTalentResult = heroMapKey ? (heroTalentCache[heroMapKey] ?? null) : null;
  const hasValidHeroTalentResult = currentHeroTalentResult !== null && currentHeroTalentResult.status !== "error";

  useEffect(() => {
    if (activeTab !== "hero" || !selectedHero || !heroMapKey || hasValidHeroTalentResult) return;
    const controller = new AbortController();

    async function loadHeroTalents() {
      try {
        const response = await fetch(
          `/api/tier/heroes/talents?audience=${audience}&hero=${encodeURIComponent(selectedHero)}`,
          { signal: controller.signal },
        );
        const next = parseTalentBuildsResult(response.status, await response.json());
        if (!controller.signal.aborted) {
          setHeroTalentCache((prev) => ({ ...prev, [heroMapKey!]: next }));
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setHeroTalentCache((prev) => ({
            ...prev,
            [heroMapKey!]: {
              status: "error",
              builds: [],
              updatedAt: null,
              patch: null,
              error: error instanceof Error ? error.message : "특성 빌드 정보를 불러오지 못했습니다.",
            },
          }));
        }
      }
    }
    void loadHeroTalents();
    return () => controller.abort();
  }, [activeTab, audience, selectedHero, heroMapKey, hasValidHeroTalentResult]);

  const availableMaps = availableMapsByAudience[audience] ?? currentTierResult?.maps ?? [];
  const rows = useMemo(
    () => selectVisibleRows(currentTierResult?.rows ?? [], selection),
    [currentTierResult, selection],
  );
  const honeyPicks = useMemo(() => selectHoneyPicks(currentTierResult?.rows ?? []), [currentTierResult]);

  const overallResult = tierCache[`${audience}:ALL`] ?? null;
  const overallHeroRow = useMemo(() => {
    if (!selectedHero || !overallResult || overallResult.status !== "ready") return null;
    return overallResult.rows.find((row) => row.hero === selectedHero) ?? null;
  }, [overallResult, selectedHero]);

  function handleAudienceChange(nextAudience: HeroMetaAudience) {
    setSelectedMap("ALL");
    setAudience(nextAudience);
  }

  function handleHeroClick(hero: Hero) {
    selectHero(hero, { switchToHeroTab: true });
    const tabList = tabListRef.current;
    if (tabList && tabList.getBoundingClientRect().top < 0) {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      tabList.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    }
  }

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-8">
      <TabsList ref={tabListRef} variant="line" aria-label="영웅 메타 탭" className="scroll-mt-20">
        {TABS.map((tab) => (
          <TabsTrigger key={tab.id} value={tab.id}>
            <span>{tab.label}</span>
            {tab.id === "hero" && selectedHero && (
              <span className="ml-2 rounded-full border border-cyan-300/40 bg-cyan-300/15 px-2 py-0.5 text-xs font-medium text-cyan-100">
                {HERO_CATALOG[selectedHero].nameKo}
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>

      <TabsContent value="tier">
        <HeroTierTab
          audience={audience}
          onAudienceChange={handleAudienceChange}
          selectedMap={selectedMap}
          onMapChange={setSelectedMap}
          availableMaps={availableMaps}
          selection={selection}
          onSelectionChange={setSelection}
          result={currentTierResult}
          rows={rows}
          honeyPicks={honeyPicks}
          onHeroClick={handleHeroClick}
        />
      </TabsContent>
      <TabsContent value="hero">
        <HeroDetailTab
          audience={audience}
          onAudienceChange={handleAudienceChange}
          hero={selectedHero}
          onHeroChange={(nextHero) => selectHero(nextHero)}
          overallRow={overallHeroRow}
          heroMapResult={currentHeroMapResult}
          heroTalentResult={currentHeroTalentResult}
          onBackToTierList={() => setActiveTab("tier")}
        />
      </TabsContent>
    </Tabs>
  );
}
