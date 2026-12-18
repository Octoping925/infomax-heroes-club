import { HERO_CATALOG, MAP_CATALOG } from "@/domain/hots/constants";
import { type GameMap, type Hero, type HeroRole, HeroRoleLabelMap } from "@/domain/hots/models";
import type { PrismaClient } from "@/generated/prisma/client";

export class CoachApiError extends Error {
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(message: string, status = 400, details?: Record<string, unknown>) {
    super(message);
    this.name = "CoachApiError";
    this.status = status;
    this.details = details;
  }
}

const MAP_ALIASES: Record<GameMap, readonly string[]> = {
  AlteracPass: ["Alterac Pass", "알터랙", "알터랙고개"],
  BattlefieldOfEternity: ["Battlefield of Eternity", "BoE", "영전", "영원의전쟁터"],
  BlackheartsBay: ["Blackheart's Bay", "BHB", "항만", "블랙하트"],
  BraxisHoldout: ["Braxis Holdout", "브락", "브락시스", "브락시스항전", "항전", "테란"],
  CursedHollow: ["Cursed Hollow", "저골", "저주받은골짜기"],
  DragonShire: ["Dragon Shire", "둥지", "용둥", "용기사"],
  HauntedWoods: ["Garden of Terror", "garden-of-terror", "정원", "씨앗", "공정", "공포의정원"],
  Hanamura: ["Hanamura Temple", "하나무라", "하나무라사원"],
  InfernalShrines: ["Infernal Shrines", "신단", "불지옥", "불지옥신단"],
  SkyTemple: ["Sky Temple", "하늘", "하늘사원", "사막"],
  TombOfTheSpiderQueen: ["Tomb of the Spider Queen", "TotSQ", "거미", "무덤", "거미여왕"],
  TowersOfDoom: ["Towers of Doom", "ToD", "파탑", "파멸의탑"],
  VolskayaFoundry: ["Volskaya Foundry", "볼스", "볼스카야", "볼스카야공장"],
  WarheadJunction: ["Warhead Junction", "핵", "핵탄두", "핵탄두격전지"],
  HauntedMines: ["Haunted Mines", "죽광", "광산", "죽음의광산"],
};

const HERO_ALIASES: Partial<Record<Hero, readonly string[]>> = {
  Abathur: ["아바"],
  Alarak: ["알라"],
  Alexstrasza: ["알렉"],
  Anubarak: ["아눕"],
  Artanis: ["알타", "아르타"],
  Azmodan: ["아즈모"],
  Brightwing: ["빛나"],
  Diablo: ["디아"],
  DVa: ["디바", "d.va"],
  ETC: ["정타족", "타우렌", "소", "e.t.c."],
  Falstad: ["폴스"],
  Garrosh: ["가로"],
  Gazlowe: ["가즈"],
  Greymane: ["그메", "그레이"],
  Guldan: ["굴단"],
  Imperius: ["임페"],
  Johanna: ["요한"],
  Junkrat: ["정크"],
  Kaelthas: ["캘타"],
  KelThuzad: ["켈투", "ktz"],
  Kerrigan: ["케리"],
  Kharazim: ["카라"],
  Leoric: ["레오"],
  LiLi: ["리리"],
  LiMing: ["리밍"],
  LtMorales: ["모랄", "모랄레스", "메딕"],
  Lucio: ["루시우"],
  Malfurion: ["말퓨"],
  MalGanis: ["말가"],
  Malthael: ["말티"],
  Mephisto: ["메피"],
  Muradin: ["무라"],
  Nazeebo: ["나지"],
  Ragnaros: ["라그"],
  Rehgar: ["레가"],
  SgtHammer: ["해머", "해머상사", "탱크"],
  Stitches: ["누더"],
  Stukov: ["스투"],
  Sylvanas: ["실바"],
  Tassadar: ["태사"],
  TheButcher: ["도살자", "도살"],
  TheLostVikings: ["길바", "바이킹", "tlv"],
  Tychus: ["타이"],
  Tyrael: ["티리"],
  Tyrande: ["티란"],
  Varian: ["바리"],
  Whitemane: ["화메", "화이트"],
  Zeratul: ["제라"],
  Zuljin: ["줄진"],
};

function normalizeLookupKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]/g, "");
}

const MAP_LOOKUP = new Map<string, GameMap>(
  (Object.keys(MAP_CATALOG) as GameMap[]).flatMap((map) =>
    [map, MAP_CATALOG[map].nameKo, ...MAP_ALIASES[map]].map((alias) => [normalizeLookupKey(alias), map]),
  ),
);

const HERO_LOOKUP = new Map<string, Hero>(
  (Object.keys(HERO_CATALOG) as Hero[]).flatMap((hero) => {
    const entry = HERO_CATALOG[hero];
    const aliases = HERO_ALIASES[hero] ?? [];
    return [hero, entry.nameKo, entry.icyVeinKey, ...aliases].map((alias) => [normalizeLookupKey(alias), hero]);
  }),
);

export function resolveMapParam(raw: string | null | undefined): GameMap | null {
  if (!raw) return null;
  return MAP_LOOKUP.get(normalizeLookupKey(raw)) ?? null;
}

export function requireMapParam(raw: string | null | undefined): GameMap {
  const resolved = resolveMapParam(raw);
  if (!resolved) {
    throw new CoachApiError(`알 수 없는 맵입니다: ${raw ?? ""}`, 400, {
      availableMaps: (Object.keys(MAP_CATALOG) as GameMap[]).map((map) => ({
        map,
        nameKo: MAP_CATALOG[map].nameKo,
      })),
    });
  }
  return resolved;
}

