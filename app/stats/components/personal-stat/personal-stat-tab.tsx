"use client";

import { Loading } from "@/components/Loading";
import type { GameMap } from "@/domain/hots/models";
import { Suspense, useContext, useState } from "react";
import { usePlayerOverview } from "../../hooks/usePlayerOverview";
import { SelectedPlayerContext, type TabType } from "../StatsPage";
import { HeroMasterySection, type HeroMapFilter } from "./HeroMasterySection";
import { MapRecordSection } from "./MapRecordSection";
import { PerformanceAndFormSection } from "./PerformanceAndFormSection";
import { ProfileHeroHeader } from "./ProfileHeroHeader";
import { RelationshipAndDraftSection } from "./RelationshipAndDraftSection";
import { StatCardGenerator } from "./StatCardGenerator";
import { SummaryAndRoleSection } from "./SummaryAndRoleSection";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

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
      <ProfileHeroHeader overview={overview} onOpenStatCard={() => setIsCardModalOpen(true)} />

      <Dialog open={isCardModalOpen} onOpenChange={setIsCardModalOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto border border-border bg-field p-6 sm:max-w-4xl">
          <DialogTitle className="text-lg font-semibold">전적 카드 생성</DialogTitle>
          <StatCardGenerator overview={overview} />
        </DialogContent>
      </Dialog>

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
