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
