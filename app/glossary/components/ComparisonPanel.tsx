"use client";

import { Sparkles } from "lucide-react";
import Image from "next/image";
import type { ReactElement } from "react";
import { HOTS_TIP_ENTRIES } from "@/app/api/hots-tip/tips";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { HERO_CATALOG } from "@/domain/hots/constants/hero-catalog";
import { MAP_CATALOG } from "@/domain/hots/constants/maps";
import { GLOSSARY_COMPARISONS, GLOSSARY_ENTRY_BY_ID } from "../glossary-data";

interface ComparisonPanelProps {
  readonly highlightedComparisonId: string | null;
  readonly onSelectTerm: (entryId: string) => void;
}

const TIP_BY_ID = new Map(HOTS_TIP_ENTRIES.map((tip) => [tip.id, tip]));

export function ComparisonPanel({ highlightedComparisonId, onSelectTerm }: ComparisonPanelProps): ReactElement {
  return (
    <section className="space-y-5">
      <div className="space-y-1.5">
        <h3 className="text-xl font-bold text-white">헷갈리는 판정 · 개념 VS 비교</h3>
        <p className="text-sm text-gray-300">
          신입뿐 아니라 기존 멤버도 한타 도중 헷갈리기 쉬운 핵심 판정과 판단 기준을 한눈에 비교합니다.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {GLOSSARY_COMPARISONS.map((comparison) => {
          const isHighlighted = highlightedComparisonId === comparison.id;
          const tips = (comparison.relatedTipIds ?? [])
            .map((id) => TIP_BY_ID.get(id))
            .filter((tip): tip is NonNullable<typeof tip> => tip !== undefined);

          return (
            <Card
              key={comparison.id}
              render={<article id={`vs-${comparison.id}`} />}
              className={`scroll-mt-28 p-6 transition-colors ${
                isHighlighted ? "border-cyan-400 bg-cyan-500/[0.06]" : ""
              }`}
            >
              <header className="space-y-1.5">
                <h4 className="text-lg font-bold text-white">{comparison.title}</h4>
                <p className="text-sm text-gray-400">{comparison.subtitle}</p>
              </header>

              <div className="mt-4 overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/10 hover:bg-transparent">
                      <TableHead className="w-[28%] px-2.5 py-2.5 text-sm text-gray-400">구분</TableHead>
                      {comparison.columns.map((column) => (
                        <TableHead key={column.label} className="px-2.5 py-2.5 text-sm text-white">
                          <div className="flex flex-col gap-1">
                            {column.entryId ? (
                              <button
                                type="button"
                                onClick={() => onSelectTerm(column.entryId as string)}
                                className="w-fit cursor-pointer text-left font-bold text-cyan-200 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                              >
                                {column.label}
                              </button>
                            ) : (
                              <span className="font-bold">{column.label}</span>
                            )}
                            {column.badge && (
                              <Badge className="w-fit rounded-full bg-white/[0.06] px-2 py-0.5 text-xs font-medium text-gray-300">
                                {column.badge}
                              </Badge>
                            )}
                          </div>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {comparison.rows.map((row) => (
                      <TableRow key={row.criterion} className="border-white/6 hover:bg-white/[0.03]">
                        <TableCell className="px-2.5 py-3 text-sm font-medium text-gray-300 align-top">
                          {row.criterion}
                        </TableCell>
                        {row.values.map((value, colIndex) => (
                          <TableCell
                            key={`${row.criterion}-${comparison.columns[colIndex]?.label ?? colIndex}`}
                            className="px-2.5 py-3 text-sm leading-relaxed text-gray-100 align-top"
                          >
                            {value}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="mt-4 border-l-2 border-cyan-400/70 bg-cyan-500/[0.06] px-3.5 py-2.5 text-sm leading-relaxed text-cyan-100">
                <span className="mr-1.5 font-semibold text-cyan-300">핵심 요약</span>
                {comparison.takeaway}
              </div>

              {((comparison.relatedHeroes?.length ?? 0) > 0 || (comparison.relatedMaps?.length ?? 0) > 0) && (
                <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-white/6 pt-3">
                  {comparison.relatedHeroes?.map((hero) => {
                    const meta = HERO_CATALOG[hero];
                    return (
                      <span
                        key={hero}
                        className="inline-flex items-center gap-1.5 rounded-md bg-white/[0.05] py-0.5 pr-2.5 pl-1 text-sm text-gray-200"
                      >
                        <Image
                          src={meta.image}
                          alt={meta.nameKo}
                          width={24}
                          height={24}
                          className="size-6 rounded-[4px] object-cover"
                        />
                        <span>{meta.nameKo}</span>
                      </span>
                    );
                  })}
                  {comparison.relatedMaps?.map((map) => {
                    const meta = MAP_CATALOG[map];
                    return (
                      <span
                        key={map}
                        className="inline-flex items-center gap-1.5 rounded-md bg-white/[0.05] py-0.5 pr-2.5 pl-1 text-sm text-gray-200"
                      >
                        <Image
                          src={meta.localImage}
                          alt={meta.nameKo}
                          width={32}
                          height={20}
                          className="h-5 w-8 rounded-[4px] object-cover"
                        />
                        <span>{meta.nameKo}</span>
                      </span>
                    );
                  })}
                </div>
              )}

              {tips.length > 0 && (
                <div className="mt-3.5 space-y-2 border-t border-white/6 pt-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-400">
                    <Sparkles className="size-3.5 text-cyan-400" />
                    <span>관련 실전 팁</span>
                  </div>
                  <ul className="space-y-1.5">
                    {tips.map((tip) => (
                      <li key={tip.id} className="text-sm leading-relaxed text-gray-200">
                        • {tip.text}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-3.5 flex flex-wrap gap-2 border-t border-white/6 pt-3">
                {comparison.relatedEntryIds.map((entryId) => {
                  const entry = GLOSSARY_ENTRY_BY_ID.get(entryId);
                  if (!entry) {
                    return null;
                  }
                  return (
                    <button
                      key={entryId}
                      type="button"
                      onClick={() => onSelectTerm(entryId)}
                      className="cursor-pointer rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-gray-200 transition-colors hover:border-cyan-400/50 hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                    >
                      사전 보기: {entry.term.split(" (")[0]}
                    </button>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
