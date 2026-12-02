import Image from "next/image";
import { HERO_CATALOG } from "@/domain/hots/constants";
import { type Hero, HeroRoleLabelMap } from "@/domain/hots/models";
import type { HeroMetaAudience } from "@/domain/hots/service/hero-meta/hero-meta-filters";
import type { HeroMetaRow } from "@/domain/hots/service/hero-meta/hero-meta-tier";
import type { HeroMapRow } from "../rank-hero-maps";
import { HeroMapRankingSection } from "./HeroMapRankingSection";
import { HeroTalentBuildsSection } from "./HeroTalentBuildsSection";
import {
  AUDIENCES,
  FilterSelect,
  formatRate,
  HERO_CHOICES,
  type PageResult,
  type TalentBuildsPageResult,
  TierBadge,
} from "./tier-shared";

interface HeroDetailTabProps {
  readonly audience: HeroMetaAudience;
  readonly onAudienceChange: (audience: HeroMetaAudience) => void;
  readonly hero: Hero | "";
  readonly onHeroChange: (hero: Hero | "") => void;
  readonly overallRow: HeroMetaRow | null;
  readonly heroMapResult: PageResult<HeroMapRow> | null;
  readonly heroTalentResult: TalentBuildsPageResult | null;
  readonly onBackToTierList: () => void;
}

export function HeroDetailTab({
  audience,
  onAudienceChange,
  hero,
  onHeroChange,
  overallRow,
  heroMapResult,
  heroTalentResult,
  onBackToTierList,
}: HeroDetailTabProps) {
  const heroInfo = hero ? HERO_CATALOG[hero] : null;

  return (
    <div role="tabpanel" id="tier-panel-hero" aria-labelledby="tier-tab-hero" className="space-y-8">
      <section className="rounded-xl border border-white/15 bg-white/5 p-4 md:p-6" aria-label="영웅 상세 조건">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">영웅 상세 조건</h3>
            <p className="mt-1 text-sm text-slate-400">영웅을 선택해 맵별 순위와 특성 빌드 통계를 확인합니다.</p>
          </div>
          <button
            type="button"
            onClick={onBackToTierList}
            className="text-sm font-medium text-cyan-200 underline underline-offset-4 transition-colors hover:text-cyan-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            ← 영웅 티어 보기
          </button>
        </div>
        <div className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
          <FilterSelect
            label="모드 · 리그"
            value={audience}
            onChange={(value) => onAudienceChange(value as HeroMetaAudience)}
            choices={AUDIENCES}
          />
          <FilterSelect
            label="영웅"
            value={hero}
            onChange={(value) => onHeroChange(value as Hero | "")}
            choices={[{ value: "", label: "영웅 선택" }, ...HERO_CHOICES]}
          />
        </div>
      </section>

      {!heroInfo ? (
        <section className="rounded-xl border border-white/10 bg-white/3 p-8 text-center">
          <p className="text-sm text-slate-300">
            위에서 영웅을 고르거나 영웅 티어 표에서 영웅을 눌러 상세 통계를 확인하세요.
          </p>
          <button
            type="button"
            onClick={onBackToTierList}
            className="mt-4 rounded-lg border border-cyan-300/40 bg-cyan-300/15 px-4 py-2 text-sm font-semibold text-cyan-100 transition-colors hover:bg-cyan-300/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            영웅 티어에서 고르기
          </button>
        </section>
      ) : (
        <>
          <section
            aria-label="선택된 영웅 요약"
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/3 p-4 sm:p-5"
          >
            <div className="flex items-center gap-3.5">
              <Image
                src={heroInfo.image}
                alt=""
                width={52}
                height={52}
                className="h-12 w-12 rounded-lg border border-white/20 object-cover sm:h-13 sm:w-13"
              />
              <div>
                <h3 className="text-xl font-bold text-white">{heroInfo.nameKo}</h3>
                <p className="text-sm text-slate-400">{HeroRoleLabelMap[heroInfo.role]}</p>
              </div>
            </div>

            {overallRow && (
              <dl className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm tabular-nums">
                <div>
                  <dt className="text-xs text-slate-400">전체 티어</dt>
                  <dd className="mt-1">
                    <TierBadge tier={overallRow.tier} games={overallRow.games} />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">전체 승률</dt>
                  <dd
                    className={`mt-0.5 font-semibold ${overallRow.winRate >= 50 ? "text-emerald-200" : "text-rose-200"}`}
                  >
                    {formatRate(overallRow.winRate)}
                    <span className="ml-1.5 text-xs font-normal text-slate-400">
                      ({overallRow.games.toLocaleString("ko-KR")}경기)
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">픽률</dt>
                  <dd className="mt-0.5 font-semibold text-slate-200">{formatRate(overallRow.pickRate)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">밴률</dt>
                  <dd className="mt-0.5 font-semibold text-slate-200">{formatRate(overallRow.banRate)}</dd>
                </div>
              </dl>
            )}
          </section>

          {/* 영웅별 세부 통계 섹션 영역: 맵별 순위 다음 세 번째로 특성 빌드 순위 배치 */}
          <div className="space-y-8">
            <HeroMapRankingSection result={heroMapResult} />
            <HeroTalentBuildsSection result={heroTalentResult} />
          </div>
        </>
      )}
    </div>
  );
}
