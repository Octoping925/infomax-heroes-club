"use client";

import { Check, ChevronDown, Link2, Scale, Sparkles, TriangleAlert } from "lucide-react";
import Image from "next/image";
import { type ReactElement, useState } from "react";
import type { HotsTipEntry } from "@/app/api/hots-tip/tips";
import { Chip } from "@/components/Chip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { HERO_CATALOG } from "@/domain/hots/constants/hero-catalog";
import { MAP_CATALOG } from "@/domain/hots/constants/maps";
import { GLOSSARY_ENTRY_BY_ID, type GlossaryComparison, type GlossaryEntry, type GlossaryTag } from "../glossary-data";
import { formatEntryDeepLink, type MatchReason, splitHighlightSegments } from "../glossary-search";

interface GlossaryCardProps {
  readonly entry: GlossaryEntry;
  readonly query: string;
  readonly matchReason?: MatchReason;
  readonly matchedLabel?: string;
  readonly isHighlighted: boolean;
  readonly linkedTips: readonly HotsTipEntry[];
  readonly linkedComparisons: readonly GlossaryComparison[];
  readonly onSelectTerm: (entryId: string) => void;
  readonly onSelectComparison: (comparisonId: string) => void;
}

const TAG_BADGE_STYLES: Readonly<Record<GlossaryTag, string>> = {
  기본: "bg-white/5 text-gray-200 border-white/10",
  역할: "bg-purple-500/15 text-purple-200 border-purple-400/25",
  전투: "bg-rose-500/15 text-rose-200 border-rose-400/25",
  운영: "bg-cyan-500/15 text-cyan-200 border-cyan-400/25",
  맵: "bg-amber-500/15 text-amber-200 border-amber-400/25",
  캠프: "bg-emerald-500/15 text-emerald-200 border-emerald-400/25",
  오브젝트: "bg-sky-500/15 text-sky-200 border-sky-400/25",
  콜: "bg-fuchsia-500/15 text-fuchsia-200 border-fuchsia-400/25",
};

