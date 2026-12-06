"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { HERO_CATALOG } from "@/domain/hots/constants";
import type { Hero } from "@/domain/hots/models";

export type TierTab = "tier" | "hero";

export interface TierHashState {
  readonly tab: TierTab;
  readonly hero: Hero | "";
}

const hashListeners = new Set<() => void>();

function subscribeHash(listener: () => void): () => void {
  hashListeners.add(listener);
  if (globalThis.window === undefined) {
    return () => {
      hashListeners.delete(listener);
    };
  }
  globalThis.window.addEventListener("hashchange", listener);
  return () => {
    hashListeners.delete(listener);
    globalThis.window.removeEventListener("hashchange", listener);
  };
}

function getClientHash(): string {
  return globalThis.window === undefined ? "" : globalThis.window.location.hash;
}

function writeTierHash(nextHash: string): void {
  if (globalThis.window === undefined) return;
  const nextUrl = `${globalThis.window.location.pathname}${globalThis.window.location.search}${nextHash}`;
  globalThis.window.history.replaceState(null, "", nextUrl);
  hashListeners.forEach((listener) => {
    listener();
  });
}

export function parseTierHash(rawHash: string): TierHashState {
  const hash = rawHash.replace(/^#/, "");
  if (hash === "hero") {
    return { tab: "hero", hero: "" };
  }
  if (hash.startsWith("hero:")) {
    const rawHero = hash.slice("hero:".length);
    try {
      const decoded = decodeURIComponent(rawHero);
      if (Object.hasOwn(HERO_CATALOG, decoded)) {
        return { tab: "hero", hero: decoded as Hero };
      }
    } catch {
      return { tab: "hero", hero: "" };
    }
    return { tab: "hero", hero: "" };
  }
  return { tab: "tier", hero: "" };
}

export function formatTierHash(tab: TierTab, hero: Hero | ""): string {
  if (tab === "hero") {
    return hero ? `#hero:${encodeURIComponent(hero)}` : "#hero";
  }
  return "#tier";
}

/**
 * `/tier` 탭과 선택 영웅을 URL 해시와 동기화한다.
 * 탭을 전환해도 직전에 보던 영웅을 기억해 영웅 티어 ↔ 영웅 상세를 오가기 편하게 유지한다.
 */
export function useTierTabState(initialTab: TierTab = "tier", initialHero: Hero | "" = "") {
  const defaultHash = initialTab === "hero" ? formatTierHash("hero", initialHero) : "";
  const rawHash = useSyncExternalStore(subscribeHash, getClientHash, () => defaultHash);
  const [rememberedHero, setRememberedHero] = useState<Hero | "">(initialHero);

  const parsed = rawHash ? parseTierHash(rawHash) : { tab: initialTab, hero: initialHero };
  const activeTab = parsed.tab;
  const selectedHero: Hero | "" = parsed.tab === "hero" ? parsed.hero || rememberedHero : rememberedHero;

  const setActiveTab = useCallback(
    (nextTab: TierTab) => {
      if (selectedHero) setRememberedHero(selectedHero);
      writeTierHash(formatTierHash(nextTab, selectedHero));
    },
    [selectedHero],
  );

  const selectHero = useCallback(
    (nextHero: Hero | "", options?: { readonly switchToHeroTab?: boolean }) => {
      setRememberedHero(nextHero);
      const nextTab = options?.switchToHeroTab ? "hero" : activeTab;
      if (nextTab === "hero") {
        writeTierHash(formatTierHash("hero", nextHero));
      }
    },
    [activeTab],
  );

  return {
    activeTab,
    selectedHero,
    setActiveTab,
    selectHero,
  } as const;
}
