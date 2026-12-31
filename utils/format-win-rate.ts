/** 승률 표시. 기록이 없으면(null) "-" */
export function formatWinRate(rate: number | null, digits?: number): string {
  if (rate === null) return "-";
  return `${digits === undefined ? rate : rate.toFixed(digits)}%`;
}