function HighlightedText({ text, query }: { readonly text: string; readonly query: string }): ReactElement {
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

export function GlossaryCard({
  entry,
  query,
  matchReason,
  matchedLabel,
  isHighlighted,
  linkedTips,
  linkedComparisons,
  onSelectTerm,
  onSelectComparison,
}: GlossaryCardProps): ReactElement {
  const [linkCopied, setLinkCopied] = useState(false);
  const [tipsExpanded, setTipsExpanded] = useState(false);

  const handleCopyLink = async (): Promise<void> => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = formatEntryDeepLink(entry.id, origin);
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      window.setTimeout(() => {
        setLinkCopied(false);
      }, 1800);
    } catch {
      // 클립보드 권한이 막힌 환경에서는 조용히 무시한다.
    }
  };

  const hasMedia = (entry.relatedHeroes?.length ?? 0) > 0 || (entry.relatedMaps?.length ?? 0) > 0;
  const relatedEntries = (entry.relatedIds ?? [])
    .map((id) => GLOSSARY_ENTRY_BY_ID.get(id))
    .filter((item): item is GlossaryEntry => item !== undefined);

  return (
    <Card
      render={<article id={entry.id} />}
      className={`scroll-mt-28 p-6 transition-colors ${
        isHighlighted ? "border-cyan-400 bg-cyan-500/[0.06]" : "hover:border-white/20"
      }`}
    >
      <header className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              {entry.level === "essential" && (
                <Badge className="rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-0.5 text-xs font-semibold text-cyan-200">
                  첫 내전 필수
                </Badge>
              )}
              <span className="text-xs font-medium text-gray-400">{entry.phase}</span>
              {matchReason && (matchReason === "롤 용어" || matchReason === "초성") && (
                <Badge className="rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-200">
                  {matchReason === "롤 용어" && matchedLabel ? `롤 '${matchedLabel}' 매칭` : "초성 매칭"}
                </Badge>
              )}
            </div>

            <h3 className="text-xl font-bold tracking-tight text-white">
              <HighlightedText text={entry.term} query={query} />
            </h3>

            {entry.aliases.length > 0 && (
              <p className="text-sm text-gray-400">
                별칭: <HighlightedText text={entry.aliases.join(", ")} query={query} />
              </p>
            )}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void handleCopyLink()}
            title="이 용어 링크 복사"
            aria-label={`${entry.term} 링크 복사`}
            className="shrink-0 px-2.5 text-gray-400"
          >
            {linkCopied ? <Check className="size-4 text-cyan-300" /> : <Link2 className="size-4" />}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {entry.tags.map((tag) => (
            <Chip key={tag} textSize="xs" className={`rounded-full border py-0.5 font-medium ${TAG_BADGE_STYLES[tag]}`}>
              {tag}
            </Chip>
          ))}
          {entry.lolEquivalents && entry.lolEquivalents.length > 0 && (
            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-xs text-gray-300">
              롤: <HighlightedText text={entry.lolEquivalents.slice(0, 3).join(" · ")} query={query} />
            </span>
          )}
        </div>
      </header>

      <div className="mt-4 space-y-3.5">
        <p className="text-base leading-relaxed text-gray-100">
          <HighlightedText text={entry.description} query={query} />
        </p>

        {entry.details && (
          <p className="text-sm leading-relaxed text-gray-300">
            <HighlightedText text={entry.details} query={query} />
          </p>
        )}

        {entry.lolTrap && (
          <div className="border-l-2 border-amber-400/70 bg-amber-500/[0.06] px-3.5 py-2.5 text-sm leading-relaxed text-amber-100">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-amber-300">
              <TriangleAlert className="size-4 shrink-0" />
              <span>롤과 다른 점</span>
            </div>
            <p className="text-amber-100/90">
              <HighlightedText text={entry.lolTrap} query={query} />
            </p>
          </div>
        )}

        {entry.exampleCalls && entry.exampleCalls.length > 0 && (
          <div className="border-t border-white/6 pt-3">
            <div className="mb-2 text-xs font-semibold tracking-wide text-gray-400">실전 보이스 콜</div>
            <ul className="space-y-1.5">
              {entry.exampleCalls.map((call) => (
                <li key={call} className="text-sm leading-relaxed text-gray-200">
                  <span className="mr-1.5 text-cyan-400/80">“</span>
                  <HighlightedText text={call} query={query} />
                  <span className="ml-0.5 text-cyan-400/80">”</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {hasMedia && (
          <div className="flex flex-wrap items-center gap-3 border-t border-white/6 pt-3">
            {entry.relatedHeroes && entry.relatedHeroes.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-gray-400">대표 영웅</span>
                {entry.relatedHeroes.map((hero) => {
                  const meta = HERO_CATALOG[hero];
                  return (
                    <span
                      key={hero}
                      className="inline-flex items-center gap-1.5 rounded-md bg-white/[0.05] py-0.5 pr-2.5 pl-1 text-sm text-gray-200"
                    >
                      <Image
                        src={meta.image}
                        alt={meta.nameKo}
                        width={24}
                        height={24}
                        className="size-6 rounded-[4px] object-cover"
                      />
                      <span>{meta.nameKo}</span>
                    </span>
                  );
                })}
              </div>
            )}

            {entry.relatedMaps && entry.relatedMaps.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-gray-400">관련 전장</span>
                {entry.relatedMaps.map((map) => {
                  const meta = MAP_CATALOG[map];
                  return (
                    <span
                      key={map}
                      className="inline-flex items-center gap-1.5 rounded-md bg-white/[0.05] py-0.5 pr-2.5 pl-1 text-sm text-gray-200"
                    >
                      <Image
                        src={meta.localImage}
                        alt={meta.nameKo}
                        width={32}
                        height={20}
                        className="h-5 w-8 rounded-[4px] object-cover"
                      />
                      <span>{meta.nameKo}</span>
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {linkedTips.length > 0 && (
          <div className="border-t border-white/6 pt-3">
            <button
              type="button"
              onClick={() => setTipsExpanded((prev) => !prev)}
              aria-expanded={tipsExpanded}
              className="flex w-full cursor-pointer items-center justify-between gap-2 text-left text-sm font-semibold text-gray-200 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="size-4 text-cyan-400" />
                <span>연결된 실전 팁</span>
                <span className="tabular-nums text-cyan-300">{linkedTips.length}개</span>
              </span>
              <ChevronDown
                className={`size-4 text-gray-400 transition-transform ${tipsExpanded ? "rotate-180" : ""}`}
              />
            </button>
            {tipsExpanded && (
              <ul className="mt-2.5 space-y-2 border-l border-white/10 pl-3.5">
                {linkedTips.map((tip) => (
                  <li key={tip.id} className="text-sm leading-relaxed text-gray-200">
                    {tip.text}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {(linkedComparisons.length > 0 || relatedEntries.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 border-t border-white/6 pt-3">
            {linkedComparisons.map((comparison) => (
              <Button
                key={comparison.id}
                type="button"
                variant="accent"
                size="xs"
                onClick={() => onSelectComparison(comparison.id)}
                className="text-xs"
              >
                <Scale className="size-3.5" />
                <span>{comparison.title}</span>
              </Button>
            ))}

            {relatedEntries.map((related) => (
              <button
                key={related.id}
                type="button"
                onClick={() => onSelectTerm(related.id)}
                className="cursor-pointer rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-gray-200 transition-colors hover:border-cyan-400/50 hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
              >
                # {related.term.split(" (")[0]}
              </button>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
