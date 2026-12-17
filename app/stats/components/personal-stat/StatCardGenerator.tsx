"use client";

import type { PlayerOverviewResponse } from "@/app/api/stats/types";
import { resolveScrimTierByScore } from "@/app/stats/utils/scrim-tier";
import { HERO_CATALOG, type HeroCatalogEntry } from "@/domain/hots/constants";
import { HeroRoleLabelMap } from "@/domain/hots/models";
import dayjs from "dayjs";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { formatStatsYear, useStatsYear } from "../../hooks/useStatsYearFilter";

type Props = {
  readonly overview: PlayerOverviewResponse;
};

type CardData = {
  readonly playerName: string;
  readonly playerNickname: string;
  readonly yearLabel: string;
  readonly tierLabel: string;
  readonly tierAccent: string;
  readonly standingText: string;
  readonly primaryRoleLabel: string | null;
  readonly styleTagLabels: ReadonlyArray<string>;
  readonly matchWinRate: number;
  readonly matchRecord: string;
  readonly matchGames: number;
  readonly gameWinRate: number;
  readonly gameRecord: string;
  readonly gameGames: number;
  readonly kdtText: string;
  readonly kdaKpSubText: string;
  readonly opRankText: string;
  readonly mvpAceSubText: string;
  readonly topHeroes: ReadonlyArray<{
    readonly hero: HeroCatalogEntry;
    readonly totalGames: number;
    readonly winRate: number;
  }>;
};

const CARD_WIDTH = 1200;
const CARD_HEIGHT = 630;

export function StatCardGenerator({ overview }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isPending, startTransition] = useTransition();
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const { selectedYear } = useStatsYear();
  const yearLabel = formatStatsYear(selectedYear);

  const cardData = useMemo<CardData | null>(() => {
    if (overview.matchStats.totalGames === 0 && overview.gameStats.totalGames === 0) {
      return null;
    }

    const tier = resolveScrimTierByScore(overview.standing.score);
    const standingText =
      overview.standing.rank !== null
        ? `${overview.standing.totalRankedPlayers}명 중 ${overview.standing.rank}위 · ${overview.standing.score.toFixed(1)}점`
        : `${overview.standing.score.toFixed(1)}점`;

    const matchRecord = `${overview.matchStats.wins}승 ${overview.matchStats.losses}패${overview.matchStats.draws > 0 ? ` ${overview.matchStats.draws}무` : ""}`;
    const gameRecord = `${overview.gameStats.wins}승 ${overview.gameStats.losses}패${overview.gameStats.draws > 0 ? ` ${overview.gameStats.draws}무` : ""}`;
    const { performance } = overview;

    const kdtText = `${performance.averageKills} / ${performance.averageDeaths} / ${performance.averageTakedowns}`;
    const kdaKpSubText =
      performance.killParticipation !== null
        ? `KDA ${performance.kda.toFixed(2)} · 킬 관여 ${performance.killParticipation}%`
        : `KDA ${performance.kda.toFixed(2)}`;

    const opRankText = overview.gameStats.totalGames > 0 ? `${performance.averageOpRank.toFixed(1)}위` : "-";
    const mvpAceSubText = `MVP ${performance.mvpCount}회 · ACE ${performance.aceCount}회`;

    const topHeroes = overview.heroStats.slice(0, 3).map((stat) => ({
      hero: HERO_CATALOG[stat.hero],
      totalGames: stat.totalGames,
      winRate: stat.winRate,
    }));

    return {
      playerName: overview.playerName,
      playerNickname: overview.playerNickname,
      yearLabel,
      tierLabel: tier.label,
      tierAccent: tier.accentHex,
      standingText,
      primaryRoleLabel: overview.primaryRole ? HeroRoleLabelMap[overview.primaryRole] : null,
      styleTagLabels: overview.styleTags.map((tag) => tag.label),
      matchWinRate: overview.matchStats.winRate,
      matchRecord,
      matchGames: overview.matchStats.totalGames,
      gameWinRate: overview.gameStats.winRate,
      gameRecord,
      gameGames: overview.gameStats.totalGames,
      kdtText,
      kdaKpSubText,
      opRankText,
      mvpAceSubText,
      topHeroes,
    };
  }, [overview, yearLabel]);

  useEffect(() => {
    if (!cardData) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    startTransition(async () => {
      canvas.width = CARD_WIDTH;
      canvas.height = CARD_HEIGHT;

      await drawStatCard(ctx, cardData);
    });
  }, [cardData]);

  if (!cardData) {
    return (
      <div className="flex justify-center py-6">
        <p className="text-gray-400">{yearLabel} 전적 카드 데이터가 없습니다.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-white">전적 카드 미리보기</h3>
          <p className="text-sm text-gray-400">카드가 로드된 뒤 다운로드를 눌러주세요.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            try {
              downloadCanvas(canvasRef.current, cardData.playerNickname);
              setDownloadError(null);
            } catch (error) {
              setDownloadError(error instanceof Error ? error.message : "다운로드에 실패했습니다.");
            }
          }}
          disabled={isPending}
          className={`min-h-11 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            isPending ? "cursor-not-allowed bg-white/10 text-gray-400" : "bg-cyan-500 text-black hover:bg-cyan-400"
          }`}
        >
          PNG 다운로드
        </button>
      </div>
      {downloadError && <p className="text-sm text-rose-200">{downloadError}</p>}
      <div className="overflow-hidden rounded-xl border border-white/10 bg-[#05070b]">
        <canvas ref={canvasRef} className="h-auto w-full" />
      </div>
    </div>
  );
}