export function resolveHeroParam(raw: string | null | undefined): Hero | null {
  if (!raw) return null;
  return HERO_LOOKUP.get(normalizeLookupKey(raw)) ?? null;
}

export function requireHeroParam(raw: string | null | undefined): Hero {
  const resolved = resolveHeroParam(raw);
  if (!resolved) {
    throw new CoachApiError(`알 수 없는 영웅입니다: ${raw ?? ""}`, 400);
  }
  return resolved;
}

export function getMapNameKo(map: GameMap): string {
  return MAP_CATALOG[map]?.nameKo ?? map;
}

export function getHeroNameKo(hero: Hero): string {
  return HERO_CATALOG[hero]?.nameKo ?? hero;
}

export function getHeroRole(hero: Hero): HeroRole {
  return HERO_CATALOG[hero].role;
}

export function getRoleNameKo(role: HeroRole): string {
  return HeroRoleLabelMap[role] ?? role;
}

export function parseCsvParam(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export type ResolvedPlayerRecord = {
  readonly id: string;
  readonly nickname: string;
  readonly withdrawnAt: Date | null;
};

/**
 * 닉네임 대소문자·앞뒤 공백을 유연하게 매칭한다. 실명(name)은 조회하지 않는다.
 */
export async function resolvePlayerByNickname(
  prisma: PrismaClient,
  rawNickname: string,
): Promise<ResolvedPlayerRecord> {
  const trimmed = rawNickname.trim();
  if (!trimmed) {
    throw new CoachApiError("플레이어 닉네임을 입력해주세요.", 400);
  }

  const players = await prisma.player.findMany({
    select: {
      id: true,
      nickname: true,
      withdrawnAt: true,
    },
    orderBy: {
      nickname: "asc",
    },
  });

  const normalizedTarget = trimmed.toLowerCase();
  const matched =
    players.find((player) => player.nickname === trimmed) ??
    players.find((player) => player.nickname.toLowerCase() === normalizedTarget);

  if (!matched) {
    throw new CoachApiError(`존재하지 않는 플레이어 닉네임입니다: ${trimmed}`, 404, {
      availableNicknames: players.filter((player) => player.withdrawnAt === null).map((player) => player.nickname),
    });
  }

  return matched;
}

/**
 * 여러 닉네임을 한 번의 DB 조회로 정규화한다.
 */
export async function resolvePlayersByNicknames(
  prisma: PrismaClient,
  rawNicknames: ReadonlyArray<string>,
): Promise<Map<string, ResolvedPlayerRecord>> {
  const players = await prisma.player.findMany({
    select: {
      id: true,
      nickname: true,
      withdrawnAt: true,
    },
    orderBy: {
      nickname: "asc",
    },
  });

  const exactMap = new Map(players.map((player) => [player.nickname, player]));
  const lowerMap = new Map(players.map((player) => [player.nickname.toLowerCase(), player]));
  const resolved = new Map<string, ResolvedPlayerRecord>();
  const missing: string[] = [];

  for (const raw of rawNicknames) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const match = exactMap.get(trimmed) ?? lowerMap.get(trimmed.toLowerCase());
    if (!match) {
      missing.push(trimmed);
    } else {
      resolved.set(trimmed, match);
    }
  }

  if (missing.length > 0) {
    throw new CoachApiError(`존재하지 않는 플레이어 닉네임입니다: ${missing.join(", ")}`, 404, {
      availableNicknames: players.filter((player) => player.withdrawnAt === null).map((player) => player.nickname),
    });
  }

  return resolved;
}

export type CoachDraftStep =
  | {
      readonly order: number;
      readonly kind: "ban";
      readonly teamNumber: number;
      readonly hero: Hero;
      readonly heroNameKo: string;
    }
  | {
      readonly order: number;
      readonly kind: "pick";
      readonly teamNumber: number;
      readonly hero: Hero;
      readonly heroNameKo: string;
      readonly role: HeroRole;
      readonly nickname: string;
    }
  | {
      readonly order: number;
      readonly kind: "skip";
    };

export function buildCoachDraftTimeline(
  teams: ReadonlyArray<{
    readonly teamNumber: number;
    readonly bans: ReadonlyArray<{
      readonly hero: Hero;
      readonly draftOrder: number | null;
    }>;
    readonly members: ReadonlyArray<{
      readonly hero: Hero;
      readonly position: HeroRole;
      readonly draftOrder: number | null;
      readonly player: { readonly nickname: string };
    }>;
  }>,
): CoachDraftStep[] | null {
  const steps = new Map<number, CoachDraftStep>();

  for (const team of teams) {
    for (const ban of team.bans) {
      if (ban.draftOrder === null) return null;
      steps.set(ban.draftOrder, {
        order: ban.draftOrder,
        kind: "ban",
        teamNumber: team.teamNumber,
        hero: ban.hero,
        heroNameKo: getHeroNameKo(ban.hero),
      });
    }
    for (const member of team.members) {
      if (member.draftOrder === null) return null;
      steps.set(member.draftOrder, {
        order: member.draftOrder,
        kind: "pick",
        teamNumber: team.teamNumber,
        hero: member.hero,
        heroNameKo: getHeroNameKo(member.hero),
        role: member.position,
        nickname: member.player.nickname,
      });
    }
  }

  if (steps.size === 0) return null;

  const lastOrder = Math.max(...steps.keys());
  const timeline: CoachDraftStep[] = [];
  for (let order = 1; order <= lastOrder; order += 1) {
    timeline.push(steps.get(order) ?? { order, kind: "skip" });
  }
  return timeline;
}
