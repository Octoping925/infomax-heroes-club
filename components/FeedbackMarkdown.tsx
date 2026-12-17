import Image from "next/image";
import type { ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { HERO_CATALOG } from "@/domain/hots/constants/hero-catalog";
import type { Hero } from "@/domain/hots/models";
import { type InlineHighlightContext, type InlineToken, tokenizeFeedbackInline } from "./feedback/inline-highlight";
import { splitMarkdownSections } from "./feedback/sections";

export interface FeedbackMarkdownProps {
  readonly markdown: string;
  readonly teamNames?: Readonly<Partial<Record<1 | 2, string>>>;
  readonly activeHeroes?: ReadonlySet<Hero>;
}

const TOC_MIN_SECTIONS = 3;

const TEAM_TEXT_CLASS: Record<1 | 2, string> = {
  1: "font-semibold text-cyan-300",
  2: "font-semibold text-fuchsia-300",
};

function renderToken(token: InlineToken, key: string): ReactNode {
  switch (token.kind) {
    case "text":
      return token.value;
    case "team":
      return (
        <span key={key} className={TEAM_TEXT_CLASS[token.teamNumber]}>
          {token.value}
        </span>
      );
    case "time":
      return (
        <span
          key={key}
          className="inline-block rounded bg-white/10 px-1.5 py-0.25 font-mono text-[0.85em] font-semibold tabular-nums text-amber-200"
        >
          {token.value}
        </span>
      );
    case "hero": {
      const entry = HERO_CATALOG[token.hero];
      return (
        <span
          key={key}
          className="inline-flex items-center gap-1 rounded bg-white/[0.07] px-1.5 py-0.25 align-baseline font-semibold text-gray-100"
        >
          {entry?.image && (
            <Image
              src={entry.image}
              alt=""
              width={18}
              height={18}
              className="inline-block size-[18px] shrink-0 self-center rounded-sm object-cover"
            />
          )}
          <span>{token.value}</span>
        </span>
      );
    }
  }
}

function highlightString(value: string, context: InlineHighlightContext): ReactNode {
  const tokens = tokenizeFeedbackInline(value, context);
  if (tokens.length === 1 && tokens[0].kind === "text") {
    return value;
  }

  let offset = 0;
  return tokens.map((token) => {
    const start = offset;
    offset += token.value.length;
    return renderToken(token, `${token.kind}-${start}`);
  });
}

/** 직계 문자열 노드만 인라인 하이라이팅한다. code/pre/a는 이 함수를 쓰지 않아 건드리지 않는다. */
function highlightDirectStrings(children: ReactNode, context: InlineHighlightContext): ReactNode {
  if (typeof children === "string") {
    return highlightString(children, context);
  }
  if (Array.isArray(children)) {
    return children.map((child) => (typeof child === "string" ? highlightString(child, context) : child));
  }
  return children;
}

// raw HTML은 렌더하지 않는다(react-markdown 기본값). rehype-raw를 추가하지 말 것.
function createComponents(context: InlineHighlightContext): Components {
  const hl = (children: ReactNode) => highlightDirectStrings(children, context);

  return {
    h1: ({ children }) => <h1 className="mt-4 mb-2 text-2xl font-black text-white first:mt-0">{children}</h1>,
    h2: ({ children }) => <h2 className="mt-4 mb-2 text-xl font-bold text-white first:mt-0">{children}</h2>,
    h3: ({ children }) => <h3 className="mt-3 mb-1.5 text-lg font-bold text-gray-100 first:mt-0">{hl(children)}</h3>,
    p: ({ children }) => <p className="my-2 leading-relaxed">{hl(children)}</p>,
    strong: ({ children }) => <strong className="font-bold text-white">{hl(children)}</strong>,
    em: ({ children }) => <em className="italic">{hl(children)}</em>,
    del: ({ children }) => <del className="line-through text-gray-400">{hl(children)}</del>,
    ul: ({ children }) => <ul className="my-2 pl-5 list-disc space-y-1.5">{children}</ul>,
    ol: ({ children }) => <ol className="my-2 pl-5 list-decimal space-y-1.5">{children}</ol>,
    li: ({ children }) => <li className="leading-relaxed">{hl(children)}</li>,
    a: ({ href = "", children }) => (
      <a href={href} target="_blank" rel="noreferrer" className="text-cyan-300 underline underline-offset-2">
        {children}
      </a>
    ),
    blockquote: ({ children }) => (
      <blockquote className="my-3 rounded-xl border border-cyan-400/25 border-l-4 border-l-cyan-400 bg-cyan-400/[0.06] px-4 py-3 text-gray-100 [&>p]:my-0">
        {children}
      </blockquote>
    ),
    code: ({ children }) => <code className="rounded bg-white/10 px-1 py-0.5 text-[0.9em]">{children}</code>,
    pre: ({ children }) => (
      <pre className="my-2 overflow-x-auto rounded-lg bg-black/40 p-3 text-sm [&_code]:bg-transparent [&_code]:p-0">
        {children}
      </pre>
    ),
    table: ({ children }) => (
      <div className="my-3 overflow-x-auto rounded-lg border border-white/10">
        <table className="w-full border-collapse text-sm">{children}</table>
      </div>
    ),
    thead: ({ children }) => <thead className="bg-white/[0.07]">{children}</thead>,
    tbody: ({ children }) => <tbody className="divide-y divide-white/10">{children}</tbody>,
    tr: ({ children }) => <tr className="even:bg-white/[0.02]">{children}</tr>,
    th: ({ children }) => (
      <th className="border-b border-white/15 px-3 py-2 text-left font-bold text-gray-100">{hl(children)}</th>
    ),
    td: ({ children }) => <td className="px-3 py-2 align-top text-gray-200">{hl(children)}</td>,
    hr: () => <hr className="my-3 border-white/10" />,
  };
}

export function FeedbackMarkdown({ markdown, teamNames, activeHeroes }: FeedbackMarkdownProps) {
  const context: InlineHighlightContext = { teamNames, activeHeroes };
  const components = createComponents(context);
  const sections = splitMarkdownSections(markdown);
  const titledSections = sections.filter(
    (section): section is { readonly id: string; readonly title: string; readonly body: string } =>
      section.id !== null && section.title !== null,
  );

  if (titledSections.length === 0) {
    return (
      <div className="text-base text-gray-200 wrap-break-word">
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
          {markdown}
        </ReactMarkdown>
      </div>
    );
  }

  return (
    <div className="space-y-3 text-base text-gray-200 wrap-break-word">
      {titledSections.length >= TOC_MIN_SECTIONS && (
        <nav aria-label="섹션 목차" className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
          {titledSections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-semibold text-gray-300 transition-colors hover:border-cyan-400/40 hover:bg-cyan-400/10 hover:text-white"
            >
              {section.title}
            </a>
          ))}
        </nav>
      )}

      {sections.map((section) => {
        if (section.title === null || section.id === null) {
          return (
            <div key="intro" className="px-1">
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
                {section.body}
              </ReactMarkdown>
            </div>
          );
        }

        return (
          <section
            key={section.id}
            id={section.id}
            className="scroll-mt-4 rounded-xl border border-white/10 bg-white/[0.025] px-4 py-3.5"
          >
            <h2 className="mb-2.5 flex items-center gap-2 border-b border-white/10 pb-2 text-lg font-bold text-white">
              <span aria-hidden="true" className="h-4 w-1 shrink-0 rounded-full bg-cyan-400/80" />
              {section.title}
            </h2>
            {section.body && (
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
                {section.body}
              </ReactMarkdown>
            )}
          </section>
        );
      })}
    </div>
  );
}
