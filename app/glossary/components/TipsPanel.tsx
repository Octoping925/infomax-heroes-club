"use client";

import { Search, X } from "lucide-react";
import Image from "next/image";
import { type ReactElement, useMemo, useState } from "react";
import { HOTS_TIP_CATEGORIES, HOTS_TIP_ENTRIES, type HotsTipCategory } from "@/app/api/hots-tip/tips";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Toggle } from "@/components/ui/toggle";
import { HERO_CATALOG } from "@/domain/hots/constants/hero-catalog";
import { MAP_CATALOG } from "@/domain/hots/constants/maps";
import { GLOSSARY_ENTRY_BY_ID } from "../glossary-data";
import { matchesTipEntry, splitHighlightSegments } from "../glossary-search";

interface TipsPanelProps {
  readonly onSelectTerm: (entryId: string) => void;
}

const ALL_CATEGORY = "전체";
type TipCategoryFilter = HotsTipCategory | typeof ALL_CATEGORY;

function HighlightedTipText({ text, query }: { readonly text: string; readonly query: string }): ReactElement {
  const segments = splitHighlightSegments(text, query);
  let cursor = 0;
  return (
    <>
      {segments.map((segment) => {
        const key = `${cursor}-${segment.highlighted ? "h" : "p"}`;
        cursor += segment.text.length;
        return segment.highlighted ? (
          <mark key={key} className="rounded-sm bg-cyan-400/25 px-0.5 text-cyan-100">
            {segment.text}
          </mark>
        ) : (
          <span key={key}>{segment.text}</span>
        );
      })}
    </>
  );
}

export function TipsPanel({ onSelectTerm }: TipsPanelProps): ReactElement {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<TipCategoryFilter>(ALL_CATEGORY);

  const filteredTips = useMemo(() => {
    return HOTS_TIP_ENTRIES.filter((tip) => {
      if (category !== ALL_CATEGORY && tip.category !== category) {
        return false;
      }
      return matchesTipEntry(tip, query);
    });
  }, [category, query]);

  return (
    <section className="space-y-5">
      <div className="space-y-1.5">
        <h3 className="text-xl font-bold text-white">히오스 실전 팁 {HOTS_TIP_ENTRIES.length}선</h3>
        <p className="text-sm text-gray-300">
          평일 오전 두레이 봇이 보내는 실전 팁 전체 모음입니다. 영웅명·전장명·초성으로도 바로 찾을 수 있습니다.
        </p>
      </div>

      <Card className="space-y-3.5 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <label className="sr-only" htmlFor="tips-search">
              실전 팁 검색
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-gray-400" />
            <Input
              id="tips-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="예) 타이커스, 볼스카야, 무적, 투석기, ㅂㅇㄹ…"
              className="pr-10 pl-10 text-base"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="팁 검색어 지우기"
                className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded p-1 text-gray-400 hover:text-white"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
          <div className="shrink-0 text-sm text-gray-300 tabular-nums">
            <span className="font-semibold text-white">{filteredTips.length}</span> / {HOTS_TIP_ENTRIES.length}개 표시
          </div>
        </div>

        <div className="scrollbar-hide -mx-1 flex gap-2 overflow-x-auto px-1">
          <Toggle
            variant="chip"
            size="sm"
            className="text-sm"
            pressed={category === ALL_CATEGORY}
            onPressedChange={() => setCategory(ALL_CATEGORY)}
          >
            전체 ({HOTS_TIP_ENTRIES.length})
          </Toggle>
          {HOTS_TIP_CATEGORIES.map((item) => {
            const count = HOTS_TIP_ENTRIES.filter((tip) => tip.category === item).length;
            return (
              <Toggle
                key={item}
                variant="chip"
                size="sm"
                className="text-sm"
                pressed={category === item}
                onPressedChange={() => setCategory(item)}
              >
                {item} ({count})
              </Toggle>
            );
          })}
        </div>
      </Card>

      {filteredTips.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-base font-medium text-gray-200">조건에 맞는 실전 팁이 없어요.</p>
          <p className="mt-1.5 text-sm text-gray-400">다른 영웅명이나 키워드로 검색해 보세요.</p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ol className="divide-y divide-white/6">
            {filteredTips.map((tip, index) => (
              <li key={tip.id} className="space-y-3 px-5 py-4 transition-colors hover:bg-white/[0.03] sm:px-6">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-gray-500 tabular-nums">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <Badge className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-xs font-medium text-gray-300">
                      {tip.category}
                    </Badge>
                  </div>
                  <p className="text-base leading-relaxed text-gray-100">
                    <HighlightedTipText text={tip.text} query={query} />
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {tip.heroes?.map((hero) => {
                    const meta = HERO_CATALOG[hero];
                    return (
                      <span
                        key={hero}
                        className="inline-flex items-center gap-1.5 rounded-md bg-white/[0.05] py-0.5 pr-2.5 pl-1 text-sm text-gray-200"
                      >
                        <Image
                          src={meta.image}
                          alt={meta.nameKo}
                          width={22}
                          height={22}
                          className="size-[22px] rounded-[4px] object-cover"
                        />
                        <span>{meta.nameKo}</span>
                      </span>
                    );
                  })}

                  {tip.maps?.map((map) => {
                    const meta = MAP_CATALOG[map];
                    return (
                      <span
                        key={map}
                        className="inline-flex items-center gap-1.5 rounded-md bg-white/[0.05] py-0.5 pr-2.5 pl-1 text-sm text-gray-200"
                      >
                        <Image
                          src={meta.localImage}
                          alt={meta.nameKo}
                          width={28}
                          height={18}
                          className="h-[18px] w-7 rounded-[4px] object-cover"
                        />
                        <span>{meta.nameKo}</span>
                      </span>
                    );
                  })}

                  {tip.glossaryIds.map((entryId) => {
                    const entry = GLOSSARY_ENTRY_BY_ID.get(entryId);
                    if (!entry) {
                      return null;
                    }
                    return (
                      <button
                        key={entryId}
                        type="button"
                        onClick={() => onSelectTerm(entryId)}
                        className="cursor-pointer rounded-full border border-cyan-400/25 bg-cyan-500/[0.08] px-3 py-0.5 text-xs font-medium text-cyan-200 transition-colors hover:border-cyan-400/60 hover:bg-cyan-500/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                      >
                        # {entry.term.split(" (")[0]}
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ol>
        </Card>
      )}
    </section>
  );
}
