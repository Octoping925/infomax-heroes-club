import type { HeroMetaGrade, HeroMetaRow } from "@/domain/hots/service/hero-meta/hero-meta-tier";
import type { HeroRole } from "@/domain/hots/models";
import { HERO_CATALOG } from "@/domain/hots/constants";

export interface VisibleRowsSelection {
  readonly role: "ALL" | HeroRole;
  readonly search: string;
  readonly sort: "tier" | "win" | "pick";
}

export const TIER_ORDER = {
  OP: 0,
  "1티어": 1,
  "2티어": 2,
  "3티어": 3,
  "4티어": 4,
  "5티어": 5,
} as const satisfies Record<HeroMetaGrade, number>;

export function selectVisibleRows(rows: ReadonlyArray<HeroMetaRow>, selection: VisibleRowsSelection): HeroMetaRow[] {
  const search = selection.search.trim().toLocaleLowerCase();
  return rows
    .filter((row) => selection.role === "ALL" || row.role === selection.role)
    .filter(
      (row) =>
        !search || row.hero.toLocaleLowerCase().includes(search) || HERO_CATALOG[row.hero].nameKo.includes(search),
    )
    .sort((a, b) => {
      if (selection.sort === "tier") {
        const tierDifference = (a.tier === null ? 6 : TIER_ORDER[a.tier]) - (b.tier === null ? 6 : TIER_ORDER[b.tier]);
        if (tierDifference !== 0) return tierDifference;
      }
      const left = selection.sort === "win" ? a.winRate : selection.sort === "pick" ? a.pickRate : (a.tierScore ?? -1);
      const right = selection.sort === "win" ? b.winRate : selection.sort === "pick" ? b.pickRate : (b.tierScore ?? -1);
      return right - left || a.hero.localeCompare(b.hero);
    });
}
