"use client";

import { createContext, lazy, Suspense, useCallback, useEffect, useEffectEvent, useState } from "react";
import type { PlayerListItem } from "../../api/players/route";
import { useHashSyncedTab } from "../hooks/use-tab-hash";
import { PersonalStatTab } from "./personal-stat/personal-stat-tab";
import { Loading } from "@/components/Loading";
import { StatsYearContext, useStatsYearFilter } from "../hooks/useStatsYearFilter";
import { StatsErrorBoundary } from "./StatsErrorBoundary";
import { isPlayerVisibleForStatsYear } from "@/domain/hots/utils/player-withdrawal";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Toggle } from "@/components/ui/toggle";

const TeamSwitchChart = lazy(() =>
  import("./team-switch-chart").then((module) => ({ default: module.TeamSwitchChart })),
);
const AvgStatsRankingChart = lazy(() =>
  import("./avg-kills-deaths-ranking-chart").then((module) => ({ default: module.AvgStatsRankingChart })),
);
const FantasyDuoRankingChart = lazy(() =>
  import("./fantasy-duo-ranking-chart").then((module) => ({ default: module.FantasyDuoRankingChart })),
);
const HeroDuoRankingChart = lazy(() =>
  import("./hero-duo-ranking-chart").then((module) => ({ default: module.HeroDuoRankingChart })),
);
const ScrimStatTab = lazy(() =>
  import("./scrim-stat/scrim-stat-tab").then((module) => ({ default: module.ScrimStatTab })),
);
const RivalryTab = lazy(() => import("../rivalry/rivalry-tab").then((module) => ({ default: module.RivalryTab })));
const MapStatTab = lazy(() => import("./map-stat/map-stat-tab").then((module) => ({ default: module.MapStatTab })));
const CounterPickTab = lazy(() => import("./counter-pick-tab").then((module) => ({ default: module.CounterPickTab })));
const TeamComposerTab = lazy(() =>
  import("./team-composer/team-composer-tab").then((module) => ({ default: module.TeamComposerTab })),
);
const TeammateFrequencyTab = lazy(() =>
  import("./teammate-frequency-tab").then((module) => ({ default: module.TeammateFrequencyTab })),
);
const RecordsRankingTab = lazy(() =>
  import("./records-ranking-tab").then((module) => ({ default: module.RecordsRankingTab })),
);
const PlayerCompareTab = lazy(() =>
  import("./player-compare/player-compare-tab").then((module) => ({ default: module.PlayerCompareTab })),
);

export type TabType =
  | "personalStats"
  | "scrimStats"
  | "rivalry"
  | "mapStats"
  | "teamSwitch"
  | "avgKillsDeathsRanking"
  | "fantasyDuo"
  | "teammateFrequency"
  | "heroDuo"
  | "records"
  | "counterPicks"
  | "teamComposer"
  | "playerCompare";

const GROUPS = [
  { id: "player", label: "플레이어" },
  { id: "scrim", label: "내전" },
  { id: "ranking", label: "랭킹" },
  { id: "tools", label: "도구" },
] as const;

type GroupType = (typeof GROUPS)[number]["id"];

// 그룹 버튼은 해당 그룹의 첫 번째 탭으로 이동한다.
const TABS: { id: TabType; group: GroupType; label: string; icon: string }[] = [
  { id: "personalStats", group: "player", label: "개인 통계", icon: "👤" },
  { id: "teammateFrequency", group: "player", label: "팀 동료", icon: "👥" },
  { id: "scrimStats", group: "scrim", label: "내전 통계", icon: "🥇" },
  { id: "mapStats", group: "scrim", label: "맵 통계", icon: "🗺️" },
  { id: "teamSwitch", group: "scrim", label: "팀 변경 효과", icon: "🔄" },
  { id: "avgKillsDeathsRanking", group: "ranking", label: "퍼포먼스 랭킹", icon: "💥" },
  { id: "fantasyDuo", group: "ranking", label: "환상의 듀오", icon: "🤝" },
  { id: "heroDuo", group: "ranking", label: "영웅 듀오", icon: "🧩" },
  { id: "rivalry", group: "ranking", label: "라이벌리", icon: "🔥" },
  { id: "records", group: "ranking", label: "명예의 전당", icon: "🏆" },
  { id: "counterPicks", group: "tools", label: "드래프트 · 카운터", icon: "⚔️" },
  { id: "teamComposer", group: "tools", label: "팀 편성 도우미", icon: "🧠" },
  { id: "playerCompare", group: "tools", label: "1:1 선수 비교", icon: "⚖️" },
];

