import { NextRequest } from "next/server";
import { handleHeroTalentBuildCron } from "../handler";

export const maxDuration = 300;

export function GET(request: NextRequest) {
  return handleHeroTalentBuildCron(request, "platinum_plus");
}