async function drawStatCard(ctx: CanvasRenderingContext2D, data: CardData) {
  // Clubhouse Scoreboard 다크 배경
  ctx.fillStyle = "#0a0a12";
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // 좌측 10px 시그니처 랭크 레일
  ctx.fillStyle = data.tierAccent;
  ctx.fillRect(0, 0, 12, CARD_HEIGHT);

  const leftX = 64;
  const contentWidth = CARD_WIDTH - leftX - 64;

  // 상단 브랜드 & 생성 기준
  ctx.fillStyle = "#9ca3af";
  ctx.font = "600 20px Pretendard, sans-serif";
  ctx.fillText(`INFOMAX HEROES CLUB · ${data.yearLabel} 개인 전적`, leftX, 58);

  // 선수 이름 + 닉네임
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 48px Pretendard, sans-serif";
  const nameText = `${data.playerName} (${data.playerNickname})`;
  ctx.fillText(nameText, leftX, 118);

  // 랭크 배지 + 순위 + 주 포지션 + 성향 태그
  let pillX = leftX;
  const pillY = 140;
  pillX = drawPill(ctx, pillX, pillY, data.tierLabel, `${data.tierAccent}26`, data.tierAccent, data.tierAccent) + 12;

  if (data.primaryRoleLabel) {
    pillX =
      drawPill(
        ctx,
        pillX,
        pillY,
        `주 포지션 · ${data.primaryRoleLabel}`,
        "rgba(255,255,255,0.06)",
        "rgba(255,255,255,0.16)",
        "#e5e7eb",
      ) + 12;
  }

  for (const tag of data.styleTagLabels.slice(0, 3)) {
    pillX = drawPill(ctx, pillX, pillY, tag, "rgba(6, 182, 212, 0.14)", "rgba(103, 232, 249, 0.45)", "#cffafe") + 10;
  }

  // 우상단 순위 표시
  ctx.save();
  ctx.textAlign = "right";
  ctx.fillStyle = "#e5e7eb";
  ctx.font = "600 22px Pretendard, sans-serif";
  ctx.fillText(data.standingText, leftX + contentWidth, 112);
  ctx.restore();

  // 2x2 핵심 지표 블록
  const blockGap = 20;
  const blockWidth = (contentWidth - blockGap) / 2;
  const blockHeight = 118;
  const topY = 204;

  drawStatBlock(ctx, {
    x: leftX,
    y: topY,
    width: blockWidth,
    height: blockHeight,
    label: "내전 승률",
    value: `${data.matchWinRate}%`,
    accent: data.matchWinRate >= 50 ? "#a7f3d0" : "#fecdd3",
    subText: `${data.matchRecord} (${data.matchGames}회)`,
  });

  drawStatBlock(ctx, {
    x: leftX + blockWidth + blockGap,
    y: topY,
    width: blockWidth,
    height: blockHeight,
    label: "경기 승률",
    value: `${data.gameWinRate}%`,
    accent: data.gameWinRate >= 50 ? "#a7f3d0" : "#fecdd3",
    subText: `${data.gameRecord} (${data.gameGames}경기)`,
  });

  drawStatBlock(ctx, {
    x: leftX,
    y: topY + blockHeight + blockGap,
    width: blockWidth,
    height: blockHeight,
    label: "평균 K / D / T",
    value: data.kdtText,
    accent: "#ffffff",
    subText: data.kdaKpSubText,
  });

  drawStatBlock(ctx, {
    x: leftX + blockWidth + blockGap,
    y: topY + blockHeight + blockGap,
    width: blockWidth,
    height: blockHeight,
    label: "평균 OP 순위",
    value: data.opRankText,
    accent: "#22d3ee",
    subText: data.mvpAceSubText,
  });

  // 하단 주력 영웅 TOP 3
  drawTopHeroesBlock(ctx, {
    x: leftX,
    y: topY + (blockHeight + blockGap) * 2,
    width: contentWidth,
    height: 108,
    heroes: data.topHeroes,
    heroImages: await Promise.all(data.topHeroes.map(({ hero }) => loadImage(hero.image))),
  });

  // 푸터
  ctx.fillStyle = "#6b7280";
  ctx.font = "500 16px Pretendard, sans-serif";
  ctx.fillText(`생성일: ${dayjs().format("YYYY.MM.DD")} · 연합인포맥스 히오스 동호회`, leftX, CARD_HEIGHT - 16);
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  fillStyle: string,
  strokeStyle: string,
  textColor: string,
): number {
  ctx.save();
  ctx.font = "600 18px Pretendard, sans-serif";
  const textWidth = ctx.measureText(text).width;
  const paddingX = 16;
  const height = 34;
  const width = textWidth + paddingX * 2;

  drawRoundedRect(ctx, x, y, width, height, 17, fillStyle);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = 1.5;
  drawRoundedRectPath(ctx, x, y, width, height, 17);
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.fillText(text, x + paddingX, y + 23);
  ctx.restore();

  return x + width;
}

