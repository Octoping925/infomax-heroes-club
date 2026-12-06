"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { Loading } from "@/components/Loading";
import { HOTS_TALENT_TIERS } from "@/domain/hots/models";
import {
  rankHeroTalentBuilds,
  type HeroMetaTalentSlotWithImage,
  type TalentBuildSort,
} from "@/domain/hots/service/hero-meta/hero-talent-builds";
import { formatRate, SnapshotMeta, type TalentBuildsPageResult } from "./tier-shared";

interface HeroTalentBuildsSectionProps {
  readonly result: TalentBuildsPageResult | null;
}

interface ActiveSlot {
  readonly buildKey: string;
  readonly tier: number;
  readonly pinned: boolean;
}

const SORT_OPTIONS: ReadonlyArray<{ readonly value: TalentBuildSort; readonly label: string }> = [
  { value: "winRate", label: "보수적 승률순" },
  { value: "games", label: "경기수순" },
];

export function HeroTalentBuildsSection({ result }: HeroTalentBuildsSectionProps) {
  const [sort, setSort] = useState<TalentBuildSort>("winRate");
  const [activeSlot, setActiveSlot] = useState<ActiveSlot | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const rankedBuilds = useMemo(
    () => (result?.status === "ready" ? rankHeroTalentBuilds(result.builds, sort) : []),
    [result, sort],
  );

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (sectionRef.current && !sectionRef.current.contains(event.target as Node)) {
        setActiveSlot(null);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setActiveSlot(null);
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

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

  function handleSlotClick(buildKey: string, tier: number) {
    setActiveSlot((current) => {
      if (current && current.buildKey === buildKey && current.tier === tier && current.pinned) {
        return null;
      }
      return { buildKey, tier, pinned: true };
    });
  }

  function handleSlotHoverEnter(buildKey: string, tier: number) {
    setActiveSlot((current) => {
      if (current?.pinned) return current;
      return { buildKey, tier, pinned: false };
    });
  }

  function handleSlotHoverLeave(buildKey: string, tier: number) {
    setActiveSlot((current) => {
      if (!current || current.pinned) return current;
      if (current.buildKey === buildKey && current.tier === tier) return null;
      return current;
    });
  }

  return (
    <section ref={sectionRef} className="space-y-4" aria-label="영웅별 특성 빌드 순위">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-xl font-bold">특성 빌드 순위</h3>
          <p className="mt-1 text-sm text-slate-400">
            20경기 이상 빌드를 보수적 승률순으로 정렬합니다. 특성을 눌러 영문 이름과 설명을 확인하세요.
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
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setSort(option.value)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                    selected ? "bg-cyan-300/20 text-cyan-100" : "text-slate-300 hover:text-white"
                  }`}
                >
                  {option.label}
                </button>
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
        <div className="divide-y divide-white/8 rounded-[14px] border border-white/10 bg-white/3">
          {rankedBuilds.map((build, index) => {
            const buildKey = build.buildCopyCode ?? build.talents.map((t) => t.talentName).join("-") ?? String(index);
            const slotByTier = new Map(build.talents.map((slot) => [slot.tier, slot] as const));
            const activeInRow =
              activeSlot?.buildKey === buildKey
                ? (slotByTier.get(activeSlot.tier as (typeof HOTS_TALENT_TIERS)[number]) ?? null)
                : null;
            const isCopied = build.buildCopyCode !== null && copiedCode === build.buildCopyCode;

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
                      {HOTS_TALENT_TIERS.map((tier, tierIndex) => {
                        const slot = slotByTier.get(tier);
                        const isOpen = activeSlot?.buildKey === buildKey && activeSlot.tier === tier;
                        const alignRight = tierIndex >= 4;

                        return (
                          <div key={tier} className="relative">
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              aria-label={`${tier}레벨 특성 ${slot?.title ?? "정보 없음"}`}
                              onClick={() => handleSlotClick(buildKey, tier)}
                              onMouseEnter={() => handleSlotHoverEnter(buildKey, tier)}
                              onMouseLeave={() => handleSlotHoverLeave(buildKey, tier)}
                              className={`group relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:h-10 sm:w-10 ${
                                isOpen
                                  ? "border-cyan-300 ring-2 ring-cyan-300/30"
                                  : "border-white/15 bg-white/5 hover:border-cyan-300/60"
                              }`}
                            >
                              {slot?.imagePath ? (
                                <Image
                                  src={slot.imagePath}
                                  alt={slot.title}
                                  fill
                                  sizes="40px"
                                  className="object-cover"
                                />
                              ) : (
                                <span className="text-xs font-black text-slate-400">{tier}</span>
                              )}
                              <span className="pointer-events-none absolute right-0.5 bottom-0 rounded bg-black/75 px-1 text-[9px] font-bold leading-tight text-slate-200">
                                {tier}
                              </span>
                            </button>

                            {isOpen && slot && (
                              <div
                                role="dialog"
                                aria-label={`${slot.title} 상세`}
                                className={`absolute top-full z-30 mt-2 hidden w-72 rounded-xl border border-white/20 bg-[#121622] p-3.5 text-left shadow-2xl sm:block ${
                                  alignRight ? "right-0" : "left-0"
                                }`}
                              >
                                <TalentDetailCard slot={slot} />
                              </div>
                            )}
                          </div>
                        );
                      })}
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

                    {build.buildCopyCode && (
                      <button
                        type="button"
                        onClick={() => void handleCopyBuildCode(build.buildCopyCode!)}
                        title={build.buildCopyCode}
                        aria-label={`인게임 특성 복사 코드 ${build.buildCopyCode} 복사`}
                        className={`min-h-9 shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
                          isCopied
                            ? "border-emerald-300/50 bg-emerald-300/15 text-emerald-100"
                            : "border-white/20 bg-white/5 text-slate-200 hover:border-cyan-300/50 hover:bg-cyan-300/10 hover:text-cyan-100"
                        }`}
                      >
                        {isCopied ? "복사됨 ✓" : "빌드 복사"}
                      </button>
                    )}
                  </div>
                </div>

                {activeInRow && (
                  <div className="mt-3 rounded-xl border border-cyan-300/30 bg-[#121622] p-3.5 sm:hidden">
                    <div className="flex items-start justify-between gap-2">
                      <TalentDetailCard slot={activeInRow} />
                      <button
                        type="button"
                        onClick={() => setActiveSlot(null)}
                        aria-label="특성 설명 닫기"
                        className="shrink-0 rounded px-1.5 py-0.5 text-xs text-slate-400 hover:text-white"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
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
