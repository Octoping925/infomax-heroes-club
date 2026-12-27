import { HERO_CATALOG } from "@/domain/hots/constants";
import { TALENT_FILE_NAMES_BY_HERO_FOLDER } from "@/domain/hots/constants/talent-manifest.generated";
import { isTalentTier, type Hero, Talent } from "@/domain/hots/models";

/**
 * 문자열 매칭으로 풀 수 없는 특성들.
 * 코드에 이미지 파일명(정식 특성명)이 없거나, 끝에 붙은 궁극기 이름으로 잘못 매칭되는 경우다.
 */
const TALENT_KEY_BY_RAW_CODE: Readonly<Record<string, string>> = {
  AbathurMasteryLocustMaster: "LocustNest",
  AnaDetachableBoxMagazine: "ActiveReload",
  AnaHeroicAbilityNanaBoost: "NanoBoost",
  ArthasMasteryAbsoluteZeroSummonSindragosa: "AbsoluteZero",
  CrusaderHeroicMasteryIndestructable: "Indestructible",
  DemonHunterMasterySiphoningArrow: "SiphoningArrows",
  DiabloMasteryHellstormLightningBreath: "Hellstorm",
  FalstadMasteryCalloftheWildhammerHinterlandBlast: "CallOfTheWildhammer",
  GenericTalentFlashoftheStorms: "BoltOfTheStorm",
  HanzoPOTG: "PlayOfTheGame",
  IllidanMasteryNowhereToHideTheHunt: "NowhereToHide",
  KelThuzadArchlichArmor: "ArmorOfTheArchlich",
  KelThuzadFrozenTomb: "FrostBlast",
  KelThuzadPhylactery: "PhylacteryOfKelThuzad",
  LeoricMasteryBuriedAliveEntomb: "BuriedAlive",
  MedicHeroicAbilityMedivacDropship: "MedivacDropships",
  MonkElevenSidedStrikeSevenSidedStrike: "Transgression",
  MuradinExtraCharges: "MountainKing",
  NovaMasteryExplosiveShot: "ExplosiveRound",
  ProbiusConstructAdditionalPylonsPylonOvercharge: "ConstructAdditionalPylons",
  ProbiusGateKeeperNullGate: "GateKeeper",
  SamuroCrushingBlow: "CrushingBlows",
  SgtHammerMasteryOrbitalBFGBluntForceGun: "OrbitalBfg",
  StitchesHungryHungryStitchesGorge: "HungryHungryStitches",
  UtherMasteryBulwarkOfLightDivineShield: "BulwarkOfLight",
  UtherMasteryDivineHurricaneDivineStorm: "DivineHurricane",
  XalatathFrozenMark: "ColdFeet",
  XalatathOrbitalEruption: "Harbinger'sConsumption",
  ZagaraHeroicAbilityNydusAssault: "NydusNetwork",
};

export type TalentPickInput = {
  readonly tier: number;
  readonly rawCode: string;
  readonly talentKey?: string | null;
};

export function resolveTalentPick(hero: Hero, input: TalentPickInput): Talent {
  if (!isTalentTier(input.tier)) {
    throw new Error(`Unsupported talent tier: ${input.tier}`);
  }

  const folder = HERO_CATALOG[hero].icyVeinKey;
  // 과거에 잘못 매칭된 키가 DB에 저장돼 있을 수 있어 별칭을 저장된 키보다 우선한다.
  const talentKey =
    resolveTalentAlias(hero, input.rawCode) || input.talentKey?.trim() || resolveTalentKey(hero, input.rawCode);
  const imagePath = talentKey ? buildTalentImagePath(folder, talentKey) : null;

  return {
    tier: input.tier,
    rawCode: input.rawCode,
    talentKey,
    imagePath,
  };
}

export function resolveTalentPicks(hero: Hero, inputs: TalentPickInput[]): Talent[] {
  return inputs
    .filter((input) => isTalentTier(input.tier))
    .map((input) => resolveTalentPick(hero, input))
    .toSorted((a, b) => a.tier - b.tier);
}

export function resolveTalentKey(hero: Hero, rawCode: string): string | null {
  const normalizedRaw = normalizeTalentToken(rawCode);
  if (!normalizedRaw) {
    return null;
  }

  const alias = resolveTalentAlias(hero, rawCode);
  if (alias) {
    return alias;
  }

  const candidates = getTalentFileNames(HERO_CATALOG[hero].icyVeinKey)
    .map((fileName) => ({
      fileName,
      normalized: normalizeTalentToken(fileName),
    }))
    .filter((candidate) => candidate.normalized.length > 0 && normalizedRaw.includes(candidate.normalized));

  if (candidates.length === 0) {
    return null;
  }

  candidates.sort((a, b) => {
    const aEndsWith = normalizedRaw.endsWith(a.normalized) ? 1 : 0;
    const bEndsWith = normalizedRaw.endsWith(b.normalized) ? 1 : 0;

    if (aEndsWith !== bEndsWith) {
      return bEndsWith - aEndsWith;
    }

    if (a.normalized.length !== b.normalized.length) {
      return b.normalized.length - a.normalized.length;
    }

    return a.fileName.localeCompare(b.fileName);
  });

  return candidates[0]?.fileName ?? null;
}

export function resolveTalentImagePath(
  hero: Hero,
  candidates: ReadonlyArray<string | null | undefined>,
): string | null {
  const folder = HERO_CATALOG[hero].icyVeinKey;
  const fileNames = getTalentFileNames(folder);
  if (fileNames.length === 0) {
    return null;
  }

  const fileNameByNormalized = new Map<string, string>();
  for (const fileName of fileNames) {
    const normalized = normalizeTalentToken(fileName);
    if (normalized && !fileNameByNormalized.has(normalized)) {
      fileNameByNormalized.set(normalized, fileName);
    }
  }

  for (const rawCandidate of candidates) {
    if (!rawCandidate) continue;
    const stripped = rawCandidate.replace(/\.png$/i, "");
    const normalized = normalizeTalentToken(stripped);
    if (!normalized) continue;
    const exact = fileNameByNormalized.get(normalized);
    if (exact) {
      return `/talents/${folder}/${exact}.png`;
    }
  }

  for (const rawCandidate of candidates) {
    if (!rawCandidate) continue;
    const key = resolveTalentKey(hero, rawCandidate.replace(/\.png$/i, ""));
    if (key) {
      return buildTalentImagePath(folder, key);
    }
  }

  return null;
}

function resolveTalentAlias(hero: Hero, rawCode: string): string | null {
  const alias = TALENT_KEY_BY_RAW_CODE[rawCode];
  return alias && getTalentFileNames(HERO_CATALOG[hero].icyVeinKey).includes(alias) ? alias : null;
}

function getTalentFileNames(heroFolder: string): ReadonlyArray<string> {
  return TALENT_FILE_NAMES_BY_HERO_FOLDER[heroFolder] ?? [];
}

function buildTalentImagePath(heroFolder: string, talentKey: string): string | null {
  const fileNames = getTalentFileNames(heroFolder);
  if (!fileNames.includes(talentKey)) {
    return null;
  }

  return `/talents/${heroFolder}/${talentKey}.png`;
}

function normalizeTalentToken(value: string): string {
  // 리플레이 코드는 "Judgement", 이미지 파일명은 "Judgment"로 철자가 달라 통일한다.
  return value
    .replace(/[^a-z0-9]/gi, "")
    .toLowerCase()
    .replaceAll("judgement", "judgment");
}
