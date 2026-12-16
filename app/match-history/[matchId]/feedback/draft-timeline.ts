import type { Hero } from "@/domain/hots/models";
import type { MatchHistoryGameTeam } from "@/domain/hots/types/match-contract";

export type DraftStep =
  | { readonly kind: "ban"; readonly order: number; readonly teamNumber: number; readonly hero: Hero }
  | {
      readonly kind: "pick";
      readonly order: number;
      readonly teamNumber: number;
      readonly hero: Hero;
      readonly playerName: string;
    }
  /** 순번은 있는데 기록이 없는 칸. 리플레이에서 밴을 건너뛰면 생긴다. */
  | { readonly kind: "skip"; readonly order: number };

export type DraftPhase = { readonly label: string; readonly steps: ReadonlyArray<DraftStep> };

/**
 * 판의 밴픽을 진행 순서대로 펼치고 밴/픽 단계로 묶는다.
 * 밴이나 픽 하나라도 순번이 없으면(예전 리플레이, 수동 입력, 관리자가 고친 밴) 순서를 믿을 수 없어 null을 돌려준다.
 */
export function buildDraftPhases(teams: ReadonlyArray<MatchHistoryGameTeam>): ReadonlyArray<DraftPhase> | null {
  const steps: DraftStep[] = [];
  for (const team of teams) {
    for (const ban of team.bans) {
      if (ban.draftOrder === null) return null;
      steps.push({ kind: "ban", order: ban.draftOrder, teamNumber: team.teamNumber, hero: ban.hero });
    }
    for (const member of team.members) {
      if (member.draftOrder === null) return null;
      steps.push({
        kind: "pick",
        order: member.draftOrder,
        teamNumber: team.teamNumber,
        hero: member.hero,
        playerName: member.player.name,
      });
    }
  }
  if (steps.length === 0) return null;

  const byOrder = new Map(steps.map((step) => [step.order, step]));
  const lastOrder = Math.max(...byOrder.keys());
  const phases: Array<{ label: string; steps: DraftStep[] }> = [];
  const phaseCount = { ban: 0, pick: 0 };
  let previousKind: "ban" | "pick" | null = null;
  for (let order = 1; order <= lastOrder; order += 1) {
    const step: DraftStep = byOrder.get(order) ?? { kind: "skip", order };
    const kind = step.kind === "pick" ? "pick" : "ban";
    if (kind !== previousKind) {
      phaseCount[kind] += 1;
      phases.push({ label: `${phaseCount[kind]}차 ${kind === "ban" ? "밴" : "픽"}`, steps: [] });
      previousKind = kind;
    }
    phases[phases.length - 1].steps.push(step);
  }
  return phases;
}
