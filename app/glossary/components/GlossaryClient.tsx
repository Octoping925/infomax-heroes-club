"use client";

import { BookOpen, ChevronDown, RotateCcw, Search, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { type ChangeEvent, type ReactElement, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HOTS_TIP_ENTRIES, type HotsTipEntry } from "@/app/api/hots-tip/tips";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";
import {
  GLOSSARY_COMPARISONS,
  GLOSSARY_ENTRIES,
  GLOSSARY_ENTRY_BY_ID,
  GLOSSARY_PHASE_DESCRIPTIONS,
  GLOSSARY_PHASES,
  GLOSSARY_TAGS,
  type GlossaryComparison,
  type GlossaryTag,
} from "../glossary-data";
import { type GlossarySearchResult, type GlossarySortMode, searchAndSortGlossary } from "../glossary-search";
import { ComparisonPanel } from "./ComparisonPanel";
import { GlossaryCard } from "./GlossaryCard";
import { TipsPanel } from "./TipsPanel";

const ALL_TAG = "전체";
type TagFilter = GlossaryTag | typeof ALL_TAG;
type MainTab = "dictionary" | "comparisons" | "tips";

const QUICK_SEARCH_CHIPS = [
  { label: "ㅈㄱㅈ (초성)", query: "ㅈㄱㅈ" },
  { label: "라닦", query: "라닦" },
  { label: "특성차", query: "특성차" },
  { label: "롤: 존야", query: "존야" },
  { label: "롤: 와드", query: "와드" },
  { label: "롤: 억제기", query: "억제기" },
] as const;

const SORT_OPTIONS: ReadonlyArray<{ readonly value: GlossarySortMode; readonly label: string }> = [
  { value: "priority", label: "필수순" },
  { value: "phase", label: "경기 흐름별" },
  { value: "ko", label: "가나다순" },
];

const ESSENTIAL_ENTRIES = GLOSSARY_ENTRIES.filter((entry) => entry.level === "essential");
const LOL_TRAP_COUNT = GLOSSARY_ENTRIES.filter((entry) => Boolean(entry.lolTrap)).length;

const TIPS_BY_GLOSSARY_ID: ReadonlyMap<string, readonly HotsTipEntry[]> = (() => {
  const map = new Map<string, HotsTipEntry[]>();
  for (const tip of HOTS_TIP_ENTRIES) {
    for (const glossaryId of tip.glossaryIds) {
      const list = map.get(glossaryId);
      if (list) {
        list.push(tip);
      } else {
        map.set(glossaryId, [tip]);
      }
    }
  }
  return map;
})();

const COMPARISONS_BY_GLOSSARY_ID: ReadonlyMap<string, readonly GlossaryComparison[]> = (() => {
  const map = new Map<string, GlossaryComparison[]>();
  for (const comparison of GLOSSARY_COMPARISONS) {
    for (const entryId of comparison.relatedEntryIds) {
      const list = map.get(entryId);
      if (list) {
        list.push(comparison);
      } else {
        map.set(entryId, [comparison]);
      }
    }
  }
  return map;
})();

const COMPARISON_IDS = new Set(GLOSSARY_COMPARISONS.map((item) => item.id));

export default function GlossaryClient(): ReactElement {
  const [activeTab, setActiveTab] = useState<MainTab>("dictionary");
  const [query, setQuery] = useState<string>("");
  const [tag, setTag] = useState<TagFilter>(ALL_TAG);
  const [essentialOnly, setEssentialOnly] = useState<boolean>(false);
  const [lolTrapOnly, setLolTrapOnly] = useState<boolean>(false);
  const [sortMode, setSortMode] = useState<GlossarySortMode>("priority");
  const [cheatSheetOpen, setCheatSheetOpen] = useState<boolean>(false);
  const [highlightedTermId, setHighlightedTermId] = useState<string | null>(null);
  const [highlightedComparisonId, setHighlightedComparisonId] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const scheduleScrollAndHighlight = useCallback((elementId: string, kind: "term" | "comparison", targetId: string) => {
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    if (kind === "term") {
      setHighlightedComparisonId(null);
      setHighlightedTermId(targetId);
    } else {
      setHighlightedTermId(null);
      setHighlightedComparisonId(targetId);
    }

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const element = document.getElementById(elementId);
        element?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });

    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedTermId(null);
      setHighlightedComparisonId(null);
    }, 2600);
  }, []);

  const handleSelectTerm = useCallback(
    (entryId: string) => {
      if (!GLOSSARY_ENTRY_BY_ID.has(entryId)) {
        return;
      }
      setActiveTab("dictionary");
      setQuery("");
      setTag(ALL_TAG);
      setEssentialOnly(false);
      setLolTrapOnly(false);

      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", `#${entryId}`);
      }
      scheduleScrollAndHighlight(entryId, "term", entryId);
    },
    [scheduleScrollAndHighlight],
  );

  const handleSelectComparison = useCallback(
    (comparisonId: string) => {
      if (!COMPARISON_IDS.has(comparisonId)) {
        return;
      }
      setActiveTab("comparisons");
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", `#vs-${comparisonId}`);
      }
      scheduleScrollAndHighlight(`vs-${comparisonId}`, "comparison", comparisonId);
    },
    [scheduleScrollAndHighlight],
  );

  // 초기 URL 쿼리(?q=, ?tab=)와 해시(#entryId, #vs-comparisonId) 동기화
  useEffect(() => {
    const syncFromLocation = () => {
      const params = new URLSearchParams(window.location.search);
      const initialQuery = params.get("q");
      const initialTab = params.get("tab");
      const rawHash = decodeURIComponent(window.location.hash.replace(/^#/, ""));

      if (initialQuery) {
        setQuery(initialQuery);
        setActiveTab("dictionary");
      }

      if (rawHash.startsWith("vs-")) {
        const comparisonId = rawHash.slice(3);
        if (COMPARISON_IDS.has(comparisonId)) {
          setActiveTab("comparisons");
          scheduleScrollAndHighlight(rawHash, "comparison", comparisonId);
          return;
        }
      }

      if (rawHash && GLOSSARY_ENTRY_BY_ID.has(rawHash)) {
        setActiveTab("dictionary");
        setQuery("");
        setTag(ALL_TAG);
        setEssentialOnly(false);
        setLolTrapOnly(false);
        scheduleScrollAndHighlight(rawHash, "term", rawHash);
        return;
      }

      if (initialTab === "vs" || initialTab === "comparisons") {
        setActiveTab("comparisons");
      } else if (initialTab === "tips") {
        setActiveTab("tips");
      }
    };

    syncFromLocation();
    window.addEventListener("hashchange", syncFromLocation);
    return () => {
      window.removeEventListener("hashchange", syncFromLocation);
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, [scheduleScrollAndHighlight]);

  // 데스크톱에서 '/' 키로 검색창 포커스, 'Escape'로 검색어 초기화
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable === true;

      if (event.key === "/" && !isEditing && activeTab === "dictionary") {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key === "Escape" && target === searchInputRef.current && query) {
        setQuery("");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeTab, query]);

  const filteredResults = useMemo<GlossarySearchResult[]>(() => {
    const narrowed = GLOSSARY_ENTRIES.filter((entry) => {
      if (tag !== ALL_TAG && !entry.tags.includes(tag)) {
        return false;
      }
      if (essentialOnly && entry.level !== "essential") {
        return false;
      }
      if (lolTrapOnly && !entry.lolTrap) {
        return false;
      }
      return true;
    });

    return searchAndSortGlossary(narrowed, query, sortMode);
  }, [tag, essentialOnly, lolTrapOnly, query, sortMode]);

  const groupedByPhase = useMemo(() => {
    if (sortMode !== "phase") {
      return null;
    }
    return GLOSSARY_PHASES.map((phase) => ({
      phase,
      description: GLOSSARY_PHASE_DESCRIPTIONS[phase],
      items: filteredResults.filter((result) => result.entry.phase === phase),
    })).filter((group) => group.items.length > 0);
  }, [filteredResults, sortMode]);

  const hasActiveFilters = Boolean(query.trim()) || tag !== ALL_TAG || essentialOnly || lolTrapOnly;

  const handleResetFilters = (): void => {
    setQuery("");
    setTag(ALL_TAG);
    setEssentialOnly(false);
    setLolTrapOnly(false);
  };

  const handleQueryChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setQuery(event.target.value);
  };

  const renderCard = (result: GlossarySearchResult): ReactElement => {
    const { entry, matchReason, matchedLabel } = result;
    return (
      <GlossaryCard
        key={entry.id}
        entry={entry}
        query={query}
        matchReason={matchReason}
        matchedLabel={matchedLabel}
        isHighlighted={highlightedTermId === entry.id}
        linkedTips={TIPS_BY_GLOSSARY_ID.get(entry.id) ?? []}
        linkedComparisons={COMPARISONS_BY_GLOSSARY_ID.get(entry.id) ?? []}
        onSelectTerm={handleSelectTerm}
        onSelectComparison={handleSelectComparison}
      />
    );
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-9">
      <header className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div className="space-y-2">
          <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">히오스 내전 단어장</h2>
          <p className="text-base text-gray-300">
            점심 내전 보이스 콜, 롤과 다른 개념, 헷갈리는 판정과 실전 팁 {HOTS_TIP_ENTRIES.length}선을 한곳에서 바로
            찾아보세요.
          </p>
        </div>

        <Link href="/guide" className={buttonVariants({ variant: "outline", size: "lg" })}>
          <BookOpen className="size-4" />
          <span>롤 유저 입문 가이드</span>
        </Link>
      </header>

      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as MainTab)} className="space-y-6">
        <TabsList variant="line" aria-label="단어장 섹션">
          <TabsTrigger value="dictionary" className="text-base">
            용어 사전 <span className="ml-1.5 text-sm text-gray-400 tabular-nums">{GLOSSARY_ENTRIES.length}</span>
          </TabsTrigger>
          <TabsTrigger value="comparisons" className="text-base">
            헷갈리는 판정 VS{" "}
            <span className="ml-1.5 text-sm text-gray-400 tabular-nums">{GLOSSARY_COMPARISONS.length}</span>
          </TabsTrigger>
          <TabsTrigger value="tips" className="text-base">
            실전 팁 {HOTS_TIP_ENTRIES.length}선{" "}
            <span className="ml-1.5 text-sm text-gray-400 tabular-nums">{HOTS_TIP_ENTRIES.length}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="dictionary" className="space-y-6">
          {/* 첫 내전 필수 12선 빠른 치트시트 */}
          <Card render={<section aria-label="첫 내전 필수 12선" />} className="p-5 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white">첫 내전 필수 12선 치트시트</h3>
                <p className="text-sm text-gray-300">
                  로딩 중 30초만 훑고 들어가도 보이스 콜이 들립니다. 누르면 해당 설명으로 바로 이동합니다.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCheatSheetOpen((prev) => !prev)}
                aria-expanded={cheatSheetOpen}
                className="text-sm"
              >
                <span>{cheatSheetOpen ? "간단히 보기" : "1줄 요약표 펼치기"}</span>
                <ChevronDown className={`size-4 transition-transform ${cheatSheetOpen ? "rotate-180" : ""}`} />
              </Button>
            </div>

            {!cheatSheetOpen ? (
              <div className="mt-3.5 flex flex-wrap gap-2">
                {ESSENTIAL_ENTRIES.map((entry, index) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleSelectTerm(entry.id)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm font-medium text-gray-100 transition-colors hover:border-cyan-400/60 hover:bg-cyan-500/15 hover:text-cyan-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                  >
                    <span className="text-xs font-semibold text-cyan-400 tabular-nums">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span>{entry.term.split(" (")[0]}</span>
                  </button>
                ))}
              </div>
            ) : (
              <ol className="mt-4 divide-y divide-white/6 border-t border-white/10">
                {ESSENTIAL_ENTRIES.map((entry, index) => (
                  <li key={entry.id} className="grid gap-1.5 py-3 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-4">
                    <button
                      type="button"
                      onClick={() => handleSelectTerm(entry.id)}
                      className="flex cursor-pointer items-baseline gap-2 text-left text-sm font-bold text-cyan-200 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                    >
                      <span className="text-xs font-semibold text-gray-500 tabular-nums">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span>{entry.term}</span>
                    </button>
                    <p className="text-sm leading-relaxed text-gray-200">{entry.description}</p>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          {/* 검색 · 필터 · 정렬 바 */}
          <Card className="space-y-4 p-5 sm:p-6">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="relative flex-1">
                <label className="sr-only" htmlFor="glossary-search">
                  용어 검색 (한글, 초성, 롤 용어 지원)
                </label>
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-gray-400" />
                <Input
                  ref={searchInputRef}
                  id="glossary-search"
                  value={query}
                  onChange={handleQueryChange}
                  placeholder="예) 로테, 소크, 오브, 필, ㅈㄱㅈ, 존야…"
                  className="pr-16 pl-10 text-base"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="검색어 지우기"
                    className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded p-1 text-gray-400 hover:text-white"
                  >
                    <X className="size-4" />
                  </button>
                ) : (
                  <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-xs text-gray-400 sm:inline-block">
                    /
                  </kbd>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 md:justify-end">
                <div
                  role="group"
                  aria-label="정렬 방식"
                  className="inline-flex rounded-xl border border-border bg-white/5 p-1"
                >
                  {SORT_OPTIONS.map((option) => (
                    <Toggle
                      key={option.value}
                      variant="segment"
                      size="sm"
                      className="text-sm"
                      pressed={sortMode === option.value}
                      onPressedChange={() => setSortMode(option.value)}
                    >
                      {option.label}
                    </Toggle>
                  ))}
                </div>

                <div className="text-sm text-gray-300 tabular-nums">
                  <span className="font-semibold text-white">{filteredResults.length}</span> / {GLOSSARY_ENTRIES.length}
                  개
                </div>
              </div>
            </div>

            {/* 추천 빠른 검색 + 핵심 필터 */}
            <div className="flex flex-wrap items-center gap-2 border-t border-white/6 pt-3.5">
              <Toggle
                variant="chip"
                size="sm"
                className="text-sm"
                pressed={essentialOnly}
                onPressedChange={(pressed) => setEssentialOnly(pressed)}
              >
                첫 내전 필수 12선만
              </Toggle>
              <Toggle
                variant="chip"
                size="sm"
                className="text-sm"
                pressed={lolTrapOnly}
                onPressedChange={(pressed) => setLolTrapOnly(pressed)}
              >
                <TriangleAlert className="size-3.5 text-amber-300" />
                <span>롤과 다른 점 ({LOL_TRAP_COUNT})</span>
              </Toggle>

              <span className="hidden h-4 w-px bg-white/10 sm:inline-block" aria-hidden="true" />

              {QUICK_SEARCH_CHIPS.map((chip) => (
                <button
                  key={chip.query}
                  type="button"
                  onClick={() => setQuery(chip.query)}
                  className="cursor-pointer rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-sm text-gray-300 transition-colors hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                >
                  {chip.label}
                </button>
              ))}

              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                  className="ml-auto text-sm"
                >
                  <RotateCcw className="size-3.5" />
                  <span>필터 초기화</span>
                </Button>
              )}
            </div>

            {/* 태그 필터 */}
            <div className="scrollbar-hide -mx-1 flex gap-2 overflow-x-auto px-1">
              <Toggle
                onPressedChange={() => setTag(ALL_TAG)}
                variant="chip"
                size="sm"
                className="text-sm"
                pressed={tag === ALL_TAG}
              >
                전체
              </Toggle>
              {GLOSSARY_TAGS.map((item) => (
                <Toggle
                  key={item}
                  onPressedChange={() => setTag(item)}
                  variant="chip"
                  size="sm"
                  className="text-sm"
                  pressed={tag === item}
                >
                  {item}
                </Toggle>
              ))}
            </div>
          </Card>

          {/* 결과 목록 */}
          {filteredResults.length === 0 ? (
            <Card className="space-y-3 p-10 text-center">
              <p className="text-base font-medium text-gray-200">
                {query ? `‘${query}’에 맞는 용어를 찾지 못했어요.` : "조건에 맞는 용어가 없어요."}
              </p>
              <p className="text-sm text-gray-400">
                초성(예: ㅈㄱㅈ, ㄹㄷ)이나 롤 용어(예: 존야, 와드, 억제기)로 검색하거나 필터를 초기화해 보세요.
              </p>
              <div>
                <Button type="button" variant="outline" size="default" onClick={handleResetFilters}>
                  <RotateCcw className="size-4" />
                  <span>전체 용어 다시 보기</span>
                </Button>
              </div>
            </Card>
          ) : groupedByPhase ? (
            <div className="space-y-9">
              {groupedByPhase.map((group) => (
                <section key={group.phase} className="space-y-3.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-2.5">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <h3 className="text-xl font-bold text-white">{group.phase}</h3>
                      <span className="text-sm text-gray-300">{group.description}</span>
                    </div>
                    <span className="text-sm text-gray-400 tabular-nums">{group.items.length}개</span>
                  </div>
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">{group.items.map(renderCard)}</div>
                </section>
              ))}
            </div>
          ) : (
            <section className="grid grid-cols-1 gap-5 md:grid-cols-2">{filteredResults.map(renderCard)}</section>
          )}
        </TabsContent>

        <TabsContent value="comparisons">
          <ComparisonPanel highlightedComparisonId={highlightedComparisonId} onSelectTerm={handleSelectTerm} />
        </TabsContent>

        <TabsContent value="tips">
          <TipsPanel onSelectTerm={handleSelectTerm} />
        </TabsContent>
      </Tabs>
    </main>
  );
}
