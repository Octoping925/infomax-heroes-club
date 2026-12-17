import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { splitMarkdownSections } from "./feedback/sections";

interface FeedbackMarkdownProps {
  readonly markdown: string;
}

const TOC_MIN_SECTIONS = 3;

// raw HTML은 렌더하지 않는다(react-markdown 기본값). rehype-raw를 추가하지 말 것.
const components: Components = {
  h1: ({ children }) => <h1 className="mt-4 mb-2 text-2xl font-black text-white first:mt-0">{children}</h1>,
  h2: ({ children }) => <h2 className="mt-4 mb-2 text-xl font-bold text-white first:mt-0">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-3 mb-1.5 text-lg font-bold text-gray-100 first:mt-0">{children}</h3>,
  p: ({ children }) => <p className="my-2 leading-relaxed">{children}</p>,
  strong: ({ children }) => <strong className="font-bold text-white">{children}</strong>,
  ul: ({ children }) => <ul className="my-2 pl-5 list-disc space-y-1.5">{children}</ul>,
  ol: ({ children }) => <ol className="my-2 pl-5 list-decimal space-y-1.5">{children}</ol>,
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
    <th className="border-b border-white/15 px-3 py-2 text-left font-bold text-gray-100">{children}</th>
  ),
  td: ({ children }) => <td className="px-3 py-2 align-top text-gray-200">{children}</td>,
  hr: () => <hr className="my-3 border-white/10" />,
};

export function FeedbackMarkdown({ markdown }: FeedbackMarkdownProps) {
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
