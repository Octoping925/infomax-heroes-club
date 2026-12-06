-- DropIndex
DROP INDEX "game_team_members_playerId_idx";

-- CreateIndex
CREATE INDEX "matches_playedAt_createdAt_idx" ON "matches"("playedAt" DESC, "createdAt" DESC);
