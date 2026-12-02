import { HERO_CATALOG } from "@/domain/hots/constants";
import type { GameMap, Hero } from "@/domain/hots/models";
import type { HeroMetaAudience } from "@/domain/hots/service/hero-meta/hero-meta-filters";
import type { HeroMetaGrade, HeroMetaRow } from "@/domain/hots/service/hero-meta/hero-meta-tier";
import type { HeroTalentBuildRow } from "@/domain/hots/service/hero-meta/hero-talent-builds";
import { OpTier, Tier1, Tier2, Tier3, Tier4, Tier5 } from "@/components/tier";

export interface PageResult<Row extends HeroMetaRow = HeroMetaRow> {
  readonly status: "ready" | "pending" | "error";
  readonly rows: Row[];
  readonly updatedAt: string | null;
  readonly patch: string | null;
  readonly stale?: boolean;
  readonly maps?: ReadonlyArray<{ readonly id: GameMap; readonly name: string }>;
  readonly map?: GameMap | null;
  readonly error?: string;
}

export interface TalentBuildsPageResult {
  readonly status: "ready" | "pending" | "error";
  readonly builds: HeroTalentBuildRow[];
  readonly updatedAt: string | null;
  readonly patch: string | null;
  readonly stale?: boolean;
  readonly error?: string;
}

export const AUDIENCES = [
  { value: "all", label: "폭풍 리그 · 전체" },
  { value: "platinum_plus", label: "폭풍 리그 · 플래티넘 이상" },
  { value: "quick_match", label: "빠른 대전" },
] as const satisfies ReadonlyArray<{ value: HeroMetaAudience; label: string }>;

export const HERO_CHOICES = (Object.keys(HERO_CATALOG) as Hero[])
  .map((hero) => ({ value: hero, label: HERO_CATALOG[hero].nameKo }))
  .sort((a, b) => a.label.localeCompare(b.label, "ko"));

export function FilterSelect({
  label,
  value,
  choices,
  onChange,
}: {
  readonly label: string;
  readonly value: string;
  readonly choices: ReadonlyArray<{ value: string; label: string }>;
  readonly onChange: (value: string) => void;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-2 text-sm font-medium text-slate-300">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-white/20 bg-[#141925] px-3 py-2.5 text-white outline-none focus:border-cyan-300"
      >
        {choices.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function TierBadge({ tier, games }: { readonly tier: HeroMetaGrade | null; readonly games: number }) {
  if (!tier) return <span className="text-xs text-slate-400">{games < 100 ? "표본 부족" : "등급 보류"}</span>;

  if (tier === "OP") return <OpTier />;
  if (tier === "1티어") return <Tier1 />;
  if (tier === "2티어") return <Tier2 />;
  if (tier === "3티어") return <Tier3 />;
  if (tier === "4티어") return <Tier4 />;
  return <Tier5 />;
}

export function formatRate(value: number | null): string {
  if (value === null) return "-";
  const rounded = Math.round((value + Number.EPSILON) * 10) / 10;
  return `${rounded.toFixed(1)}%`;
}

export function parsePageResult<Row extends HeroMetaRow = HeroMetaRow>(status: number, body: unknown): PageResult<Row> {
  const value = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  if (status >= 400) {
    throw new Error(typeof value.error === "string" ? value.error : "티어 정보를 불러오지 못했습니다.");
  }

  if (!Array.isArray(value.rows)) throw new Error("티어 정보 형식이 올바르지 않습니다.");
  return value as unknown as PageResult<Row>;
}

export function parseTalentBuildsResult(status: number, body: unknown): TalentBuildsPageResult {
  const value = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  if (status >= 400) {
    throw new Error(typeof value.error === "string" ? value.error : "특성 빌드 정보를 불러오지 못했습니다.");
  }

  if (!Array.isArray(value.builds)) throw new Error("특성 빌드 정보 형식이 올바르지 않습니다.");
  return value as unknown as TalentBuildsPageResult;
}

export function SnapshotMeta({
  patch,
  updatedAt,
  stale,
}: {
  readonly patch: string | null;
  readonly updatedAt: string | null;
  readonly stale?: boolean;
}) {
  if (!updatedAt) return null;
  return (
    <p className="text-xs text-slate-400">
      패치 {patch} · 마지막 갱신 {new Date(updatedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} KST{" "}
      {stale && "· 이전 저장 결과"}
    </p>
  );
}
