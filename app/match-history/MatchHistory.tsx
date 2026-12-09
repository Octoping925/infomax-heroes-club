"use client";

import { useState } from "react";
import type { MatchHistoryItem } from "@/domain/hots/types/match-contract";
import { MatchCard } from "./components/MatchCard";

interface MatchHistoryProps {
  readonly matches: MatchHistoryItem[];
}

export function MatchHistory({ matches }: MatchHistoryProps) {
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({});

  const toggleMatch = (matchId: string) => {
    setExpandedMap((prev) => ({
      ...prev,
      [matchId]: !prev[matchId],
    }));
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-white/3 divide-y divide-white/10 overflow-hidden">
      {matches.map((match) => (
        <MatchCard
          key={match.id}
          match={match}
          isExpanded={expandedMap[match.id] ?? false}
          onToggle={() => toggleMatch(match.id)}
        />
      ))}
    </div>
  );
}
