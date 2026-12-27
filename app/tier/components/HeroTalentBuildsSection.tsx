"use client";

import Image from "next/image";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Loading } from "@/components/Loading";
import {
  rankHeroTalentBuilds,
  type HeroMetaTalentSlotWithImage,
  type TalentBuildSort,
} from "@/domain/hots/service/hero-meta/hero-talent-builds";
import { formatRate, SnapshotMeta, type TalentBuildsPageResult } from "./tier-shared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Toggle } from "@/components/ui/toggle";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface HeroTalentBuildsSectionProps {
  readonly result: TalentBuildsPageResult | null;
}

const SORT_OPTIONS: ReadonlyArray<{ readonly value: TalentBuildSort; readonly label: string }> = [
  { value: "winRate", label: "보수적 승률순" },
  { value: "games", label: "경기수순" },
];

export function HeroTalentBuildsSection({ result }: HeroTalentBuildsSectionProps) {
  const [sort, setSort] = useState<TalentBuildSort>("winRate");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const rankedBuilds = useMemo(
    () => (result?.status === "ready" ? rankHeroTalentBuilds(result.builds, sort) : []),
    [result, sort],
  );

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  async function handleCopyBuildCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // 클립보드 권한이 거부된 환경에서는 조용히 무시한다.
    }
  }

  return (
    <section className="space-y-4" aria-label="영웅별 특성 빌드 순위">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-xl font-bold">특성 빌드 순위</h3>
          <p className="mt-1 text-sm text-slate-400">
            16레벨까지 같은 빌드를 묶어 20경기 이상이면 순위를 매깁니다. 특성을 눌러 설명을, 20레벨 특성을 눌러 선택지별
            승률을 확인하세요.
          </p>
        </div>
        {result?.status === "ready" && result.builds.length > 1 && (
          <div
            className="inline-flex rounded-lg border border-white/15 bg-white/5 p-1"
            role="group"
            aria-label="특성 빌드 정렬"
          >
            {SORT_OPTIONS.map((option) => {
              const selected = sort === option.value;
              return (
                <Toggle
                  key={option.value}
                  pressed={selected}
                  onPressedChange={() => setSort(option.value)}
                  variant="subtle"
                  size="xs"
                >
                  {option.label}
                </Toggle>
              );
            })}
          </div>
        )}
      </div>

      {result === null && <Loading />}
      {result && <SnapshotMeta patch={result.patch} updatedAt={result.updatedAt} stale={result.stale} />}
      {result?.status === "pending" && (
        <output className="block rounded-lg border border-cyan-400/30 bg-cyan-400/10 p-6 text-center text-cyan-100">
          특성 빌드 데이터 준비 중입니다. 주 2회 통계를 수집합니다.
        </output>
      )}
      {result?.status === "error" && (
        <output className="block rounded-lg border border-rose-400/30 bg-rose-400/10 p-6 text-center text-rose-100">
          {result.error ?? "특성 빌드 정보를 불러오지 못했습니다."}
        </output>
      )}
      {result?.status === "ready" && rankedBuilds.length === 0 && (
        <p className="rounded-lg border border-white/15 bg-white/5 p-6 text-center text-slate-300">
          이 영웅의 특성 빌드 기록이 없습니다.
        </p>
      )}

      {result?.status === "ready" && rankedBuilds.length > 0 && (
        <Card className="divide-y divide-white/8">
          {rankedBuilds.map((build, index) => {
            const buildKey = build.talents.map((t) => t.talentName).join("-") || String(index);
            // finalTalents는 경기수 내림차순이라 첫 항목이 가장 많이 쓰인 완성 빌드다.
            const mainCode = build.finalTalents[0]?.buildCopyCode ?? null;
            const isCopied = mainCode !== null && copiedCode === mainCode;

            return (
              <div key={buildKey} className={`p-3.5 sm:px-5 sm:py-4 ${build.isLowSample ? "bg-white/1.5" : ""}`}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="flex w-16 shrink-0 items-center justify-center">
                      {build.isLowSample ? (
                        <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-slate-400">
                          표본 부족
                        </span>
                      ) : (
                        <span className="text-base font-bold tabular-nums text-gray-300">#{build.rank}</span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      {build.talents.map((slot) => (
                        <TalentPopover key={slot.tier} slot={slot} label={`${slot.tier}레벨 특성 ${slot.title}`} />
                      ))}
                      {build.finalTalents.length > 0 && (
                        <div
                          className="flex flex-wrap items-center gap-1.5 border-l border-white/15 pl-1.5 sm:gap-2 sm:pl-2"
                          role="group"
                          aria-label="20레벨 특성 선택지"
                        >
                          {build.finalTalents.map(({ talent, games, winRate, buildCopyCode }) => (
                            <TalentPopover
                              key={talent.talentName}
                              slot={talent}
                              label={`20레벨 특성 ${talent.title}, ${games.toLocaleString("ko-KR")}경기`}
                            >
                              <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                                <span className="text-xs tabular-nums text-slate-300">
                                  {formatRate(winRate)} · {games.toLocaleString("ko-KR")}경기
                                </span>
                                {buildCopyCode && (
                                  <Button
                                    onClick={() => void handleCopyBuildCode(buildCopyCode)}
                                    variant="outline"
                                    size="sm"
                                  >
                                    {copiedCode === buildCopyCode ? "복사됨 ✓" : "이 빌드 복사"}
                                  </Button>
                                )}
                              </div>
                            </TalentPopover>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 pl-19 sm:justify-end sm:pl-0">
                    <div className="text-left tabular-nums sm:text-right">
                      <div
                        className={`text-base font-bold ${
                          build.isLowSample
                            ? "text-slate-300"
                            : build.winRate >= 50
                              ? "text-emerald-200"
                              : "text-rose-200"
                        }`}
                      >
                        {formatRate(build.winRate)}
                      </div>
                      <div className="text-xs text-slate-400">{build.games.toLocaleString("ko-KR")}경기</div>
                    </div>

                    {mainCode && (
                      <Button
                        onClick={() => void handleCopyBuildCode(mainCode)}
                        title={`가장 많이 쓰인 20레벨 특성 포함: ${mainCode}`}
                        aria-label={`인게임 특성 복사 코드 ${mainCode} 복사`}
                        variant="outline"
                        size="sm"
                        className={isCopied ? "border-emerald-300/50 bg-emerald-300/15 text-emerald-100" : undefined}
                      >
                        {isCopied ? "복사됨 ✓" : "빌드 복사"}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </Card>
      )}
    </section>
  );
}

function TalentPopover({
  slot,
  label,
  children,
}: {
  readonly slot: HeroMetaTalentSlotWithImage;
  readonly label: string;
  readonly children?: ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={100}
        aria-label={label}
        className="relative flex size-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-input bg-secondary transition-colors outline-none hover:border-cyan-300/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-popup-open:border-cyan-300 data-popup-open:ring-2 data-popup-open:ring-cyan-300/30 sm:size-10"
      >
        {slot.imagePath ? (
          <Image src={slot.imagePath} alt={slot.title} fill sizes="40px" className="object-cover" />
        ) : (
          <span className="text-xs font-black text-slate-400">{slot.tier}</span>
        )}
        <span className="pointer-events-none absolute right-0.5 bottom-0 rounded bg-black/75 px-1 text-[9px] font-bold leading-tight text-slate-200">
          {slot.tier}
        </span>
      </PopoverTrigger>
      <PopoverContent aria-label={`${slot.title} 상세`} className="p-3.5">
        <TalentDetailCard slot={slot} />
        {children}
      </PopoverContent>
    </Popover>
  );
}

function TalentDetailCard({ slot }: { readonly slot: HeroMetaTalentSlotWithImage }) {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="rounded bg-cyan-300/15 px-1.5 py-0.5 text-[11px] font-bold text-cyan-200">Lv {slot.tier}</span>
        <span className="text-sm font-bold text-white">{slot.title}</span>
      </div>
      {(slot.hotkey || slot.cooldown) && (
        <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-400">
          {slot.hotkey && (
            <span className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5">{slot.hotkey}</span>
          )}
          {slot.cooldown && (
            <span className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5">CD {slot.cooldown}s</span>
          )}
        </div>
      )}
      {slot.description && <p className="text-xs leading-relaxed text-slate-300">{slot.description}</p>}
    </div>
  );
}
