import type { GameTimeline } from "@/domain/hots/types/game-timeline";

export interface TimelineChartPoint {
  readonly seconds: number;
  readonly timeLabel: string;
  readonly team1Level: number;
  readonly team2Level: number;
  readonly team1Xp: number;
  readonly team2Xp: number;
  readonly xpDiff: number;
  readonly levelDiff: number;
  readonly team1CumKills: number;
  readonly team2CumKills: number;
}

export function formatTimelineSeconds(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function buildTimelineChartPoints(timeline: GameTimeline): TimelineChartPoint[] {
  const sortedKills = timeline.kills.toSorted((a, b) => a.seconds - b.seconds);
  const sortedSamples = timeline.samples.toSorted((a, b) => a.seconds - b.seconds);

  let killCursor = 0;
  let team1CumKills = 0;
  let team2CumKills = 0;

  return sortedSamples.map((sample) => {
    while (killCursor < sortedKills.length && sortedKills[killCursor].seconds <= sample.seconds) {
      if (sortedKills[killCursor].killerTeam === 1) {
        team1CumKills += 1;
      } else {
        team2CumKills += 1;
      }
      killCursor += 1;
    }

    return {
      seconds: sample.seconds,
      timeLabel: formatTimelineSeconds(sample.seconds),
      team1Level: sample.team1Level,
      team2Level: sample.team2Level,
      team1Xp: sample.team1Xp,
      team2Xp: sample.team2Xp,
      xpDiff: sample.team1Xp - sample.team2Xp,
      levelDiff: sample.team1Level - sample.team2Level,
      team1CumKills,
      team2CumKills,
    };
  });
}

export function computeSymmetricMaxDiff(points: ReadonlyArray<TimelineChartPoint>): number {
  let maxAbs = 0;
  for (const point of points) {
    maxAbs = Math.max(maxAbs, Math.abs(point.xpDiff));
  }
  if (maxAbs < 1_000) {
    return 1_000;
  }
  return Math.ceil(maxAbs / 1_000) * 1_000;
}

/** SVG linearGradient에서 y=0 기준선이 위치하는 비율(0~1)을 계산한다. */
export function computeZeroSplitOffset(points: ReadonlyArray<TimelineChartPoint>): number {
  if (points.length === 0) {
    return 0.5;
  }
  let max = -Infinity;
  let min = Infinity;
  for (const point of points) {
    if (point.xpDiff > max) max = point.xpDiff;
    if (point.xpDiff < min) min = point.xpDiff;
  }
  if (max <= 0) {
    return 0;
  }
  if (min >= 0) {
    return 1;
  }
  return max / (max - min);
}
