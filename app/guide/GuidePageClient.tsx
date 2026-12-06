"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { TopBar } from "@/components/TopBar";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import type { GuideHeading } from "./guide-content";
import { slugifyGuideHeading } from "./guide-content";
import styles from "./guide.module.css";

interface GuidePageClientProps {
  readonly markdown: string;
  readonly headings: GuideHeading[];
  readonly variant?: "beginner" | "combination";
}

const fieldRoster = [
  { name: "레이너", role: "메인 딜러", src: "/heroes/Raynor.png" },
  { name: "무라딘", role: "탱커", src: "/heroes/Muradin.png" },
  { name: "소냐", role: "투사", src: "/heroes/Sonya.png" },
  { name: "태사다르", role: "서브 딜러", src: "/heroes/Tassadar.png" },
  { name: "리 리", role: "힐러", src: "/heroes/LiLi.png" },
];

function getText(children: ReactNode): string {
  if (typeof children === "string" || typeof children === "number") {
    return String(children);
  }

  if (Array.isArray(children)) {
    return children.map(getText).join("");
  }

  if (children && typeof children === "object" && "props" in children) {
    return getText((children as { props: { children?: ReactNode } }).props.children);
  }

  return "";
}

export default function GuidePageClient({ markdown, headings, variant = "beginner" }: GuidePageClientProps) {
  const isCombination = variant === "combination";
  const [activeId, setActiveId] = useState(headings[0]?.id ?? "");
  const [progress, setProgress] = useState(0);
  const quickStartId = headings.find(({ label }) => label.includes("빠른 시작"))?.id ?? headings[0]?.id;

  useEffect(() => {
    const updateProgress = () => {
      const root = document.documentElement;
      const distance = root.scrollHeight - window.innerHeight;
      setProgress(distance > 0 ? Math.min((window.scrollY / distance) * 100, 100) : 0);
    };

    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    return () => window.removeEventListener("scroll", updateProgress);
  }, []);

  useEffect(() => {
    const sectionElements = headings
      .map(({ id }) => document.getElementById(id))
      .filter((element): element is HTMLElement => element !== null);

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-18% 0px -70% 0px", threshold: 0 },
    );

    sectionElements.forEach((element) => {
      observer.observe(element);
    });
    return () => observer.disconnect();
  }, [headings]);

  const markdownComponents = useMemo<Components>(
    () => ({
      h1: () => null,
      h2: ({ children }) => {
        const label = getText(children);
        const id = slugifyGuideHeading(label);

        return (
          <h2 id={id} data-guide-section className={styles.sectionHeading}>
            {children}
          </h2>
        );
      },
      h3: ({ children }) => <h3 id={slugifyGuideHeading(getText(children))}>{children}</h3>,
      a: ({ href = "", children }) => {
        const isInternal = href.startsWith("/") || href.startsWith("#");

        return isInternal ? (
          <Link href={href}>{children}</Link>
        ) : (
          <a href={href} target="_blank" rel="noreferrer">
            {children}
          </a>
        );
      },
      table: ({ children }) => (
        // biome-ignore lint/a11y/noNoninteractiveTabindex: scrollable table region must be keyboard-focusable
        <div className={styles.tableFrame} role="region" tabIndex={0} aria-label="가이드 비교표">
          <table>{children}</table>
        </div>
      ),
      blockquote: ({ children }) => (
        <blockquote>
          <span className={styles.quoteMark} aria-hidden="true">
            “
          </span>
          <div>{children}</div>
        </blockquote>
      ),
    }),
    [],
  );

  const guides = [
    { href: "/guide", label: "롤 유저를 위한 입문 가이드", isCurrent: !isCombination },
    { href: "/guide/combination", label: "히오스 조합 구성 가이드", isCurrent: isCombination },
  ];
  const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300";

  return (
    <div className="min-h-screen bg-[#0a0a12] text-white">
      <div className="fixed inset-x-0 top-0 z-60 h-0.5" aria-hidden="true">
        <span className="block h-full bg-cyan-400" style={{ width: `${progress}%` }} />
      </div>
      <TopBar title="📖 히오스 가이드" value="guide" />

      <div className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 py-7 sm:py-10">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {isCombination ? "히오스 조합 구성 가이드" : "롤 유저를 위한 히오스 입문 가이드"}
            </h1>
            <p className="mt-2 text-sm leading-6 text-gray-400">
              {isCombination
                ? "메인탱부터 서브딜러까지, 조합을 구성하는 기준과 각 포지션의 역할을 알아봅니다. 라인 경험치와 캠프를 챙기며 함께 운영하는 법을 익혀보세요."
                : "롤이랑 뭐가 다른지, 첫 내전에서 뭘 챙기면 되는지 정리했습니다. 처음이라 막막해도 이 글만 훑고 들어오면 됩니다."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <p className="text-sm text-gray-400">
              {headings.length}개 챕터 · 약{" "}
              <span className="font-semibold tabular-nums text-white">{isCombination ? "7" : "15"}분</span>
            </p>
            <a
              href={`#${quickStartId}`}
              className={`rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-cyan-400 ${focusRing}`}
            >
              {isCombination ? "조합 구성법 읽기" : "첫 내전 체크리스트"}
            </a>
          </div>
        </div>

        <div className="grid gap-8 pt-6 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-10 lg:pt-8">
          <nav
            aria-label="가이드 목차"
            className="min-w-0 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto"
          >
            <p className="mb-2 hidden px-3 text-xs font-semibold text-gray-400 lg:block">목차</p>
            <ol className="flex gap-1 overflow-x-auto border-b border-white/10 lg:flex-col lg:overflow-visible lg:border-b-0">
              {headings.map((heading, index) => {
                const isActive = activeId === heading.id;

                return (
                  <li key={heading.id} className="shrink-0">
                    <a
                      href={`#${heading.id}`}
                      aria-current={isActive ? "location" : undefined}
                      className={`flex gap-2 whitespace-nowrap border-b-2 px-3 py-3 text-sm transition-colors lg:whitespace-normal lg:border-b-0 lg:py-2 ${focusRing} ${
                        isActive
                          ? "border-cyan-400 font-semibold text-white lg:bg-white/10"
                          : "border-transparent text-gray-400 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <span className={`tabular-nums ${isActive ? "text-cyan-400" : "text-gray-500"}`}>
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      {heading.label.replace(/^\d+\.\s*/, "")}
                    </a>
                  </li>
                );
              })}
            </ol>
          </nav>

          <main className="min-w-0">
            <nav aria-label="가이드 선택" className="flex gap-6 overflow-x-auto border-b border-white/10">
              {guides.map((guide) => (
                <Link
                  key={guide.href}
                  href={guide.href}
                  aria-current={guide.isCurrent ? "page" : undefined}
                  className={`min-h-11 shrink-0 whitespace-nowrap border-b-2 py-3 text-sm transition-colors ${focusRing} ${
                    guide.isCurrent
                      ? "border-cyan-400 font-semibold text-white"
                      : "border-transparent text-gray-400 hover:text-white"
                  }`}
                >
                  {guide.label}
                </Link>
              ))}
            </nav>

            <section aria-label="초보 추천 영웅" className="mt-7 rounded-xl border border-white/10 bg-white/3 p-5">
              <h2 className="text-sm font-semibold text-gray-300">입문 추천 영웅</h2>
              <p className="mt-1 text-sm text-gray-400">
                조작이 단순해서 첫 내전에 들고 가기 좋은 포지션별 영웅입니다.
              </p>
              <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
                {fieldRoster.map((hero) => (
                  <li key={hero.name} className="flex items-center gap-3">
                    <Image
                      src={hero.src}
                      alt=""
                      width={40}
                      height={40}
                      className="h-10 w-10 rounded-full border border-white/10 object-cover"
                    />
                    <span>
                      <span className="block text-sm font-semibold text-white">{hero.name}</span>
                      <span className="block text-xs text-gray-400">{hero.role}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <article className={styles.article}>
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                {markdown}
              </ReactMarkdown>
            </article>

            <footer className="mt-16 max-w-3xl rounded-xl border border-white/10 bg-white/3 p-6">
              <p className="text-sm text-gray-400">같이 보면 좋은 페이지</p>
              <h2 className="mt-1 text-xl font-bold text-white sm:text-2xl">
                일단 한 판 같이 해보면서 익히는 게 제일 빠릅니다.
              </h2>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link
                  href="/glossary"
                  className={`rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-cyan-400 ${focusRing}`}
                >
                  초보 단어장 열기
                </Link>
                <Link
                  href="/match-history"
                  className={`rounded-lg border border-white/15 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 ${focusRing}`}
                >
                  최근 내전 구경하기
                </Link>
              </div>
            </footer>
          </main>
        </div>
      </div>
    </div>
  );
}
