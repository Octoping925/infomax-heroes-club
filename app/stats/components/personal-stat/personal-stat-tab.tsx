"use client";

import { Loading } from "@/components/Loading";
import type { GameMap } from "@/domain/hots/models";
import { Suspense, useContext, useRef, useState } from "react";
import { usePlayerOverview } from "../../hooks/usePlayerOverview";
import { SelectedPlayerContext, type TabType } from "../StatsPage";
import { HeroMasterySection, type HeroMapFilter } from "./HeroMasterySection";
import { MapRecordSection } from "./MapRecordSection";
import { PerformanceAndFormSection } from "./PerformanceAndFormSection";
import { ProfileHeroHeader } from "./ProfileHeroHeader";
import { RelationshipAndDraftSection } from "./RelationshipAndDraftSection";
import { StatCardGenerator } from "./StatCardGenerator";
import { SummaryAndRoleSection } from "./SummaryAndRoleSection";

interface Props {
  readonly onNavigateTab?: (tab: TabType) => void;
  readonly onSelectPlayer?: (playerId: string) => void;
}

/**
 * 개인 통계 대시보드 탭
 */
export function PersonalStatTab({ onNavigateTab, onSelectPlayer }: Props) {
  const selectedPlayer = useContext(SelectedPlayerContext);

  if (!selectedPlayer) {
    return (
      <div className="flex justify-center py-12">
        <p className="text-rose-200">플레이어 정보를 찾을 수 없습니다.</p>
      </div>
    );
  }

  return (
    <Suspense fallback={<Loading />}>
      <PersonalStatContent
        key={selectedPlayer.id}
        nickname={selectedPlayer.nickname}
        onNavigateTab={onNavigateTab}
        onSelectPlayer={onSelectPlayer}
      />
    </Suspense>
  );
}

function PersonalStatContent({
  nickname,
  onNavigateTab,
  onSelectPlayer,
}: {
  readonly nickname: string;
  readonly onNavigateTab?: (tab: TabType) => void;
  readonly onSelectPlayer?: (playerId: string) => void;
}) {
  const { data: overview, error } = usePlayerOverview(nickname);
  const [selectedMap, setSelectedMap] = useState<HeroMapFilter>("ALL");
  const [isCardModalOpen, setIsCardModalOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  if (error) {
    return (
      <div className="flex justify-center py-12">
        <p className="text-rose-200">❌ {error.message}</p>
      </div>
    );
  }

  const hasRecords = overview.matchStats.totalGames > 0 || overview.gameStats.totalGames > 0;

  function handleSelectMapFromBoard(map: GameMap) {
    setSelectedMap((prev) => (prev === map ? "ALL" : map));
    const heroSection = document.getElementById("personal-hero-mastery");
    heroSection?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <section className="space-y-6">
      <ProfileHeroHeader
        overview={overview}
        onOpenStatCard={() => {
          setIsCardModalOpen(true);
          dialogRef.current?.showModal();
        }}
      />

      {/* 네이티브 dialog: 포커스 가두기, Esc 닫기, 닫힌 뒤 포커스 복귀를 브라우저가 처리한다. */}
      <dialog
        ref={dialogRef}
        aria-labelledby="stat-card-dialog-title"
        onClose={() => setIsCardModalOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialogRef.current?.close();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-4xl rounded-[14px] border border-white/10 bg-[#0a0a12] p-0 text-white backdrop:bg-black/75"
      >
        <div className="p-6">
          <div className="flex items-center justify-between">
            <h3 id="stat-card-dialog-title" className="text-lg font-semibold text-white">
              전적 카드 생성
            </h3>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="min-h-11 rounded-lg border border-white/10 px-3 py-1 text-sm text-gray-300 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              닫기
            </button>
          </div>
          {isCardModalOpen && (
            <div className="mt-4">
              <StatCardGenerator overview={overview} />
            </div>
          )}
        </div>
      </dialog>

      {hasRecords && (
        <>
          <SummaryAndRoleSection overview={overview} />
          <PerformanceAndFormSection overview={overview} />
          <HeroMasterySection overview={overview} selectedMap={selectedMap} onSelectMap={setSelectedMap} />
          <MapRecordSection overview={overview} selectedMap={selectedMap} onSelectMap={handleSelectMapFromBoard} />
          <RelationshipAndDraftSection
            overview={overview}
            onNavigateTab={onNavigateTab}
            onSelectPlayer={onSelectPlayer}
          />
        </>
      )}
    </section>
  );
}
