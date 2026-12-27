import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { TALENT_FILE_NAMES_BY_HERO_FOLDER } from "@/domain/hots/constants/talent-manifest.generated";
import { resolveTalentKey, resolveTalentPick } from "./talent-resolver";

describe("talent-resolver", () => {
  it("리플레이 raw code에서 파일명 suffix를 우선적으로 매칭한다", () => {
    expect(resolveTalentKey("Muradin", "MuradinMasteryDwarfTossHeavyImpact")).toBe("HeavyImpact");
  });

  it("해결된 talent key로 public/talents 경로를 만든다", () => {
    expect(
      resolveTalentPick("Muradin", {
        tier: 4,
        rawCode: "MuradinMasteryDwarfTossHeavyImpact",
      }),
    ).toEqual({
      tier: 4,
      rawCode: "MuradinMasteryDwarfTossHeavyImpact",
      talentKey: "HeavyImpact",
      imagePath: "/talents/muradin/HeavyImpact.png",
    });
  });

  it("리플레이의 Judgement 철자를 Judgment 이미지에 매칭한다", () => {
    expect(
      resolveTalentPick("Tyrael", { tier: 10, rawCode: "TyraelHeroicAbilityJudgement", talentKey: null }),
    ).toMatchObject({
      talentKey: "Judgment",
      imagePath: "/talents/tyrael/Judgment.png",
    });
  });

  it.each([
    ["Abathur", "AbathurMasteryLocustMaster", "LocustNest"],
    ["Ana", "AnaDetachableBoxMagazine", "ActiveReload"],
    ["Ana", "AnaHeroicAbilityNanaBoost", "NanoBoost"],
    ["Johanna", "CrusaderHeroicMasteryIndestructable", "Indestructible"],
    ["Valla", "DemonHunterMasterySiphoningArrow", "SiphoningArrows"],
    ["Sylvanas", "GenericTalentFlashoftheStorms", "BoltOfTheStorm"],
    ["TheButcher", "GenericTalentFlashoftheStorms", "BoltOfTheStorm"],
    ["Hanzo", "HanzoPOTG", "PlayOfTheGame"],
    ["KelThuzad", "KelThuzadArchlichArmor", "ArmorOfTheArchlich"],
    ["KelThuzad", "KelThuzadFrozenTomb", "FrostBlast"],
    ["KelThuzad", "KelThuzadPhylactery", "PhylacteryOfKelThuzad"],
    ["LtMorales", "MedicHeroicAbilityMedivacDropship", "MedivacDropships"],
    ["Muradin", "MuradinExtraCharges", "MountainKing"],
    ["Muradin", "GenericTalentRewind", "Rewind"],
    ["ETC", "GenericTalentStormShield", "StormShield"],
    ["Nova", "NovaMasteryExplosiveShot", "ExplosiveRound"],
    ["Samuro", "SamuroCrushingBlow", "CrushingBlows"],
    ["Xalatath", "XalatathFrozenMark", "ColdFeet"],
    ["Xalatath", "XalatathOrbitalEruption", "Harbinger'sConsumption"],
    ["Zagara", "ZagaraHeroicAbilityNydusAssault", "NydusNetwork"],
  ] as const)("%s의 %s를 %s 이미지에 매칭한다", (hero, rawCode, talentKey) => {
    expect(resolveTalentKey(hero, rawCode)).toBe(talentKey);
  });

  it.each([
    ["Arthas", "ArthasMasteryAbsoluteZeroSummonSindragosa", "AbsoluteZero"],
    ["Diablo", "DiabloMasteryHellstormLightningBreath", "Hellstorm"],
    ["Falstad", "FalstadMasteryCalloftheWildhammerHinterlandBlast", "CallOfTheWildhammer"],
    ["Illidan", "IllidanMasteryNowhereToHideTheHunt", "NowhereToHide"],
    ["Kharazim", "MonkElevenSidedStrikeSevenSidedStrike", "Transgression"],
    ["Leoric", "LeoricMasteryBuriedAliveEntomb", "BuriedAlive"],
    ["Probius", "ProbiusConstructAdditionalPylonsPylonOvercharge", "ConstructAdditionalPylons"],
    ["Probius", "ProbiusGateKeeperNullGate", "GateKeeper"],
    ["SgtHammer", "SgtHammerMasteryOrbitalBFGBluntForceGun", "OrbitalBfg"],
    ["Stitches", "StitchesHungryHungryStitchesGorge", "HungryHungryStitches"],
    ["Uther", "UtherMasteryBulwarkOfLightDivineShield", "BulwarkOfLight"],
    ["Uther", "UtherMasteryDivineHurricaneDivineStorm", "DivineHurricane"],
  ] as const)("%s의 %s를 궁극기가 아닌 %s 이미지에 매칭한다", (hero, rawCode, talentKey) => {
    expect(resolveTalentKey(hero, rawCode)).toBe(talentKey);
  });

  it("DB에 잘못 저장된 talentKey보다 별칭을 우선한다", () => {
    expect(
      resolveTalentPick("Stitches", { tier: 20, rawCode: "StitchesHungryHungryStitchesGorge", talentKey: "Gorge" }),
    ).toMatchObject({
      talentKey: "HungryHungryStitches",
      imagePath: "/talents/stitches/HungryHungryStitches.png",
    });
  });

  it("별칭 특성의 이미지가 해당 영웅에게 없으면 매칭하지 않는다", () => {
    expect(resolveTalentKey("Johanna", "DemonHunterMasterySiphoningArrow")).toBeNull();
  });

  it("매칭 실패 시 talentKey와 imagePath를 null로 둔다", () => {
    expect(
      resolveTalentPick("Muradin", {
        tier: 7,
        rawCode: "MuradinCompletelyUnknownTalent",
      }),
    ).toEqual({
      tier: 7,
      rawCode: "MuradinCompletelyUnknownTalent",
      talentKey: null,
      imagePath: null,
    });
  });

  it("정적 특성 매니페스트가 public/talents 디렉터리와 일치한다", () => {
    const talentsDir = path.join(process.cwd(), "public", "talents");
    const diskManifest: Record<string, string[]> = {};
    const heroDirs = fs
      .readdirSync(talentsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b));

    for (const heroFolder of heroDirs) {
      diskManifest[heroFolder] = fs
        .readdirSync(path.join(talentsDir, heroFolder), { withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith(".png"))
        .map((entry) => entry.name.replace(/\.png$/i, ""))
        .sort((a, b) => a.localeCompare(b));
    }

    expect(TALENT_FILE_NAMES_BY_HERO_FOLDER).toEqual(diskManifest);
  });
});