const SHOW_PLAYER_SELECT_TABS: Set<TabType> = new Set(["personalStats", "teammateFrequency"]);

export const SelectedPlayerContext = createContext<PlayerListItem | null>(null);

interface Props {
  readonly players: PlayerListItem[];
  readonly availableYears: ReadonlyArray<number>;
}

function replacePlayerInCurrentUrl(nickname: string | null) {
  if (globalThis.window === undefined) {
    return;
  }

  const url = new URL(globalThis.window.location.href);
  if (nickname) {
    url.searchParams.set("player", nickname);
  } else {
    url.searchParams.delete("player");
  }

  globalThis.window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

/**
 * 통계 대시보드 페이지
 */
export function StatsPageLayout({ players, availableYears }: Props) {
  const statsYear = useStatsYearFilter(availableYears);

  const [activeTab, handleTabSelect] = useHashSyncedTab(
    "personalStats",
    TABS.map((tab) => tab.id),
  );

  const selectedTab = TABS.find((tab) => tab.id === activeTab)!;

  const visiblePlayers = players.filter((player) =>
    isPlayerVisibleForStatsYear(player.withdrawnAt, statsYear.selectedYear),
  );

  const [selectedPlayerState, setSelectedPlayerState] = useState<{
    readonly playerId: string;
    readonly pinnedYear: number | null;
  } | null>(null);
  const [comparePair, setComparePair] = useState<readonly [string, string] | null>(null);
  const [hasSyncedUrlPlayer, setHasSyncedUrlPlayer] = useState(false);

  const syncPlayerFromUrl = useEffectEvent(() => {
    if (globalThis.window === undefined) {
      return;
    }

    const url = new URL(globalThis.window.location.href);
    const requestedNickname = url.searchParams.get("player");
    if (requestedNickname) {
      const match = players.find((p) => p.nickname === requestedNickname);
      if (match) {
        setSelectedPlayerState({ playerId: match.id, pinnedYear: statsYear.selectedYear });
      }
    }
    setHasSyncedUrlPlayer(true);
  });

  useEffect(() => {
    if (globalThis.window === undefined) {
      return;
    }

    syncPlayerFromUrl();
    globalThis.window.addEventListener("popstate", syncPlayerFromUrl);
    return () => {
      globalThis.window.removeEventListener("popstate", syncPlayerFromUrl);
    };
  }, []);

  const selectedPlayer = (() => {
    if (selectedPlayerState) {
      const visibleMatch = visiblePlayers.find((p) => p.id === selectedPlayerState.playerId);
      if (visibleMatch) {
        return visibleMatch;
      }

      if (selectedPlayerState.pinnedYear !== null && selectedPlayerState.pinnedYear === statsYear.selectedYear) {
        const historicalMatch = players.find((p) => p.id === selectedPlayerState.playerId);
        if (historicalMatch) {
          return historicalMatch;
        }
      }
    }

    return visiblePlayers[0] ?? null;
  })();

  const isSelectedPlayerHiddenFromDropdown =
    selectedPlayer !== null && !visiblePlayers.some((player) => player.id === selectedPlayer.id);

  const handleSelectPlayer = useCallback(
    (playerId: string, pinnedYear: number | null = null) => {
      const target = players.find((p) => p.id === playerId);
      if (target) {
        setSelectedPlayerState({ playerId: target.id, pinnedYear });
        replacePlayerInCurrentUrl(target.nickname);
      }
    },
    [players],
  );

  useEffect(() => {
    if (!hasSyncedUrlPlayer || !SHOW_PLAYER_SELECT_TABS.has(activeTab) || !selectedPlayer) {
      return;
    }

    const url = new URL(globalThis.window.location.href);
    if (url.searchParams.get("player") !== selectedPlayer.nickname) {
      replacePlayerInCurrentUrl(selectedPlayer.nickname);
    }
  }, [hasSyncedUrlPlayer, activeTab, selectedPlayer]);

  return (
    <StatsYearContext.Provider value={statsYear}>
      <div className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 py-5 sm:py-10">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white sm:text-3xl">내전 기록실</h1>
            <p className="mt-1 text-xs leading-5 text-gray-400 sm:mt-2 sm:text-sm sm:leading-6">
              우리의 경기를 숫자로 돌아보세요.
            </p>
          </div>
          {statsYear.selectedYear && (
            <p className="text-xs text-gray-400 sm:text-sm">
              현재 기록 <span className="ml-1.5 font-semibold tabular-nums text-white">{statsYear.selectedYear}년</span>
            </p>
          )}
        </div>
        <div className="grid gap-5 pt-4 lg:grid-cols-[180px_minmax(0,1fr)] lg:gap-10 lg:pt-8">
          <nav aria-label="통계 탐색" className="min-w-0">
            <div className="flex gap-1 overflow-x-auto border-b border-white/10 lg:flex-col lg:overflow-visible lg:border-b-0">
              {GROUPS.map((group) => (
                <Toggle
                  key={group.id}
                  onPressedChange={() => handleTabSelect(TABS.find((tab) => tab.group === group.id)!.id)}
                  variant="line"
                  size="lg"
                  className="px-4 py-3 hover:bg-white/5 lg:justify-start lg:border-b-0 lg:px-3 lg:data-pressed:bg-white/10"
                  pressed={selectedTab.group === group.id}
                >
                  {group.label}
                </Toggle>
              ))}
            </div>
          </nav>
          <main className="min-w-0">
            <div className="flex gap-4 overflow-x-auto border-b border-white/10 sm:gap-6">
              {TABS.filter((tab) => tab.group === selectedTab.group).map((tab) => (
                <Toggle
                  key={tab.id}
                  onPressedChange={() => handleTabSelect(tab.id)}
                  variant="line"
                  size="lg"
                  className="px-0 py-3 font-normal data-pressed:font-semibold"
                  pressed={activeTab === tab.id}
                >
                  {tab.label}
                </Toggle>
              ))}
            </div>
            <div className="flex flex-wrap items-end justify-between gap-3 pb-4 pt-5 sm:pb-5 sm:pt-7">
              <div>
                <h2 className="text-lg font-bold text-white sm:text-2xl">{selectedTab.label}</h2>
                <p className="mt-1 text-xs text-gray-400 sm:mt-1.5 sm:text-sm">
                  {selectedTab.group === "player"
                    ? "선수를 선택해 기록을 살펴보세요."
                    : selectedTab.group === "scrim"
                      ? "내전의 기록과 흐름을 확인하세요."
                      : selectedTab.group === "ranking"
                        ? "함께한 경기에서 발견한 순위입니다."
                        : "다음 경기를 위한 기록을 살펴보세요."}
                </p>
              </div>
              {SHOW_PLAYER_SELECT_TABS.has(activeTab) && (
                <NativeSelect
                  value={selectedPlayer?.id ?? ""}
                  onChange={(event) => handleSelectPlayer(event.target.value)}
                  aria-label="플레이어 선택"
                  className="max-w-52"
                >
                  {isSelectedPlayerHiddenFromDropdown && selectedPlayer && (
                    <NativeSelectOption value={selectedPlayer.id} hidden>
                      {selectedPlayer.name} ({selectedPlayer.nickname}) · 탈퇴
                    </NativeSelectOption>
                  )}
                  {visiblePlayers.map((player) => (
                    <NativeSelectOption key={player.id} value={player.id}>
                      {player.name} ({player.nickname})
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </div>

            {availableYears.length > 0 && (
              <div className="mb-5 border-y border-white/10 py-2.5 sm:mb-7 sm:py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-2 text-xs font-semibold text-gray-400">기준 연도</span>
                  {statsYear.availableYears.map((year) => (
                    <Toggle
                      key={year}
                      onPressedChange={() => statsYear.setSelectedYear(year)}
                      size="lg"
                      className="min-w-11 rounded-md px-3 py-1.5 font-medium tabular-nums"
                      pressed={statsYear.selectedYear === year}
                    >
                      {year}
                    </Toggle>
                  ))}
                </div>
              </div>
            )}

            <SelectedPlayerContext.Provider value={selectedPlayer}>
              <StatsErrorBoundary key={`${activeTab}-${statsYear.selectedYear}`}>
                <Suspense fallback={<Loading />}>
                  {/* 각 탭별 차트 */}
                  {activeTab === "personalStats" && (
                    <PersonalStatTab
                      onNavigateTab={handleTabSelect}
                      onSelectPlayer={(playerId) => handleSelectPlayer(playerId, statsYear.selectedYear)}
                    />
                  )}
                  {activeTab === "scrimStats" && (
                    <ScrimStatTab
                      onPlayerRowClick={(playerId) => {
                        handleSelectPlayer(playerId, statsYear.selectedYear);
                        handleTabSelect("personalStats");
                      }}
                    />
                  )}
                  {activeTab === "rivalry" && (
                    <RivalryTab
                      onSelectPlayer={(playerId) => {
                        handleSelectPlayer(playerId, statsYear.selectedYear);
                        handleTabSelect("personalStats");
                      }}
                      onComparePlayers={(playerAId, playerBId) => {
                        setComparePair([playerAId, playerBId]);
                        handleTabSelect("playerCompare");
                      }}
                    />
                  )}
                  {activeTab === "records" && (
                    <RecordsRankingTab
                      onSelectPlayer={(playerId) => {
                        handleSelectPlayer(playerId, statsYear.selectedYear);
                        handleTabSelect("personalStats");
                      }}
                    />
                  )}
                  {activeTab === "mapStats" && <MapStatTab />}
                  {activeTab === "teamSwitch" && <TeamSwitchChart />}
                  {activeTab === "avgKillsDeathsRanking" && (
                    <AvgStatsRankingChart
                      onSelectPlayer={(playerId) => {
                        handleSelectPlayer(playerId, statsYear.selectedYear);
                        handleTabSelect("personalStats");
                      }}
                    />
                  )}
                  {activeTab === "fantasyDuo" && (
                    <FantasyDuoRankingChart
                      onSelectPlayer={(playerId) => {
                        handleSelectPlayer(playerId, statsYear.selectedYear);
                        handleTabSelect("personalStats");
                      }}
                    />
                  )}
                  {activeTab === "teammateFrequency" && <TeammateFrequencyTab />}
                  {activeTab === "heroDuo" && (
                    <HeroDuoRankingChart
                      onSelectPlayer={(playerId) => {
                        handleSelectPlayer(playerId, statsYear.selectedYear);
                        handleTabSelect("personalStats");
                      }}
                    />
                  )}
                  {activeTab === "counterPicks" && (
                    <CounterPickTab
                      onSelectPlayer={(playerId) => {
                        handleSelectPlayer(playerId, statsYear.selectedYear);
                        handleTabSelect("personalStats");
                      }}
                    />
                  )}
                  {activeTab === "teamComposer" && (
                    <TeamComposerTab
                      onSelectPlayer={(playerId) => {
                        handleSelectPlayer(playerId, statsYear.selectedYear);
                        handleTabSelect("personalStats");
                      }}
                    />
                  )}
                  {activeTab === "playerCompare" && (
                    <PlayerCompareTab
                      key={comparePair ? `${comparePair[0]}-${comparePair[1]}` : "default"}
                      players={visiblePlayers}
                      initialPair={comparePair}
                      onSelectPlayer={(playerId) => {
                        handleSelectPlayer(playerId, statsYear.selectedYear);
                        handleTabSelect("personalStats");
                      }}
                    />
                  )}
                </Suspense>
              </StatsErrorBoundary>
            </SelectedPlayerContext.Provider>
          </main>
        </div>
      </div>
    </StatsYearContext.Provider>
  );
}
