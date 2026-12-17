"use client";

import { useId } from "react";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { HERO_CATALOG } from "@/domain/hots/constants";
import type { GameTimeline } from "@/domain/hots/types/game-timeline";
import {
  buildTimelineChartPoints,
  computeSymmetricMaxDiff,
  computeZeroSplitOffset,
  formatTimelineSeconds,
  type TimelineChartPoint,
} from "./game-timeline-chart";

interface GameTimelineChartProps {
  readonly timeline: GameTimeline;
  readonly gameLength: number;
  readonly team1Name: string;
  readonly team2Name: string;
}

function formatXpAxis(value: number): string {
  if (value === 0) return "0";
  const abs = Math.abs(value);
  const sign = value > 0 ? "+" : "-";
  if (abs >= 1_000) {
    return `${sign}${(abs / 1_000).toFixed(abs % 1_000 === 0 ? 0 : 1)}k`;
  }
  return `${sign}${abs}`;
}

interface CustomTooltipProps {
  readonly active?: boolean;
  readonly payload?: ReadonlyArray<{ readonly payload?: TimelineChartPoint }>;
  readonly team1Name: string;
  readonly team2Name: string;
}

function TimelineTooltip({ active, payload, team1Name, team2Name }: CustomTooltipProps) {
  const point = active ? payload?.[0]?.payload : undefined;
  if (!point) {
    return null;
  }

  const diffLeader = point.xpDiff > 0 ? team1Name : point.xpDiff < 0 ? team2Name : null;
  const diffColor = point.xpDiff > 0 ? "text-cyan-300" : point.xpDiff < 0 ? "text-fuchsia-300" : "text-gray-300";

  return (
    <div className="rounded-lg border border-white/15 bg-[#12121f]/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      <div className="mb-1.5 flex items-center justify-between gap-4 border-b border-white/10 pb-1">
        <span className="font-mono font-bold tabular-nums text-amber-200">{point.timeLabel}</span>
        <span className={`font-bold tabular-nums ${diffColor}`}>
          {diffLeader ? `${diffLeader} +${Math.abs(point.xpDiff).toLocaleString()} XP` : "동률"}
        </span>
      </div>
      <div className="space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="font-bold text-cyan-300">{team1Name}</span>
          <span className="text-gray-200">
            Lv.{point.team1Level} · {point.team1Xp.toLocaleString()} XP · {point.team1CumKills}킬
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="font-bold text-fuchsia-300">{team2Name}</span>
          <span className="text-gray-200">
            Lv.{point.team2Level} · {point.team2Xp.toLocaleString()} XP · {point.team2CumKills}킬
          </span>
        </div>
      </div>
    </div>
  );
}

/** 리플레이에서 추출한 시간대별 경험치 격차 그래프와 영웅 처치 타임라인 바. */
export function GameTimelineChart({ timeline, gameLength, team1Name, team2Name }: GameTimelineChartProps) {
  const rawId = useId();
  const gradientId = `xp-diff-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const points = buildTimelineChartPoints(timeline);
  const hasXpChart = points.length >= 2;
  const hasKills = timeline.kills.length > 0;

  if (!hasXpChart && !hasKills) {
    return null;
  }

  const maxDiff = computeSymmetricMaxDiff(points);
  const splitOffset = computeZeroSplitOffset(points);
  const durationSeconds = Math.max(
    gameLength,
    points[points.length - 1]?.seconds ?? 0,
    timeline.kills[timeline.kills.length - 1]?.seconds ?? 0,
    1,
  );

  return (
    <section className="mb-4 rounded-xl border border-white/10 bg-white/[0.025] px-4 py-3.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-white">📈 경기 흐름 (경험치 격차 · 처치)</h3>
        <div className="flex items-center gap-3 text-xs font-semibold">
          <span className="flex items-center gap-1.5 text-cyan-300">
            <span aria-hidden="true" className="size-2 rounded-full bg-cyan-400" />
            {team1Name} 우세 (위)
          </span>
          <span className="flex items-center gap-1.5 text-fuchsia-300">
            <span aria-hidden="true" className="size-2 rounded-full bg-fuchsia-400" />
            {team2Name} 우세 (아래)
          </span>
        </div>
      </div>

      {hasXpChart && (
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset={0} stopColor="#22d3ee" stopOpacity={0.45} />
                  <stop offset={splitOffset} stopColor="#22d3ee" stopOpacity={0.08} />
                  <stop offset={splitOffset} stopColor="#e879f9" stopOpacity={0.08} />
                  <stop offset={1} stopColor="#e879f9" stopOpacity={0.45} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(255,255,255,0.07)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="timeLabel"
                stroke="#9ca3af"
                tick={{ fontSize: 11, fill: "#9ca3af" }}
                tickLine={false}
                axisLine={{ stroke: "rgba(255,255,255,0.12)" }}
                minTickGap={24}
              />
              <YAxis
                domain={[-maxDiff, maxDiff]}
                tickFormatter={formatXpAxis}
                stroke="#9ca3af"
                tick={{ fontSize: 11, fill: "#9ca3af" }}
                tickLine={false}
                axisLine={false}
                width={48}
              />
              <ReferenceLine y={0} stroke="rgba(255,255,255,0.35)" strokeWidth={1} />
              <Tooltip content={<TimelineTooltip team1Name={team1Name} team2Name={team2Name} />} />
              <Area
                type="monotone"
                dataKey="xpDiff"
                stroke="#e5e7eb"
                strokeWidth={1.75}
                fill={`url(#${gradientId})`}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {hasKills && (
        <div className="mt-3 border-t border-white/10 pt-2.5">
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-gray-400">
            <span>영웅 처치 타임라인 ({timeline.kills.length}회)</span>
            <span className="tabular-nums">00:00 — {formatTimelineSeconds(durationSeconds)}</span>
          </div>
          <div className="relative h-7 rounded-lg bg-black/30 px-2">
            <div className="absolute inset-x-2 top-1/2 h-px -translate-y-1/2 bg-white/15" />
            {(() => {
              const seen = new Map<string, number>();
              return timeline.kills.map((kill) => {
                const leftPercent = Math.max(1, Math.min(99, (kill.seconds / durationSeconds) * 100));
                const isTeam1 = kill.killerTeam === 1;
                const killerName = isTeam1 ? team1Name : team2Name;
                const victimName = kill.victimHero ? (HERO_CATALOG[kill.victimHero]?.nameKo ?? kill.victimHero) : null;
                const label = `${formatTimelineSeconds(kill.seconds)} · ${killerName} 처치${victimName ? ` (${victimName})` : ""}`;
                const baseKey = `${kill.seconds}-${kill.killerTeam}-${kill.victimHero ?? "unknown"}`;
                const count = seen.get(baseKey) ?? 0;
                seen.set(baseKey, count + 1);
                return (
                  <span
                    key={`${baseKey}-${count}`}
                    role="img"
                    title={label}
                    aria-label={label}
                    className={`absolute size-2 -translate-x-1/2 rounded-full ring-2 ring-[#0a0a12] ${
                      isTeam1 ? "top-1 bg-cyan-400" : "bottom-1 bg-fuchsia-400"
                    }`}
                    style={{ left: `${leftPercent}%` }}
                  />
                );
              });
            })()}
          </div>
        </div>
      )}
    </section>
  );
}