function drawStatBlock(
  ctx: CanvasRenderingContext2D,
  {
    x,
    y,
    width,
    height,
    label,
    value,
    accent,
    subText,
  }: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly label: string;
    readonly value: string;
    readonly accent: string;
    readonly subText: string;
  },
) {
  drawRoundedRect(ctx, x, y, width, height, 14, "rgba(255, 255, 255, 0.03)");
  ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
  ctx.lineWidth = 1.5;
  drawRoundedRectPath(ctx, x, y, width, height, 14);
  ctx.stroke();

  ctx.fillStyle = "#9ca3af";
  ctx.font = "600 18px Pretendard, sans-serif";
  ctx.fillText(label, x + 22, y + 32);

  ctx.fillStyle = accent;
  ctx.font = "700 38px Pretendard, sans-serif";
  ctx.fillText(value, x + 22, y + 80);

  ctx.fillStyle = "#9ca3af";
  ctx.font = "500 17px Pretendard, sans-serif";
  ctx.fillText(subText, x + 22, y + 106);
}

function drawTopHeroesBlock(
  ctx: CanvasRenderingContext2D,
  {
    x,
    y,
    width,
    height,
    heroes,
    heroImages,
  }: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly heroes: ReadonlyArray<{
      readonly hero: HeroCatalogEntry;
      readonly totalGames: number;
      readonly winRate: number;
    }>;
    readonly heroImages: ReadonlyArray<HTMLImageElement | null>;
  },
) {
  drawRoundedRect(ctx, x, y, width, height, 14, "rgba(255, 255, 255, 0.03)");
  ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
  ctx.lineWidth = 1.5;
  drawRoundedRectPath(ctx, x, y, width, height, 14);
  ctx.stroke();

  ctx.fillStyle = "#9ca3af";
  ctx.font = "600 18px Pretendard, sans-serif";
  ctx.fillText("자주 쓰는 영웅 TOP 3", x + 22, y + 30);

  if (heroes.length === 0) {
    ctx.fillStyle = "#e5e7eb";
    ctx.font = "600 20px Pretendard, sans-serif";
    ctx.fillText("데이터 없음", x + 22, y + 72);
    return;
  }

  const slotWidth = (width - 44) / 3;
  const imageSize = 48;

  heroes.forEach((hero, index) => {
    const slotX = x + 22 + index * slotWidth;
    const imageY = y + 44;
    const image = heroImages[index];

    drawRoundedRect(ctx, slotX, imageY, imageSize, imageSize, 8, "rgba(255, 255, 255, 0.06)");
    if (image) {
      drawRoundedImage(ctx, image, slotX, imageY, imageSize, 8);
    }

    ctx.fillStyle = "#ffffff";
    ctx.font = "600 20px Pretendard, sans-serif";
    ctx.fillText(hero.hero.nameKo, slotX + imageSize + 14, imageY + 21);

    ctx.fillStyle = hero.winRate >= 50 ? "#a7f3d0" : "#fecdd3";
    ctx.font = "600 17px Pretendard, sans-serif";
    ctx.fillText(`${hero.winRate}%`, slotX + imageSize + 14, imageY + 44);

    const wrWidth = ctx.measureText(`${hero.winRate}%`).width;
    ctx.fillStyle = "#9ca3af";
    ctx.font = "500 16px Pretendard, sans-serif";
    ctx.fillText(` · ${hero.totalGames}경기`, slotX + imageSize + 14 + wrWidth, imageY + 44);

    if (index < heroes.length - 1) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(slotX + slotWidth - 16, imageY + 4);
      ctx.lineTo(slotX + slotWidth - 16, imageY + imageSize - 4);
      ctx.stroke();
    }
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  fillStyle: string,
) {
  ctx.save();
  ctx.fillStyle = fillStyle;
  drawRoundedRectPath(ctx, x, y, width, height, radius);
  ctx.fill();
  ctx.restore();
}

function drawRoundedImage(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  size: number,
  radius: number,
) {
  ctx.save();
  drawRoundedRectPath(ctx, x, y, size, size, radius);
  ctx.clip();
  ctx.drawImage(image, x, y, size, size);
  ctx.restore();
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const clampedRadius = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + clampedRadius, y);
  ctx.lineTo(x + width - clampedRadius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + clampedRadius);
  ctx.lineTo(x + width, y + height - clampedRadius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - clampedRadius, y + height);
  ctx.lineTo(x + clampedRadius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - clampedRadius);
  ctx.lineTo(x, y + clampedRadius);
  ctx.quadraticCurveTo(x, y, x + clampedRadius, y);
  ctx.closePath();
}

function downloadCanvas(canvas: HTMLCanvasElement | null, nickname: string) {
  if (!canvas) return;
  const dataUrl = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `${nickname}-stat-card.png`;
  link.click();
}
