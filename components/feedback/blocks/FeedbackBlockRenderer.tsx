import Image from "next/image";
import { HERO_CATALOG } from "@/domain/hots/constants/hero-catalog";
import type {
  CompareBlockMetric,
  ParsedCustomBlock,
  PlayersBlockItem,
  TeamNameMap,
  TeamNumber,
  TimelineBlockItem,
} from "./parse-blocks";

interface FeedbackBlockRendererProps {
  readonly block: ParsedCustomBlock;
  readonly teamNames?: TeamNameMap;
}

const TEAM_ACCENT: Record<
  TeamNumber,
  { readonly border: string; readonly dot: string; readonly text: string; readonly bar: string }
> = {
  1: {
    border: "border-cyan-400/30 bg-cyan-400/[0.05]",
    dot: "bg-cyan-400",
    text: "text-cyan-300",
    bar: "bg-cyan-400",
  },
  2: {
    border: "border-fuchsia-400/30 bg-fuchsia-400/[0.05]",
    dot: "bg-fuchsia-400",
    text: "text-fuchsia-300",
    bar: "bg-fuchsia-400",
  },
};

function tagStyle(tag: string): string {
  if (tag.includes("승부") || tag.includes("핵심") || tag.includes("역전")) {
    return "border-amber-400/40 bg-amber-400/15 text-amber-200";
  }
  if (tag.includes("실수") || tag.includes("위기")) {
    return "border-red-400/40 bg-red-400/15 text-red-200";
  }
  return "border-white/15 bg-white/10 text-gray-200";
}

function TimelineBlock({
  items,
  teamNames,
}: {
  readonly items: ReadonlyArray<TimelineBlockItem>;
  readonly teamNames?: TeamNameMap;
}) {
  return (
    <ol className="my-3 space-y-2.5 border-l-2 border-white/15 pl-4">
      {items.map((item) => {
        const accent = item.team ? TEAM_ACCENT[item.team] : null;
        const teamLabel = item.team ? (teamNames?.[item.team] ?? `${item.team}팀`) : null;
        return (
          <li
            key={`${item.time}-${item.title}`}
            className={`relative rounded-xl border px-3.5 py-2.5 ${
              accent ? accent.border : "border-white/10 bg-white/[0.03]"
            }`}
          >
            <span
              aria-hidden="true"
              className={`absolute -left-[22px] top-3.5 size-2.5 rounded-full ring-4 ring-[#0a0a12] ${
                accent ? accent.dot : "bg-amber-300"
              }`}
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs font-bold tabular-nums text-amber-200">
                {item.time}
              </span>
              {teamLabel && accent && <span className={`text-xs font-bold ${accent.text}`}>{teamLabel}</span>}
              {item.tag && (
                <span className={`rounded-full border px-2 py-0.25 text-[11px] font-semibold ${tagStyle(item.tag)}`}>
                  {item.tag}
                </span>
              )}
            </div>
            <p className="mt-1.5 text-sm font-bold text-white">{item.title}</p>
            {item.detail && <p className="mt-0.5 text-sm leading-relaxed text-gray-300">{item.detail}</p>}
          </li>
        );
      })}
    </ol>
  );
}

