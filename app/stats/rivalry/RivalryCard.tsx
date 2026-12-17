import type { RivalryCardResponse } from "@/app/api/stats/types";
import { Chip } from "@/components/Chip";
import { ScorePill } from "@/components/ScorePill";
import { HERO_CATALOG, MAP_CATALOG } from "@/domain/hots/constants";
import dayjs from "dayjs";
import Image from "next/image";

interface RivalryCardProps {
  readonly card: RivalryCardResponse;
  readonly variant: "hottest" | "normal";
  readonly onSelectPlayer?: (playerId: string) => void;
  readonly onComparePlayers?: (playerAId: string, playerBId: string) => void;
}

export function RivalryCard({ card, variant, onSelectPlayer, onComparePlayers }: RivalryCardProps) {
  const a = card.playerA;
  const b = card.playerB;
  const total = card.breakdown.matchesCount;
  const lead = a.wins === b.wins ? "tie" : a.wins > b.wins ? "A" : "B";
  const barWidthA = a.winRate + b.winRate > 0 ? a.winRate : 50;
  const barWidthB = 100 - barWidthA;

  return (
    <article
      className={[
        "flex overflow-hidden rounded-[14px] border",
        variant === "hottest"
          ? "border-cyan-400/40 bg-linear-to-br from-cyan-500/10 via-white/3 to-purple-500/10"
          : "border-white/10 bg-white/3",
      ].join(" ")}
    >
      <div
        className={`w-1.5 shrink-0 ${variant === "hottest" ? "bg-cyan-400" : "bg-white/15"}`}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1 p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
        {/* 상단 헤더 */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h3 className="text-base font-bold text-white sm:text-lg">
                <RivalryPlayerButton
                  playerId={a.playerId}
                  nickname={a.playerNickname}
                  colorClass="text-cyan-200 hover:text-cyan-100"
                  onSelectPlayer={onSelectPlayer}
                />{" "}
                <span className="text-sm font-normal text-gray-500">vs</span>{" "}
                <RivalryPlayerButton
                  playerId={b.playerId}
                  nickname={b.playerNickname}
                  colorClass="text-purple-200 hover:text-purple-100"
                  onSelectPlayer={onSelectPlayer}
                />
              </h3>
              <Chip textSize="xs" className="rounded-full border border-white/10 bg-white/5 py-0.5 tabular-nums text-gray-200">
                점수 {card.score}
              </Chip>
              {card.labels.map((label) => (
                <Chip
                  key={`${label.type}-${label.text}`}
                  textSize="xs"
                  className={`rounded-full border py-0.5 ${
                    label.type === "DESTINED_RIVAL"
                      ? "border-cyan-400/35 bg-cyan-500/15 text-cyan-200"
                      : "border-rose-400/35 bg-rose-500/15 text-rose-200"
                  }`}
                >
                  {label.text}
                </Chip>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-gray-300 sm:text-sm">{card.comment}</p>
          </div>

          <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-end sm:text-right">
            <span className="text-[11px] tabular-nums text-gray-400">
              최근 {dayjs(card.lastPlayedAt).format("YY.MM.DD")}
            </span>
            {onComparePlayers && (
              <button
                type="button"
                onClick={() => onComparePlayers(a.playerId, b.playerId)}
                className="rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
              >
                1:1 비교 →
              </button>
            )}
          </div>
        </div>

        {/* 줄다리기 승률 바 (모바일 충돌 방지 3줄 구성) */}
        <div className="rounded-xl border border-white/10 bg-black/25 p-3 space-y-2">
          <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
            <span className="truncate font-bold text-cyan-300">
              {a.playerNickname} {a.winRate}% <span className="font-normal text-cyan-200/80">({a.wins}승)</span>
            </span>
            <span className="truncate text-right font-bold text-purple-300">
              <span className="font-normal text-purple-200/80">({b.wins}승)</span> {b.winRate}% {b.playerNickname}
            </span>
          </div>
          <div className="relative flex h-2.5 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-cyan-400 transition-all" style={{ width: `${barWidthA}%` }} />
            <div className="h-full bg-purple-400 transition-all" style={{ width: `${barWidthB}%` }} />
            <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white/60" aria-hidden="true" />
          </div>
          <p className="text-center text-[11px] font-medium tabular-nums text-gray-300">
            총 {total}전{a.draws > 0 ? ` · ${a.draws}무` : ""} ·{" "}
            {lead === "tie" ? "호각" : `${lead === "A" ? a.playerNickname : b.playerNickname} 우세`}
          </p>
        </div>

        {/* 최근 5경기 흐름 & 맞대결 지표 */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
          <section className="rounded-xl border border-white/10 bg-black/20 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-400">최근 5경기 흐름</span>
              <span className="font-semibold tabular-nums text-gray-200">
                {card.recent5.winsA}:{card.recent5.winsB}
                {card.recent5.draws > 0 ? ` (무 ${card.recent5.draws})` : ""}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {card.recent5.sequence.map((result, idx) => (
                <span
                  key={`${card.id}-r5-${idx}`}
                  title={result === "A" ? `${a.playerNickname} 승` : result === "B" ? `${b.playerNickname} 승` : "무승부"}
                  className={[
                    "h-3 w-3 rounded-full border border-white/10",
                    result === "A" ? "bg-cyan-400" : result === "B" ? "bg-purple-400" : "bg-gray-500",
                  ].join(" ")}
                />
              ))}
            </div>
            {card.topMap && (
              <p className="pt-0.5 text-xs tabular-nums text-gray-400">
                최다 격전지{" "}
                <span className="font-medium text-gray-200">{MAP_CATALOG[card.topMap.map].nameKo}</span>{" "}
                ({card.topMap.winsA}:{card.topMap.winsB}
                {card.topMap.draws > 0 ? `:${card.topMap.draws}` : ""})
              </p>
            )}
          </section>

          <section className="rounded-xl border border-white/10 bg-black/20 p-3 space-y-2">
            <p className="text-xs text-gray-400">맞대결 평균 퍼포먼스</p>
            <div className="space-y-1.5 text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-gray-400">평균 KDA</span>
                <span>
                  <span className="font-semibold text-cyan-200">{card.headToHeadPerf.playerAKda ?? "-"}</span>
                  <span className="mx-1.5 text-gray-500">vs</span>
                  <span className="font-semibold text-purple-200">{card.headToHeadPerf.playerBKda ?? "-"}</span>
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-400">팀 딜 비중</span>
                <span>
                  <span className="font-semibold text-cyan-200">
                    {card.headToHeadPerf.playerADmgShare !== null ? `${card.headToHeadPerf.playerADmgShare}%` : "-"}
                  </span>
                  <span className="mx-1.5 text-gray-500">vs</span>
                  <span className="font-semibold text-purple-200">
                    {card.headToHeadPerf.playerBDmgShare !== null ? `${card.headToHeadPerf.playerBDmgShare}%` : "-"}
                  </span>
                </span>
              </div>
            </div>
          </section>
        </div>

        {/* 대표 영웅 */}
        <section className="rounded-xl border border-white/10 bg-black/20 p-3 space-y-2">
          <p className="text-xs text-gray-400">상대전 대표 영웅 Top 2</p>
          <div className="grid gap-2 sm:grid-cols-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-cyan-300">{a.playerNickname}</span>
              {card.topHeroes.playerA.length > 0 ? (
                card.topHeroes.playerA.map((heroPick) => {
                  const entry = HERO_CATALOG[heroPick.hero];
                  return (
                    <span key={heroPick.hero} className="inline-flex items-center gap-1 rounded-md bg-white/5 px-1.5 py-0.5">
                      <Image
                        src={entry.image}
                        alt={entry.nameKo}
                        width={18}
                        height={18}
                        className="h-4.5 w-4.5 rounded-full object-cover"
                      />
                      <span className="text-gray-200">{entry.nameKo}</span>
                      <span className="tabular-nums text-gray-400">{heroPick.count}판</span>
                    </span>
                  );
                })
              ) : (
                <span className="text-gray-500">-</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-purple-300">{b.playerNickname}</span>
              {card.topHeroes.playerB.length > 0 ? (
                card.topHeroes.playerB.map((heroPick) => {
                  const entry = HERO_CATALOG[heroPick.hero];
                  return (
                    <span key={heroPick.hero} className="inline-flex items-center gap-1 rounded-md bg-white/5 px-1.5 py-0.5">
                      <Image
                        src={entry.image}
                        alt={entry.nameKo}
                        width={18}
                        height={18}
                        className="h-4.5 w-4.5 rounded-full object-cover"
                      />
                      <span className="text-gray-200">{entry.nameKo}</span>
                      <span className="tabular-nums text-gray-400">{heroPick.count}판</span>
                    </span>
                  );
                })
              ) : (
                <span className="text-gray-500">-</span>
              )}
            </div>
          </div>
        </section>

        <details>
          <summary className="cursor-pointer select-none text-xs text-gray-400 hover:text-gray-200">
            라이벌 점수 구성 보기
          </summary>
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-gray-400 lg:grid-cols-5">
            <ScorePill label="횟수" value={card.breakdown.countScore} />
            <ScorePill label="균형" value={card.breakdown.balance} />
            <ScorePill label="최근성" value={card.breakdown.recency} />
            <ScorePill label="퍼포먼스" value={card.breakdown.performanceCloseness} />
            <ScorePill label="종합(raw)" value={card.breakdown.rawScore} />
          </div>
        </details>
      </div>
    </article>
  );
}

function RivalryPlayerButton({
  playerId,
  nickname,
  colorClass,
  onSelectPlayer,
}: {
  readonly playerId: string;
  readonly nickname: string;
  readonly colorClass: string;
  readonly onSelectPlayer?: (playerId: string) => void;
}) {
  if (!onSelectPlayer) return <span className={colorClass}>{nickname}</span>;
  return (
    <button
      type="button"
      onClick={() => onSelectPlayer(playerId)}
      className={`${colorClass} transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300`}
    >
      {nickname}
    </button>
  );
}