function CompareBlock({
  metrics,
  teamNames,
}: {
  readonly metrics: ReadonlyArray<CompareBlockMetric>;
  readonly teamNames?: TeamNameMap;
}) {
  const team1Label = teamNames?.[1] ?? "1팀";
  const team2Label = teamNames?.[2] ?? "2팀";

  return (
    <div className="my-3 rounded-xl border border-white/10 bg-black/25 px-4 py-3.5">
      <div className="mb-3 flex items-center justify-between text-xs font-bold">
        <span className="text-cyan-300">{team1Label}</span>
        <span className="text-gray-400">항목별 비교</span>
        <span className="text-fuchsia-300">{team2Label}</span>
      </div>
      <ul className="space-y-3">
        {metrics.map((metric) => {
          const team1Width = Math.round((metric.team1 / metric.max) * 100);
          const team2Width = Math.round((metric.team2 / metric.max) * 100);
          const team1Leads = metric.team1 > metric.team2;
          const team2Leads = metric.team2 > metric.team1;
          return (
            <li key={metric.label} className="space-y-1">
              <div className="grid grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-baseline gap-2 text-xs">
                <span className={`tabular-nums ${team1Leads ? "font-bold text-cyan-200" : "text-gray-400"}`}>
                  {metric.team1}/{metric.max}
                </span>
                <span className="truncate text-center font-semibold text-gray-200">{metric.label}</span>
                <span
                  className={`text-right tabular-nums ${team2Leads ? "font-bold text-fuchsia-200" : "text-gray-400"}`}
                >
                  {metric.team2}/{metric.max}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div className="flex h-2 justify-end overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full ${team1Leads ? "bg-cyan-400" : "bg-cyan-400/50"}`}
                    style={{ width: `${team1Width}%` }}
                  />
                </div>
                <div className="flex h-2 justify-start overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full ${team2Leads ? "bg-fuchsia-400" : "bg-fuchsia-400/50"}`}
                    style={{ width: `${team2Width}%` }}
                  />
                </div>
              </div>
              {metric.note && <p className="text-center text-xs text-gray-400">{metric.note}</p>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function PlayerFeedbackCard({
  item,
  teamNames,
}: {
  readonly item: PlayersBlockItem;
  readonly teamNames?: TeamNameMap;
}) {
  const heroEntry = item.hero ? HERO_CATALOG[item.hero] : null;
  const accent = item.team ? TEAM_ACCENT[item.team] : null;
  const teamLabel = item.team ? (teamNames?.[item.team] ?? `${item.team}팀`) : null;

  return (
    <article className={`rounded-xl border px-3.5 py-3 ${accent ? accent.border : "border-white/10 bg-white/[0.03]"}`}>
      <header className="mb-2 flex items-center gap-2.5 border-b border-white/10 pb-2">
        {heroEntry?.image && (
          <Image
            src={heroEntry.image}
            alt={item.heroLabel}
            width={32}
            height={32}
            className="size-8 shrink-0 rounded-lg object-cover"
          />
        )}
        <div className="min-w-0 flex-1 leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-bold text-white">{item.name}</span>
            {teamLabel && accent && (
              <span className={`shrink-0 text-[11px] font-bold ${accent.text}`}>{teamLabel}</span>
            )}
          </div>
          <span className="block truncate text-xs text-gray-400">{item.heroLabel}</span>
        </div>
      </header>
      <div className="space-y-2 text-xs leading-relaxed">
        {item.good.length > 0 && (
          <div>
            <span className="font-bold text-emerald-300">잘한 점</span>
            <ul className="mt-0.5 space-y-0.5 pl-4 list-disc text-gray-200">
              {item.good.map((line) => (
                <li key={`good-${line}`}>{line}</li>
              ))}
            </ul>
          </div>
        )}
        {item.improve.length > 0 && (
          <div>
            <span className="font-bold text-amber-300">고칠 점</span>
            <ul className="mt-0.5 space-y-0.5 pl-4 list-disc text-gray-200">
              {item.improve.map((line) => (
                <li key={`improve-${line}`}>{line}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </article>
  );
}

function PlayersBlock({
  items,
  teamNames,
}: {
  readonly items: ReadonlyArray<PlayersBlockItem>;
  readonly teamNames?: TeamNameMap;
}) {
  return (
    <div className="my-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {items.map((item) => (
        <PlayerFeedbackCard key={`${item.name}-${item.heroLabel}`} item={item} teamNames={teamNames} />
      ))}
    </div>
  );
}

export function FeedbackBlockRenderer({ block, teamNames }: FeedbackBlockRendererProps) {
  switch (block.kind) {
    case "timeline":
      return <TimelineBlock items={block.items} teamNames={teamNames} />;
    case "compare":
      return <CompareBlock metrics={block.metrics} teamNames={teamNames} />;
    case "players":
      return <PlayersBlock items={block.items} teamNames={teamNames} />;
  }
}
